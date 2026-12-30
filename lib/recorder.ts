// Records a voice note: one clean voice channel, small enough to send on mobile data.
export type Recorded = { file: File; url: string; seconds: number; wave: string };
// The first of these the phone can make. The mp4 ones play on every phone, so they come first.
const KINDS = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
export class MicProblem extends Error {}
export const BARS = 36;

// The whole recording as 36 bars, each 0 to 9.
function waveOf(levels: number[]) {
  const top = Math.max(0.02, ...levels);
  return Array.from({ length: BARS }, (_, i) => {
    const part = levels.slice(Math.floor((i * levels.length) / BARS), Math.max(Math.floor((i * levels.length) / BARS) + 1, Math.floor(((i + 1) * levels.length) / BARS)));
    return Math.min(9, Math.round((Math.max(0, ...part) / top) * 9));
  }).join("");
}

export async function record() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new MicProblem("This browser can't record. Try Chrome or Safari.");
  const kind = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
  const sound = new AudioContext(); // made before waiting, while the tap still counts
  let mic: MediaStream;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch (e) {
    sound.close().catch(() => {});
    const name = (e as Error).name;
    throw new MicProblem(name === "NotAllowedError" ? "GameJab can't use your microphone. Allow it in your phone's settings for this site, then try again." : name === "NotFoundError" ? "No microphone was found." : "The microphone is busy. Close other apps using it and try again.");
  }
  let recorder: MediaRecorder;
  try { recorder = new MediaRecorder(mic, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 48_000 }); }
  catch { mic.getTracks().forEach((t) => t.stop()); sound.close().catch(() => {}); throw new MicProblem("This browser can't record. Try Chrome or Safari."); }
  sound.resume().catch(() => {});
  const ear = sound.createAnalyser(), wave = new Float32Array(ear.fftSize = 4096), parts: Blob[] = [], levels: number[] = [];
  sound.createMediaStreamSource(mic).connect(ear);
  let before = 0, since = performance.now();
  const running = () => recorder.state === "recording";
  const off = () => { mic.getTracks().forEach((t) => t.stop()); sound.close().catch(() => {}); };
  const seconds = () => (before + (running() ? performance.now() - since : 0)) / 1000;
  recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  recorder.start();
  since = performance.now();
  return {
    seconds,
    // How loud it is right now. Asked for about ten times a second.
    level() { if (!running()) return 0; ear.getFloatTimeDomainData(wave); const n = Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length); levels.push(n); return Math.min(1, n * 7); },
    pause() { if (running()) { before += performance.now() - since; recorder.pause(); } },
    resume() { if (recorder.state === "paused") { recorder.resume(); since = performance.now(); } },
    cancel() { recorder.ondataavailable = null; if (recorder.state !== "inactive") recorder.stop(); off(); },
    async stop(): Promise<Recorded> {
      const long = seconds();
      if (recorder.state !== "inactive") await new Promise((ok) => { recorder.onstop = ok; recorder.stop(); });
      off();
      const file = new File(parts, "voice", { type: (recorder.mimeType || kind || "audio/mp4").split(";")[0] });
      return { file, url: URL.createObjectURL(file), seconds: Math.max(1, Math.round(long)), wave: waveOf(levels) };
    },
  };
}
export type Recorder = Awaited<ReturnType<typeof record>>;

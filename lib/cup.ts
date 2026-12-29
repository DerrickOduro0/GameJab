// Tournament data and rules. No React in here, so it can also run on a server later.
export type Score = [number, number] | [number, number, number, number]; // home, away, then penalties if level
export type Clip = { url: string; title: string };
export type Entry = { name: string; efootballId: string; phone: string };
export type CupState = {
  scores: (Score | null)[][];
  live: string;
  tiktok: string;
  clips: Clip[];
  entries: Entry[];
};

// Edit these two lists for a real cup. Neighbours in PLAYERS meet in the first round.
export const PLAYERS = [
  "KwesiFC", "NanaStrikes", "El_Toro", "Abena10", "JayPress", "Malik_CF", "TikiKojo", "SaintLeo",
  "Yaw_Volley", "DribbleQ", "Efo_Keeper", "Zidan99", "CounterK", "Ama_Goals", "NorthEnd7", "BoxToBoxB",
];
export const ROUNDS = [
  { name: "Round of 16", date: "Sat 19 Dec" },
  { name: "Quarter-finals", date: "Sat 2 Jan" },
  { name: "Semi-finals", date: "Sat 9 Jan" },
  { name: "Final", date: "Sat 16 Jan" },
];

export const sampleState = (): CupState => ({
  scores: [
    [[3, 1], [2, 0], [1, 1, 4, 3], [0, 2], [2, 1], [4, 2], [1, 0], [2, 3]],
    [null, null, null, null],
    [null, null],
    [null],
  ],
  live: "",
  tiktok: "",
  clips: [],
  entries: [],
});

type Scores = CupState["scores"];

export function winnerSide(s: Score | null): 0 | 1 | null {
  if (!s) return null;
  if (s[0] !== s[1]) return s[0] > s[1] ? 0 : 1;
  return (s[2] ?? 0) > (s[3] ?? 0) ? 0 : 1;
}

export function players(scores: Scores, round: number, i: number): [string | null, string | null] {
  if (round === 0) return [PLAYERS[i * 2], PLAYERS[i * 2 + 1]];
  return [winner(scores, round - 1, i * 2), winner(scores, round - 1, i * 2 + 1)];
}

export function winner(scores: Scores, round: number, i: number): string | null {
  const side = winnerSide(scores[round][i]);
  return side === null ? null : players(scores, round, i)[side];
}

// Saves a score. If the winner changes, later results on that path are cleared.
export function withScore(scores: Scores, round: number, i: number, score: Score | null): Scores {
  const next = scores.map((r) => [...r]);
  next[round][i] = score;
  if (winner(scores, round, i) !== winner(next, round, i)) {
    for (let r = round + 1, j = i >> 1; r < next.length; r++, j >>= 1) next[r][j] = null;
  }
  return next;
}

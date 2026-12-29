"use client";
import { useState, type FormEvent } from "react";
import { useCup } from "./CupProvider";

export default function Register() {
  const { cup, update } = useCup();
  const [message, setMessage] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const entry = { name: get("name"), efootballId: get("efootballId"), phone: get("phone") };
    if (!entry.name || !entry.efootballId || !entry.phone) return setMessage("Fill in all three fields.");
    if (cup.entries.some((x) => x.efootballId.toLowerCase() === entry.efootballId.toLowerCase()))
      return setMessage("That eFootball ID is already entered.");
    const saved = update({ entries: [...cup.entries, entry] });
    form.reset();
    setMessage(saved ? `${entry.name} is saved on this device.` : "This browser would not save the entry.");
  }

  return (
    <section className="band" id="register">
      <div className="in">
        <h2>Join the next cup</h2>
        <div className="two reg">
          <div>
            <h3>How it works</h3>
            <ol>
              <li>Sixteen places, first come, first served.</li>
              <li>One match per round. The winner goes through.</li>
              <li>If it&apos;s level at full time, penalties decide it.</li>
              <li>Screenshot the final score and send it to the organiser.</li>
              <li>If you miss your match time, your opponent goes through.</li>
            </ol>
          </div>
          <form onSubmit={submit}>
            <label>Player name<input name="name" maxLength={24} required autoComplete="nickname" /></label>
            <label>eFootball ID<input name="efootballId" maxLength={30} required /></label>
            <label>WhatsApp number<input name="phone" type="tel" maxLength={20} required autoComplete="tel" /></label>
            <button className="btn">Save my entry</button>
            <p className="msg" role="status">{message}</p>
            <p className="note">Preview only: entries stay on this device and don&apos;t reach the organiser yet.</p>
          </form>
        </div>
      </div>
    </section>
  );
}

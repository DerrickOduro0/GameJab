"use client";
// Holds the cup's data. It is saved in this browser only.
// To go live, replace the two localStorage calls with your database.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { sampleState, type CupState } from "@/lib/cup";

const KEY = "gamejab-v1";
type Cup = { cup: CupState; update: (change: Partial<CupState>) => boolean };
const Context = createContext<Cup | null>(null);

export function CupProvider({ children }: { children: ReactNode }) {
  const [cup, setCup] = useState<CupState>(sampleState);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (saved?.scores) setCup({ ...sampleState(), ...saved });
    } catch {}
  }, []);

  function update(change: Partial<CupState>) {
    const next = { ...cup, ...change };
    setCup(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  return <Context.Provider value={{ cup, update }}>{children}</Context.Provider>;
}

export function useCup() {
  const value = useContext(Context);
  if (!value) throw new Error("useCup needs CupProvider above it");
  return value;
}

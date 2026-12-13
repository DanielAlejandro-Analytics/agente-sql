"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";
import type { Usage } from "@/lib/usage";

// Lo que la página le cuenta al mapa: la respuesta a la vista, la que se está por elegir y la tabla elegida.
export type Shown = { id: string; usage: Usage } | null;
type MapState = {
  shown: Shown;
  preview: Shown;
  picked: string | null;
  setShown: (s: Shown) => void;
  setPreview: (s: Shown) => void;
  setPicked: (t: string | null) => void;
};

const Context = createContext<MapState | null>(null);

export function MapProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown>(null);
  const [preview, setPreview] = useState<Shown>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const value = useMemo(() => ({ shown, preview, picked, setShown, setPreview, setPicked }), [shown, preview, picked]);
  return <Context value={value}>{children}</Context>;
}

export function useMap() {
  const ctx = use(Context);
  if (!ctx) throw new Error("useMap fuera de MapProvider");
  return ctx;
}

"use client";

import { useEffect, useState } from "react";
import type { Usage } from "@/lib/usage";
import { useMap } from "./map-state";
import { Sql } from "./Sql";

type Case = { id: string; question: string; level: string; refSql: string; gotSql: string; ok: boolean; usage: Usage };

const LEVEL: Record<string, string> = { facil: "Fácil", media: "Media", dificil: "Difícil" };
const FILTERS = [
  { key: "todas", label: "Todas", test: () => true },
  { key: "falladas", label: "Falladas", test: (c: Case) => !c.ok },
  { key: "facil", label: "Fáciles", test: (c: Case) => c.level === "facil" },
  { key: "media", label: "Medias", test: (c: Case) => c.level === "media" },
  { key: "dificil", label: "Difíciles", test: (c: Case) => c.level === "dificil" },
];
const WHY: Record<string, string> = {
  d05: "Agrupó solo por categoría, así que el producto de cada fila es uno cualquiera y no el más vendido.",
  d07: "La pregunta pide cuántos clientes son. Devolvió la lista con sus nombres.",
};

export function Cases({ cases }: { cases: Case[] }) {
  const { picked, setPicked, setShown } = useMap();
  const [filter, setFilter] = useState("todas");
  const [openId, setOpenId] = useState<string | null>(null);

  // Un enlace de la regla (#d05) abre ese caso, aunque un filtro lo tuviera oculto.
  useEffect(() => {
    const openFromHash = () => {
      const id = window.location.hash.slice(1);
      if (!cases.some((c) => c.id === id)) return;
      setFilter("todas");
      setPicked(null);
      setOpenId(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    // Los enlaces de Next cambian el hash sin avisar con "hashchange"; el clic sí se ve.
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('a[href*="/resultados#"]')) setTimeout(openFromHash, 60);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", openFromHash);
      document.removeEventListener("click", onClick);
    };
  }, [cases, setPicked]);

  const open = cases.find((c) => c.id === openId);
  useEffect(() => {
    setShown(open ? { id: open.id, usage: open.usage } : null);
    return () => setShown(null);
  }, [open, setShown]);

  const test = FILTERS.find((f) => f.key === filter)!.test;
  const visible = cases.filter((c) => test(c) && (!picked || picked in c.usage.tables));

  return (
    <section data-lista aria-labelledby="casos" className="scroll-mt-6">
      <h2 id="casos" className="font-display text-2xl font-semibold">
        Las preguntas, una por una
      </h2>
      <div role="group" aria-label="Filtrar preguntas" className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)} className="chip">
            {f.label}
          </button>
        ))}
        {picked && (
          <button type="button" className="btn-quiet" onClick={() => setPicked(null)}>
            Quitar filtro: usa {picked}
          </button>
        )}
      </div>
      <p role="status" className="mt-3 text-sm text-muted">
        {visible.length === 0
          ? "Ninguna pregunta cumple los dos filtros. Quita uno para ver más."
          : `${visible.length} ${visible.length === 1 ? "pregunta" : "preguntas"}. Al abrir una, el mapa muestra las tablas que usó.`}
      </p>
      <ul className="mt-3 divide-y divide-line overflow-clip rounded-[0.875rem] bg-sheet empty:hidden">
        {visible.map((c) => (
          <li key={c.id} id={c.id}>
            <details className="case" open={openId === c.id}>
              <summary
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-6"
                onClick={(e) => {
                  e.preventDefault();
                  setOpenId(openId === c.id ? null : c.id);
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 16 16" className="chevron mt-1 size-4 text-muted" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 3.5 4.5 4.5L6 12.5" />
                </svg>
                <span className="leading-snug text-pretty">{c.question}</span>
                <span className="text-sm whitespace-nowrap max-sm:col-start-2">
                  <span className="text-muted">{LEVEL[c.level]}, </span>
                  <span className={c.ok ? "font-medium text-field" : "font-semibold text-bad"}>{c.ok ? "correcta" : "incorrecta"}</span>
                </span>
              </summary>
              {openId === c.id && (
                <div className="space-y-4 px-4 pt-1 pb-6 sm:px-6">
                  {WHY[c.id] && <p className="max-w-[65ch] text-pretty">{WHY[c.id]}</p>}
                  <div className="grid gap-x-6 gap-y-4 2xl:grid-cols-2">
                    <Sql sql={c.gotSql} tables={Object.keys(c.usage.tables)} />
                    <Sql sql={c.refSql} title="SQL de referencia" />
                  </div>
                </div>
              )}
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

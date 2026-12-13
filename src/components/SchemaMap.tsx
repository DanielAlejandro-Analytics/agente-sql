"use client";

import type { CSSProperties } from "react";
import { EDGES, SPOTS, trace } from "@/lib/map-layout";
import type { SchemaTable } from "@/lib/usage";
import { useMap } from "./map-state";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function SchemaMap({ tables }: { tables: SchemaTable[] }) {
  const { shown, preview, picked, setPicked } = useMap();
  const active = preview ?? shown;
  const path = active && trace(active.usage);
  const usedCount = active ? Object.keys(active.usage.tables).length : 0;

  function pick(name: string) {
    setPicked(picked === name ? null : name);
    // En pantallas angostas el mapa queda debajo: se sube a la lista que acaba de cambiar.
    if (picked !== name && window.matchMedia("(max-width: 1023px)").matches) {
      // Next deja oculta la página anterior, así que puede haber dos listas: interesa la visible.
      const lists = [...document.querySelectorAll<HTMLElement>("[data-lista]")];
      lists.find((l) => l.offsetParent)?.scrollIntoView({ block: "start" });
    }
  }

  return (
    // preview: aparición rápida y sin recorrido; la respuesta sí recorre las uniones en orden.
    <div className="map" data-mode={preview ? "preview" : "answer"}>
      <div className="mb-5">
        <h2 className="font-display text-2xl font-semibold text-balance">Mapa de la base</h2>
        <p className="mt-1 min-h-[2lh] max-w-[46ch] text-sm leading-snug text-field-soft">
          {active
            ? `Esta consulta usa ${plural(usedCount, "tabla", "tablas")} y ${plural(active.usage.joins.length, "unión", "uniones")}. Lo amarillo es lo que lee el SQL.`
            : "Elige una tabla para ver las preguntas que la usan."}
        </p>
      </div>
      <ul className="map-grid">
        {tables.map((t) => {
          const cols = active?.usage.tables[t.name];
          const spot = SPOTS[t.name];
          return (
            <li
              key={t.name}
              className="map-table"
              data-used={cols ? "" : undefined}
              data-picked={picked === t.name ? "" : undefined}
              style={{ gridColumn: spot?.col, gridRow: spot?.row, "--step": path?.table[t.name] ?? 0 } as CSSProperties}
            >
              <button type="button" aria-pressed={picked === t.name} onClick={() => pick(t.name)} className="map-name">
                {t.name}
              </button>
              <ul className="px-3 py-2">
                {t.cols.map((c) => (
                  <li key={c.name} className="map-col" data-used={cols?.includes(c.name) ? "" : undefined}>
                    {c.name}
                    {cols?.includes(c.name) && <span className="sr-only"> (usada)</span>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
        {EDGES.map((e) => {
          const lit = path?.edge[e.fk];
          return (
            <li
              key={e.fk}
              aria-hidden="true"
              className="map-edge"
              data-axis={e.side === "top" || e.side === "bottom" ? "y" : "x"}
              style={{ gridColumn: e.col, gridRow: e.row }}
            >
              {lit && <span key={preview ? lit.from : `${active!.id}-${lit.from}`} className="map-tape" data-from={lit.from} style={{ "--step": lit.step } as CSSProperties} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

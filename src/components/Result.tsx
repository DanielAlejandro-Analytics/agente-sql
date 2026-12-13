"use client";

import { useState, type CSSProperties } from "react";
import { columnLabel, formatCell, measures, readsPrices, tickStep } from "@/lib/format";

type Data = { sql: string; columns: string[]; rows: unknown[][]; total: number; truncated: boolean };

export function Result({ sql, columns, rows, total, truncated }: Data) {
  const money = readsPrices(sql);
  const options = measures(columns, rows);
  const [chosen, setChosen] = useState<number | null>(null);
  // Por defecto se mide la última columna numérica, que suele ser el resultado.
  const measured = chosen !== null && options.includes(chosen) ? chosen : options.at(-1);

  if (!rows.length) return <p className="text-muted">La consulta es válida, pero ninguna fila cumple lo que pediste.</p>;

  // Una fila: la respuesta es el dato, no una tabla.
  if (rows.length === 1 && columns.length <= 4) {
    return (
      <dl className="flex flex-wrap items-end gap-x-12 gap-y-5">
        {columns.map((c, i) => (
          <div key={i} className="min-w-0">
            <dt className="text-sm text-muted first-letter:uppercase">{columnLabel(c)}</dt>
            <dd className="font-display text-4xl leading-tight font-semibold wrap-anywhere tabular-nums sm:text-5xl">{formatCell(rows[0][i], c, money)}</dd>
          </div>
        ))}
      </dl>
    );
  }

  const footer = (truncated || total > rows.length) && (
    <p className="mt-3 text-sm text-muted">
      Se muestran {rows.length} de {truncated ? `más de ${total}` : total} filas.
    </p>
  );

  // Una sola columna de texto: es una lista de nombres.
  if (columns.length === 1 && measured === undefined) {
    return (
      <div>
        <p className="mb-3 text-sm text-muted">
          {total} {columnLabel(columns[0])}
        </p>
        <ol className="gap-x-10 sm:columns-2 xl:columns-3">
          {rows.map((r, i) => (
            <li key={i} className="flex gap-3 border-b border-line py-2 break-inside-avoid">
              <span className="w-6 shrink-0 text-right text-muted tabular-nums">{i + 1}</span>
              <span className="min-w-0 wrap-anywhere">{formatCell(r[0], columns[0], money)}</span>
            </li>
          ))}
        </ol>
        {footer}
      </div>
    );
  }

  const max = measured === undefined ? 0 : Math.max(...rows.map((r) => Math.abs(Number(r[measured] ?? 0))));
  const step = tickStep(max);

  return (
    <div>
      {/* tabIndex + region: con teclado también se puede desplazar una tabla más ancha que el panel. */}
      <div tabIndex={0} role="region" aria-label="Filas devueltas por el SQL" className="scroll-thin overflow-x-auto">
        <table className="w-full border-collapse text-[0.9375rem] tabular-nums">
          <thead>
            <tr className="border-b border-ink/70 text-left align-bottom">
              {columns.map((c, i) => {
                const numeric = typeof rows[0][i] === "number";
                return (
                  <th key={i} scope="col" className={`py-2 pr-4 font-semibold last:pr-0 ${numeric && i !== measured ? "text-right" : ""}`}>
                    {options.length > 1 && options.includes(i) ? (
                      <button type="button" aria-pressed={i === measured} onClick={() => setChosen(i)} className="measure-btn">
                        {columnLabel(c)}
                      </button>
                    ) : (
                      <span className="inline-block first-letter:uppercase">{columnLabel(c)}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-line">
                {row.map((v, j) =>
                  j === measured ? (
                    <td key={j} className="w-[62%] min-w-44 py-1.5">
                      <div className="flex flex-col-reverse gap-1 sm:flex-row sm:items-center sm:gap-3">
                        <div aria-hidden="true" className="bar-track">
                          <Bar key={measured} value={Number(v ?? 0)} max={max} step={step} order={i} />
                        </div>
                        <span className="shrink-0 font-medium sm:text-right" style={{ minWidth: `${formatCell(max, columns[j], money).length * 0.56}em` }}>
                          {formatCell(v, columns[j], money)}
                        </span>
                      </div>
                    </td>
                  ) : (
                    <td key={j} className={`py-2 pr-4 wrap-break-word last:pr-0 ${typeof v === "number" ? "text-right" : ""}`}>
                      {formatCell(v, columns[j], money)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {measured !== undefined && max > 0 && (
        <p className="mt-3 text-sm text-muted">Cada marca de la huincha equivale a {formatCell(step, columns[measured], money)}.</p>
      )}
      {footer}
    </div>
  );
}

function Bar({ value, max, step, order }: { value: number; max: number; step: number; order: number }) {
  const size = max ? Math.abs(value) / max : 0;
  if (!size) return null;
  return (
    <div className="bar" style={{ width: `${size * 100}%` }}>
      {/* Las marcas se calculan sobre esta barra, así que miden lo mismo en todas las filas. */}
      <div className="bar-tape" data-negative={value < 0 ? "" : undefined} style={{ "--tick": `${(step / Math.abs(value)) * 100}%`, "--i": Math.min(order, 9) } as CSSProperties} />
    </div>
  );
}

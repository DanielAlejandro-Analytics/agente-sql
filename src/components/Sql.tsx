"use client";

import { useEffect, useState } from "react";
import { layoutSql, tokens } from "@/lib/format";

const TOKEN_CLASS = { kw: "font-semibold text-field", str: "text-rust", num: "text-rust", id: "", ws: "", op: "text-muted" } as const;

export function Sql({ sql, tables = [], title = "SQL generado" }: { sql: string; tables?: string[]; title?: string }) {
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const text = layoutSql(sql);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <div className="min-w-0">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <button
          type="button"
          className="btn-quiet"
          onClick={() => navigator.clipboard.writeText(text).then(() => setCopied("ok"), () => setCopied("error"))}
        >
          <span aria-live="polite">{copied === "ok" ? "Copiado" : copied === "error" ? "No se pudo copiar" : "Copiar"}</span>
        </button>
      </div>
      <pre className="rounded-lg border border-line bg-sheet-2 p-4 font-mono text-[0.8125rem] leading-6 wrap-anywhere whitespace-pre-wrap">
        <code>
          {tokens(text).map((t, i) =>
            t.kind === "id" && tables.includes(t.text.toLowerCase()) ? (
              <mark key={i} className="rounded-xs bg-tape px-0.5 text-ink">
                {t.text}
              </mark>
            ) : (
              <span key={i} className={TOKEN_CLASS[t.kind]}>
                {t.text}
              </span>
            ),
          )}
        </code>
      </pre>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { AskEvent } from "@/app/api/ask/route";
import type { Saved } from "@/lib/saved";
import { usageOf, type SchemaTable } from "@/lib/usage";
import { useMap } from "./map-state";
import { Result } from "./Result";
import { Sql } from "./Sql";

const FEATURED = ["m02", "m08", "m05", "d08"];

type Phase = "sql" | "rows" | "explain" | "done" | "error";
type Answer = {
  id: string;
  question: string;
  label: string;
  saved: boolean;
  phase: Phase;
  sql?: string;
  data?: { columns: string[]; rows: unknown[][]; total: number; truncated: boolean };
  explanation?: string;
  corrected?: boolean;
  error?: string;
  times: Partial<Record<"sql" | "rows" | "explain", number>>;
};

const newId = () => `vivo-${Date.now()}`;

// Cada llamada devuelve los milisegundos desde la anterior.
function stopwatch() {
  let last = performance.now();
  return () => {
    const ms = performance.now() - last;
    last += ms;
    return ms;
  };
}

const fromSaved = (s: Saved): Answer => ({
  id: s.id,
  question: s.question,
  label: s.label,
  saved: true,
  phase: "done",
  sql: s.sql,
  data: { columns: s.columns, rows: s.rows, total: s.total, truncated: false },
  times: {},
});

export function Ask({ saved, schema, savedDate, dailyLimit, maxLength }: { saved: Saved[]; schema: SchemaTable[]; savedDate: string; dailyLimit: number; maxLength: number }) {
  const { picked, setPicked, setShown, setPreview } = useMap();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer>(() => fromSaved(saved.find((s) => s.id === FEATURED[0]) ?? saved[0]));
  // null hasta la primera respuesta: el conteo real lo lleva el servidor.
  const [remaining, setRemaining] = useState<number | null>(null);
  const running = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const loading = answer.phase !== "done" && answer.phase !== "error";

  const usage = useMemo(() => (answer.sql ? usageOf(answer.sql, schema) : null), [answer.sql, schema]);
  useEffect(() => {
    setShown(usage && { id: answer.id, usage });
    return () => setShown(null);
  }, [answer.id, usage, setShown]);
  useEffect(() => () => running.current?.abort(), []);

  const suggestions = picked
    ? saved
        .filter((s) => picked in s.usage.tables)
        .toSorted((a, b) => Number(b.rows.length > 1) - Number(a.rows.length > 1))
        .slice(0, 4)
    : FEATURED.flatMap((id) => saved.find((s) => s.id === id) ?? []);

  // En pantallas angostas la respuesta queda bajo el borde: se lleva a la vista.
  function revealAnswer() {
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sheet.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }

  function showSaved(s: Saved) {
    running.current?.abort();
    setPreview(null);
    setAnswer(fromSaved(s));
    revealAnswer();
  }

  async function send(q: string) {
    const text = q.trim();
    if (text.length < 3 || loading) return;
    const abort = new AbortController();
    running.current = abort;
    const id = newId();
    const lap = stopwatch();
    const update = (change: (a: Answer) => Partial<Answer>) => setAnswer((a) => (a.id === id ? { ...a, ...change(a) } : a));
    const fail = (error: string) => update(() => ({ phase: "error", error }));
    const on = (e: AskEvent) => {
      if (e.type === "start") setRemaining(e.remaining);
      else if (e.type === "sql") {
        const ms = lap();
        update((a) => ({ phase: "rows", sql: e.sql, times: { ...a.times, sql: (a.times.sql ?? 0) + ms } }));
      } else if (e.type === "retry") update(() => ({ phase: "sql", sql: undefined, corrected: true }));
      else if (e.type === "rows") {
        const ms = lap();
        update((a) => ({ phase: "explain", data: e, corrected: e.corrected, times: { ...a.times, rows: ms } }));
      } else if (e.type === "done") {
        const ms = lap();
        update((a) => ({ phase: "done", explanation: e.explanation, times: { ...a.times, explain: ms } }));
      } else fail(e.error);
    };

    setPreview(null);
    setAnswer({ id, question: text, label: text, saved: false, phase: "sql", times: {} });
    revealAnswer();
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: text }),
        signal: abort.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json();
        if (typeof data.remaining === "number") setRemaining(data.remaining);
        return fail(data.error);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        buffer += part.value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line) as AskEvent;
          finished ||= event.type === "done" || event.type === "error";
          on(event);
        }
      }
      if (!finished) fail("La conexión se cortó antes de terminar. Vuelve a preguntar.");
    } catch {
      if (!abort.signal.aborted) fail("No hubo conexión con el servidor. Revisa tu internet y vuelve a preguntar.");
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(question);
  };

  return (
    <>
      <section aria-labelledby="titulo">
        <h1 id="titulo" className="font-display text-4xl leading-[1.05] font-semibold tracking-[-0.015em] text-balance sm:text-5xl">
          Pregúntale a las ventas
        </h1>
        <p className="mt-3 max-w-[62ch] text-lg leading-snug text-pretty text-muted">
          Escribe en español. El agente arma el SQL, lo ejecuta y te muestra de qué tablas salió la respuesta. Los datos son ficticios: una distribuidora chilena, 2024 y 2025.
        </p>

        <form onSubmit={onSubmit} className="ask-box mt-6">
          <label htmlFor="q" className="sr-only">
            Pregunta sobre las ventas
          </label>
          <textarea
            id="q"
            ref={input}
            rows={1}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(question);
              }
            }}
            maxLength={maxLength}
            aria-describedby="cuota"
            placeholder="Por ejemplo: ¿qué productos se venden más por la web?"
            className="ask-input"
          />
          <button type="submit" disabled={loading || question.trim().length < 3 || remaining === 0} className="btn-primary">
            {loading ? "Consultando…" : "Preguntar"}
          </button>
        </form>
        <p id="cuota" className="mt-2 text-sm text-muted">
          {remaining === null ? `Hasta ${dailyLimit} preguntas propias por día.` : `Te quedan ${remaining} de ${dailyLimit} preguntas propias hoy.`} Las de abajo ya están respondidas y no gastan ninguna.
        </p>

        <div data-lista className="mt-6 scroll-mt-6">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
            <h2 className="font-semibold">
              {picked ? (
                <>
                  Preguntas que usan <span className="font-mono text-[0.95em]">{picked}</span>
                </>
              ) : (
                "Para empezar"
              )}
            </h2>
            {picked && (
              <button type="button" className="btn-quiet" onClick={() => setPicked(null)}>
                Quitar filtro
              </button>
            )}
          </div>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {suggestions.map((s) => (
              <li key={s.id} className="border-t border-line">
                <button
                  type="button"
                  aria-pressed={answer.id === s.id}
                  onClick={() => showSaved(s)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setPreview({ id: s.id, usage: s.usage })}
                  onPointerLeave={() => setPreview(null)}
                  className="suggestion"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section ref={sheet} aria-labelledby="respuesta" aria-busy={loading} className="sheet scroll-mt-3">
        <h2 id="respuesta" className="font-display text-2xl leading-tight font-semibold text-balance wrap-anywhere">
          {answer.label}
        </h2>

        {answer.saved ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <p>Respuesta guardada de la evaluación del {savedDate}.</p>
            <button type="button" className="btn-quiet -ml-2 sm:ml-0" disabled={loading || remaining === 0} onClick={() => send(answer.question)}>
              Preguntarla en vivo
            </button>
          </div>
        ) : (
          <Steps answer={answer} />
        )}

        {answer.phase === "error" && (
          <div role="alert" className="mt-5 rounded-lg border border-bad/40 bg-bad/6 px-4 py-3">
            <p className="font-medium text-bad">{answer.error}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 text-sm">
              {answer.data && <p>El resultado de abajo sí es válido; solo falta la explicación.</p>}
              {remaining === 0 ? (
                <p>Las preguntas ya respondidas siguen disponibles.</p>
              ) : (
                <button
                  type="button"
                  className="btn-quiet -ml-2"
                  onClick={() => {
                    setQuestion(answer.question);
                    input.current?.focus();
                  }}
                >
                  Editar la pregunta
                </button>
              )}
            </div>
          </div>
        )}

        {/* El espacio se reserva mientras se escribe la explicación, para que la tabla no salte al llegar. */}
        {answer.data?.rows.length !== 0 && (answer.phase === "explain" || answer.explanation) && (
          <div className="mt-5 min-h-[3lh] max-w-[65ch] text-lg leading-snug text-pretty">{answer.explanation && <p className="appear">{answer.explanation}</p>}</div>
        )}
        {answer.data && answer.sql && (
          <div key={answer.id} className="mt-6">
            <Result sql={answer.sql} {...answer.data} />
          </div>
        )}
        {answer.sql && (
          <div className="mt-8">
            <Sql sql={answer.sql} tables={usage ? Object.keys(usage.tables) : []} />
            <a href="#mapa" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-field underline underline-offset-4 lg:hidden">
              Ver en el mapa las tablas que usa
            </a>
          </div>
        )}
      </section>
    </>
  );
}

const STEPS = [
  { key: "sql", wait: "Escribir el SQL", now: "Escribiendo el SQL", done: "SQL escrito" },
  { key: "rows", wait: "Consultar la base", now: "Consultando la base", done: "Base consultada" },
  { key: "explain", wait: "Explicar el resultado", now: "Explicando el resultado", done: "Resultado explicado" },
] as const;

const seconds = (ms: number) => ms < 100 ? "menos de 0,1 s" : `${(ms / 1000).toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

function Steps({ answer }: { answer: Answer }) {
  const current = STEPS.find((s) => s.key === answer.phase);
  return (
    <div className="mt-4">
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s) => {
          const ms = answer.times[s.key];
          const state = answer.phase === s.key ? "now" : ms !== undefined ? "done" : "wait";
          return (
            <li key={s.key} className="step" data-state={state}>
              <span aria-hidden="true" className="step-rail">
                <span className="step-tape" />
              </span>
              <span className="flex justify-between gap-2 text-sm">
                <span>{state === "wait" ? s.wait : s[state]}</span>
                {state === "done" && <span className="text-muted tabular-nums">{seconds(ms!)}</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {answer.corrected && <p className="mt-3 text-sm text-muted">El primer SQL falló. El agente leyó el error y lo corrigió en el segundo intento.</p>}
      <p role="status" className="sr-only">
        {current ? `${current.now}…` : answer.phase === "done" ? `Respuesta lista. ${answer.explanation}` : ""}
      </p>
    </div>
  );
}

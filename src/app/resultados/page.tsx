import type { Metadata } from "next";
import { Cases } from "@/components/Cases";
import { evalDate, evalScore, Ruler } from "@/components/Ruler";
import { schemaTables } from "@/lib/agent";
import evalData from "@/lib/eval-data.json";
import { usageOf } from "@/lib/usage";

export const metadata: Metadata = { title: "Evaluación · Agente SQL" };

export default function Resultados() {
  const schema = schemaTables();
  // Los fallidos primero: son lo más interesante de leer.
  const cases = evalData.cases.toSorted((a, b) => Number(a.ok) - Number(b.ok)).map((c) => ({ ...c, usage: usageOf(c.gotSql, schema) }));
  return (
    <>
      <section aria-labelledby="titulo-eval">
        <h1 id="titulo-eval" className="font-display text-4xl leading-[1.05] font-semibold tracking-[-0.015em] text-balance sm:text-5xl">
          Acertó {evalScore}
        </h1>
        <p className="mt-3 mb-8 max-w-[62ch] text-lg leading-snug text-pretty text-muted">
          Son 30 preguntas de prueba, corridas el {evalDate}. Cada casilla es una pregunta: las rojas son los fallos. Elige una para comparar los dos SQL.
        </p>
        <Ruler />
      </section>
      <Cases cases={cases} />
    </>
  );
}

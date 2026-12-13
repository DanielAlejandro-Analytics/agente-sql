import Link from "next/link";
import { Ask } from "@/components/Ask";
import { evalDate, evalScore, Ruler } from "@/components/Ruler";
import { schemaTables } from "@/lib/agent";
import { DAILY_LIMIT, MAX_QUESTION } from "@/lib/quota";
import { savedAnswers } from "@/lib/saved";

export default function Home() {
  return (
    <>
      <Ask saved={savedAnswers()} schema={schemaTables()} savedDate={evalDate} dailyLimit={DAILY_LIMIT} maxLength={MAX_QUESTION} />
      <section aria-labelledby="eval">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id="eval" className="font-display text-2xl font-semibold text-balance">
            Acertó {evalScore} preguntas de prueba
          </h2>
          <Link href="/resultados" className="inline-flex min-h-11 items-center font-semibold text-field underline underline-offset-4">
            Ver cada caso
          </Link>
        </div>
        <Ruler />
      </section>
    </>
  );
}

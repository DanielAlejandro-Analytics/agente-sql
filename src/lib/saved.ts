// Respuestas guardadas: el SQL que el modelo escribió en la evaluación, ejecutado sobre la base al compilar.
// Sirven para explorar el demo sin gastar la cuota. Solo entran los casos correctos.
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { schemaTables, SHOWN_ROWS } from "./agent.ts";
import evalData from "./eval-data.json" with { type: "json" };
import { usageOf, type Usage } from "./usage.ts";

export type Saved = { id: string; label: string; question: string; sql: string; columns: string[]; rows: unknown[][]; total: number; usage: Usage };

// Las preguntas del eval terminan diciendo qué columnas mostrar; como sugerencia sobra.
const shortLabel = (q: string) => q.replace(/\?\s+Muestra .*$/, "?");

export function savedAnswers(): Saved[] {
  const db = new DatabaseSync(join(process.cwd(), "data/ventas.db"), { readOnly: true });
  const schema = schemaTables();
  const out = evalData.cases
    .filter((c) => c.ok)
    .map((c) => {
      const stmt = db.prepare(c.gotSql);
      stmt.setReturnArrays(true);
      const rows = stmt.all() as unknown as unknown[][];
      return {
        id: c.id,
        label: shortLabel(c.question),
        question: c.question,
        sql: c.gotSql,
        columns: stmt.columns().map((x) => x.name),
        rows: rows.slice(0, SHOWN_ROWS),
        total: rows.length,
        usage: usageOf(c.gotSql, schema),
      };
    });
  db.close();
  return out;
}

// Qué tablas, columnas y uniones toca un SQL. Alimenta el mapa de la base; funciona en el navegador.
import { tokens } from "./format.ts";

export type SchemaTable = { name: string; cols: { name: string; type: string; fk?: string }[] };
// joins: claves foráneas usadas, como "ventas.cliente_id".
export type Usage = { tables: Record<string, string[]>; joins: string[] };

const CLAUSE = new Set(["select", "from", "join", "on", "where", "group", "order", "having", "limit"]);
const NOT_ALIAS = new Set(["cross", "natural", "full", "right", "using", "window", "except", "intersect"]);

export function usageOf(sql: string, schema: SchemaTable[]): Usage {
  const clean = sql.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ");
  const toks = tokens(clean).filter((t) => t.kind !== "ws");
  const low = toks.map((t) => t.text.toLowerCase());
  const byName = new Map(schema.map((t) => [t.name, t]));
  const used = new Map<string, Set<string>>();
  const aliases = new Map<string, Set<string>>();
  const refs = new Set<number>(); // posiciones que son nombre de tabla o alias, no columnas

  const alias = (name: string, table: string) => aliases.set(name, (aliases.get(name) ?? new Set()).add(table));

  let clause = "";
  low.forEach((t, i) => {
    if (CLAUSE.has(t)) clause = t;
    const prev = low[i - 1];
    if (!byName.has(t) || !(prev === "from" || prev === "join" || (prev === "," && clause === "from"))) return;
    if (!used.has(t)) used.set(t, new Set());
    alias(t, t);
    refs.add(i);
    const j = low[i + 1] === "as" ? i + 2 : i + 1;
    if (toks[j]?.kind === "id" && !NOT_ALIAS.has(low[j])) {
      alias(low[j], t);
      refs.add(j);
    }
  });

  const has = (table: string, col: string) => byName.get(table)!.cols.some((c) => c.name === col);
  toks.forEach((t, i) => {
    if (t.kind !== "id" || refs.has(i) || low[i + 1] === "." || low[i - 1] === "as") return;
    const owners = low[i - 1] === "." ? [...(aliases.get(low[i - 2]) ?? [])] : [...used.keys()];
    const match = owners.filter((table) => has(table, low[i]));
    // Sin prefijo y en varias tablas a la vez no se sabe de cuál es: mejor no marcar ninguna.
    if (low[i - 1] === "." || match.length === 1) match.forEach((table) => used.get(table)!.add(low[i]));
  });

  const joins: string[] = [];
  for (const [table, cols] of used) {
    for (const c of byName.get(table)!.cols) if (c.fk && cols.has(c.name) && used.has(c.fk)) joins.push(`${table}.${c.name}`);
  }
  return { tables: Object.fromEntries([...used].map(([k, v]) => [k, [...v]])), joins };
}

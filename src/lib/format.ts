// Formato para la interfaz: resaltado de SQL, celdas y escala de las barras. Sin librerías.
const KEYWORDS = new Set(
  "select from where join left inner on and or not in as group by order having limit desc asc distinct case when then else end with over partition sum count avg min max round substr union all is null like between".split(" "),
);

export type Token = { text: string; kind: "kw" | "str" | "num" | "id" | "ws" | "op" };

export function tokens(sql: string): Token[] {
  return (sql.match(/'(?:[^']|'')*'?|\d+(?:\.\d+)?|[A-Za-z_][\w]*|\s+|./g) ?? []).map((text) => ({
    text,
    kind: text.startsWith("'")
      ? "str"
      : /^\d/.test(text)
        ? "num"
        : /^\s/.test(text)
          ? "ws"
          : /^[A-Za-z_]/.test(text)
            ? KEYWORDS.has(text.toLowerCase())
              ? "kw"
              : "id"
            : "op",
  }));
}

const BREAK = new Set(["from", "left", "inner", "join", "where", "group", "having", "order", "limit"]);

// El modelo suele escribir todo en una línea. Se parte antes de cada cláusula principal, sin tocar nada más.
export function layoutSql(sql: string): string {
  if (sql.includes("\n")) return sql.trim();
  let depth = 0;
  let prev = "";
  let out = "";
  for (const t of tokens(sql.trim())) {
    if (t.text === "(") depth++;
    if (t.text === ")") depth--;
    const word = t.text.toLowerCase();
    if (t.kind === "kw" && depth === 0 && BREAK.has(word) && !(word === "join" && (prev === "left" || prev === "inner"))) {
      out = `${out.trimEnd()}\n`;
    }
    if (t.kind !== "ws") prev = word;
    out += t.text;
  }
  return out.trim();
}

const MONEY = /total|monto|precio|venta|vendido|ticket|ingreso/i;
const COUNTED = /cantidad|unidades|clientes|productos|numero|porcentaje|variacion|crecimiento/i;

// money: si la consulta no lee ningún precio, ninguna de sus columnas puede ser plata (total_clientes no es $300).
export function formatCell(v: unknown, column: string, money = true): string {
  if (v === null || v === undefined) return "—";
  if (typeof v !== "number") return String(v);
  if (money && MONEY.test(column) && !COUNTED.test(column)) {
    return `${v < 0 ? "-" : ""}$${Math.round(Math.abs(v)).toLocaleString("es-CL")}`;
  }
  return v.toLocaleString("es-CL", { maximumFractionDigits: 2 });
}

export const readsPrices = (sql: string) => /precio/i.test(sql);

// Los alias del SQL van sin tildes; en pantalla se leen mejor con ellas.
const ACCENTS: Record<string, string> = { region: "región", categoria: "categoría", numero: "número", dia: "día", anio: "año", telefono: "teléfono", variacion: "variación" };
export const columnLabel = (name: string) => name.split("_").map((w) => ACCENTS[w.toLowerCase()] ?? w).join(" ");

// Columnas que se pueden comparar con barras: números que no son identificadores ni años.
export function measures(columns: string[], rows: unknown[][]): number[] {
  if (rows.length < 2) return [];
  return columns.flatMap((c, i) =>
    !/(^|_)(id|anio|año|ano|mes|dia)$/i.test(c) && rows.some((r) => r[i] !== null) && rows.every((r) => r[i] === null || typeof r[i] === "number") ? [i] : [],
  );
}

// Distancia entre marcas de la huincha: 1, 2 o 5 por una potencia de 10, con unas 10 marcas en la barra mayor.
export function tickStep(max: number): number {
  if (!(max > 0)) return 1;
  const raw = max / 10;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

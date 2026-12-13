// Posición de cada tabla en la grilla del mapa (3 columnas × 9 filas; las pares son el espacio entre tarjetas).
// Con este orden ninguna unión se cruza y todas son líneas rectas.
import type { Usage } from "./usage.ts";

export const SPOTS: Record<string, { col: number; row: number }> = {
  regiones: { col: 1, row: 1 },
  vendedores: { col: 3, row: 1 },
  comunas: { col: 1, row: 3 },
  clientes: { col: 1, row: 5 },
  ventas: { col: 3, row: 5 },
  detalle_venta: { col: 3, row: 7 },
  productos: { col: 3, row: 9 },
  categorias: { col: 1, row: 9 },
};

// side: de qué lado del conector está la tabla que tiene la clave foránea.
type Side = "left" | "right" | "top" | "bottom";
export type Edge = { fk: string; to: string; col: number; row: string; side: Side };
export const EDGES: Edge[] = [
  { fk: "vendedores.region_id", to: "regiones", col: 2, row: "1", side: "right" },
  { fk: "comunas.region_id", to: "regiones", col: 1, row: "2", side: "bottom" },
  { fk: "clientes.comuna_id", to: "comunas", col: 1, row: "4", side: "bottom" },
  { fk: "ventas.cliente_id", to: "clientes", col: 2, row: "5", side: "right" },
  { fk: "ventas.vendedor_id", to: "vendedores", col: 3, row: "2 / 5", side: "bottom" },
  { fk: "detalle_venta.venta_id", to: "ventas", col: 3, row: "6", side: "bottom" },
  { fk: "detalle_venta.producto_id", to: "productos", col: 3, row: "8", side: "top" },
  { fk: "productos.categoria_id", to: "categorias", col: 2, row: "9", side: "right" },
];

const OPPOSITE: Record<Side, Side> = { left: "right", right: "left", top: "bottom", bottom: "top" };

// Recorre las uniones desde la primera tabla del FROM: a qué distancia queda cada tabla
// y desde qué lado se extiende cada conector.
export function trace(u: Usage): { table: Record<string, number>; edge: Record<string, { step: number; from: Side }> } {
  const table: Record<string, number> = {};
  const edge: Record<string, { step: number; from: Side }> = {};
  const links = EDGES.filter((e) => u.joins.includes(e.fk));
  for (const start of Object.keys(u.tables)) {
    if (start in table) continue;
    table[start] = 0;
    const queue = [start];
    for (let t = queue.shift(); t; t = queue.shift()) {
      for (const e of links) {
        const owner = e.fk.split(".")[0];
        if (edge[e.fk] || (owner !== t && e.to !== t)) continue;
        edge[e.fk] = { step: table[t], from: owner === t ? e.side : OPPOSITE[e.side] };
        const next = owner === t ? e.to : owner;
        if (!(next in table)) {
          table[next] = table[t] + 1;
          queue.push(next);
        }
      }
    }
  }
  return { table, edge };
}

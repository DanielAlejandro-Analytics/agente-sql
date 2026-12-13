// Autoprueba: node --test src/lib/usage.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { schemaTables } from "./agent.ts";
import evalData from "./eval-data.json" with { type: "json" };
import { EDGES, SPOTS } from "./map-layout.ts";
import { usageOf } from "./usage.ts";

const schema = schemaTables();

test("sigue los alias hasta la tabla y encuentra las uniones", () => {
  const u = usageOf(
    "SELECT r.nombre AS region, SUM(d.cantidad) AS ventas FROM ventas v JOIN detalle_venta AS d ON d.venta_id = v.id JOIN clientes c ON c.id = v.cliente_id JOIN comunas co ON co.id = c.comuna_id JOIN regiones r ON r.id = co.region_id",
    schema,
  );
  assert.deepEqual(Object.keys(u.tables), ["ventas", "detalle_venta", "clientes", "comunas", "regiones"]);
  assert.deepEqual(u.joins.toSorted(), ["clientes.comuna_id", "comunas.region_id", "detalle_venta.venta_id", "ventas.cliente_id"]);
  assert.deepEqual(u.tables.regiones.toSorted(), ["id", "nombre"]);
});

test("no confunde textos, alias de columna ni claves sin unión", () => {
  const u = usageOf("SELECT COUNT(DISTINCT cliente_id) AS clientes FROM ventas WHERE canal = 'productos' -- FROM regiones", schema);
  assert.deepEqual(Object.keys(u.tables), ["ventas"]);
  assert.deepEqual(u.joins, []);
  assert.deepEqual(u.tables.ventas.toSorted(), ["canal", "cliente_id"]);
});

test("tablas separadas por coma", () => {
  assert.deepEqual(Object.keys(usageOf("SELECT p.nombre FROM productos p, categorias c WHERE c.id = p.categoria_id", schema).tables), ["productos", "categorias"]);
});

test("todos los casos del eval usan al menos una tabla", () => {
  for (const c of evalData.cases) assert.ok(Object.keys(usageOf(c.gotSql, schema).tables).length, c.id);
});

test("el mapa dibuja todas las tablas y todas las claves foráneas de la base", () => {
  assert.deepEqual(Object.keys(SPOTS).toSorted(), schema.map((t) => t.name).toSorted());
  const fks = schema.flatMap((t) => t.cols.filter((c) => c.fk).map((c) => `${t.name}.${c.name}>${c.fk}`));
  assert.deepEqual(EDGES.map((e) => `${e.fk}>${e.to}`).toSorted(), fks.toSorted());
});

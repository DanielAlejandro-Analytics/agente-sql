// Autoprueba: node --test src/lib/sql.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSql, runSql, SqlTimeoutError } from "./sql.ts";

test("checkSql acepta consultas de lectura", () => {
  assert.equal(checkSql("SELECT 1"), null);
  assert.equal(checkSql("select 1;"), null);
  assert.equal(checkSql("WITH a AS (SELECT 1) SELECT * FROM a"), null);
  assert.equal(checkSql("SELECT 'delete; drop'"), null); // dentro de comillas no cuenta
  assert.equal(checkSql("SELECT replace(nombre, 'a', 'b') FROM regiones"), null); // la función, no REPLACE INTO
});

test("checkSql rechaza lo que no es una sola lectura", () => {
  for (const sql of [
    "SELECT 1; DELETE FROM ventas",
    "DELETE FROM ventas",
    "PRAGMA table_info(ventas)",
    "ATTACH 'x' AS y",
    "WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r) SELECT * FROM r",
    "SELECT 1 -- ; DROP TABLE x\n; UPDATE ventas SET canal = 'web'",
    "SELECT '--' ; ATTACH 'otro.db' AS q",
    "SELECT file FROM pragma_database_list",
    "WITH a AS (SELECT 1) REPLACE INTO regiones VALUES (1, 'x')",
    "",
  ]) {
    assert.equal(typeof checkSql(sql), "string", sql);
  }
});

test("runSql devuelve columnas y filas", async () => {
  const r = await runSql("SELECT COUNT(*) AS n FROM regiones");
  assert.deepEqual(r.columns, ["n"]);
  assert.deepEqual(r.rows, [[16]]);
  assert.equal(r.truncated, false);
});

test("runSql corta en maxRows", async () => {
  const r = await runSql("SELECT id FROM clientes", { maxRows: 200 });
  assert.equal(r.rows.length, 200);
  assert.equal(r.truncated, true);
});

test("runSql corta una consulta pesada por tiempo", async () => {
  const t = Date.now();
  await assert.rejects(
    runSql("SELECT SUM(a.cantidad * b.cantidad) FROM detalle_venta a, detalle_venta b, ventas c", { timeoutMs: 3000 }),
    SqlTimeoutError,
  );
  assert.ok(Date.now() - t < 4000, `${Date.now() - t} ms`);
});

test("runSql recorta celdas gigantes y corta resultados enormes", async () => {
  const r = await runSql("SELECT printf('%100000s', 'x') AS t, zeroblob(5000) AS b FROM ventas", { maxRows: 5 });
  assert.equal((r.rows[0][0] as string).length, 1001);
  assert.equal(r.rows[0][1], "[5000 bytes]");
  const cols = Array.from({ length: 50 }, (_, i) => `printf('%900s', 'x') AS c${i}`).join(", ");
  await assert.rejects(runSql(`SELECT ${cols} FROM ventas`), /demasiado grande/);
});

test("la base es de solo lectura aunque se salte checkSql", async () => {
  await assert.rejects(runSql("INSERT INTO regiones VALUES (99, 'x')"));
});

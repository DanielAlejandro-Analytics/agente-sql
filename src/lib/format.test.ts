// Autoprueba: node --test src/lib/format.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCell, layoutSql, measures, tickStep, tokens } from "./format.ts";

test("tokens marca palabras clave, cadenas y números", () => {
  assert.deepEqual(
    tokens("SELECT 'a' FROM t LIMIT 3").map((x) => x.kind),
    ["kw", "ws", "str", "ws", "kw", "ws", "id", "ws", "kw", "ws", "num"],
  );
  assert.equal(tokens("select 'it''s'").map((x) => x.text).join(""), "select 'it''s'"); // no pierde texto
});

test("formatCell: nulos, montos y números en formato chileno", () => {
  assert.equal(formatCell(null, "nombre"), "—");
  assert.equal(formatCell(12480000, "total"), "$12.480.000");
  assert.equal(formatCell(12480000, "precio"), "$12.480.000");
  assert.equal(formatCell(1532, "unidades"), "1.532");
  assert.equal(formatCell(36.456, "porcentaje"), "36,46");
  assert.equal(formatCell("Ferretería Sur", "cliente"), "Ferretería Sur");
});

test("formatCell: un conteo no es plata", () => {
  assert.equal(formatCell(300, "total_clientes"), "300");
  assert.equal(formatCell(2340, "total_ventas", false), "2.340");
  assert.equal(formatCell(51894.875, "precio_promedio"), "$51.895");
  assert.equal(formatCell(-1500, "total"), "-$1.500");
});

test("layoutSql parte las cláusulas sin cambiar el SQL", () => {
  const sql = "SELECT a, (SELECT 1 FROM t) FROM ventas v LEFT JOIN b ON b.id = v.id WHERE x = ' from ' GROUP BY a LIMIT 3";
  const out = layoutSql(sql);
  assert.equal(out.replace(/\s+/g, " "), sql);
  assert.deepEqual(out.split("\n").map((l) => l.split(" ")[0]), ["SELECT", "FROM", "LEFT", "WHERE", "GROUP", "LIMIT"]);
});

test("measures ignora identificadores, textos y resultados de una fila", () => {
  assert.deepEqual(measures(["id", "cliente", "total"], [[1, "a", 5], [2, "b", null]]), [2]);
  assert.deepEqual(measures(["total"], [[5]]), []);
});

test("tickStep da pasos redondos", () => {
  assert.equal(tickStep(1842273800), 200000000);
  assert.equal(tickStep(171), 20);
  assert.equal(tickStep(0), 1);
});

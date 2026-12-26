import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanPresence, contraste, TEXTE } from "../lib/presence.ts";
import { parts } from "../lib/parts.ts";
test("compteur : texte unique, valeurs bornées, plus aucune trace de simulation", () => {
  assert.equal(TEXTE, "Personnes visitant la boutique");
  const v = cleanPresence({ mode: "simulation", publicDisplay: true, min: 3, max: 12, interval: 9, text: "{n} curieux" });
  assert.deepEqual(v, { publicDisplay: true, refresh: 30, seuil: 1, color: "#ffffff", bg: "#0a0a0a", position: "bas" });
  const w = cleanPresence({ refresh: 1, seuil: 5000, color: "red;}", bg: null, position: "x" }); assert.deepEqual([w.refresh, w.seuil, w.color, w.bg, w.position, w.publicDisplay], [10, 99, "#ffffff", "#0a0a0a", "bas", false]);
});
test("contraste", () => { assert.ok(contraste("#ffffff", "#0a0a0a") > 15); assert.equal(contraste("#777777", "#777777"), 1); });
test("pourcentages : entiers, somme toujours égale à 100", () => {
  assert.deepEqual(parts([22000, 16990]), [56, 44]); assert.deepEqual(parts([1, 1, 1]), [34, 33, 33]); assert.deepEqual(parts([0, 0]), [0, 0]); assert.deepEqual(parts([5]), [100]);
  for (let k = 1; k < 400; k++) { const v = Array.from({ length: 1 + (k % 8) }, (_, i) => (k * 7919 * (i + 3)) % 9973); assert.equal(parts(v).reduce((s, x) => s + x, 0), 100); }
});

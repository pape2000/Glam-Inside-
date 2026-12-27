import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanPresence, contraste, depart, PRESENCE, pretendReel, suivant } from "../lib/presence.ts";
import { avecPlacements, cleanPlacements, emplacements, placer } from "../lib/classement.ts";
import { parts } from "../lib/parts.ts";
test("compteur : simulé par défaut, valeurs bornées, texte libre ou vide", () => {
  assert.deepEqual(cleanPresence({ publicDisplay: true }), { ...PRESENCE, publicDisplay: true }); assert.equal(PRESENCE.mode, "simulation");
  const w = cleanPresence({ mode: "x", debutMin: 1, debutMax: 90, pasMin: 0, pasMax: 50, refresh: 1, color: "red;}", texte: "" }); assert.deepEqual([w.mode, w.debutMin, w.debutMax, w.pasMin, w.pasMax, w.refresh, w.color, w.texte], ["simulation", 20, 25, 1, 3, 10, "#ffffff", ""]);
  assert.equal(cleanPresence({ mode: "reel" }).mode, "reel"); assert.ok(pretendReel("Visiteurs réels") && pretendReel("En direct") && !pretendReel("Personnes visitant la boutique"));
});
test("compteur simulé : départ de 20 à 25, plus 1 à 3, plafond respecté", () => {
  const vus = new Set<number>(), pas = new Set<number>();
  for (let k = 0; k < 4000; k++) { let n = depart(PRESENCE); vus.add(n); assert.ok(n >= 20 && n <= 25); for (let i = 0; i < 30; i++) { const m = suivant(n, PRESENCE); if (n < PRESENCE.plafond) { assert.ok(m - n >= 1 && m - n <= 3); pas.add(m - n); } else assert.equal(m, n); assert.ok(m <= PRESENCE.plafond); n = m; } }
  assert.deepEqual([...vus].sort(), [20, 21, 22, 23, 24, 25]); assert.deepEqual([...pas].sort(), [1, 2, 3]);
});
test("classement : sections publiées et actives seulement, sans toucher aux autres", () => {
  const [a, b, d] = ["a", "b", "d"].map((x) => x.repeat(8) + "-1111-4111-8111-111111111111"), S = (id: string, type: string, content: object, enabled = true) => ({ id, type, name: type, content: content as Record<string, unknown>, enabled });
  const l = [S(a, "new", { title: "Dernières arrivées", layout: "liste" }), S(b, "promotions", { title: "Vitrine", layout: "defile", pieces: [{ product: [7], image: "x" }] }), S(d, "products", { title: "Éteinte" }, false), S("e", "newsletter", {})];
  assert.deepEqual(emplacements(l).map((e) => [e.titre, e.places, e.fixes]), [["Dernières arrivées", 6, []], ["Vitrine", null, [7]]]);
  const p = placer({ [d]: [5], [a]: [1, 5] }, 5, [b], [a, b]); assert.deepEqual(p, { [d]: [5], [a]: [1], [b]: [5] }); assert.deepEqual(placer(p, 9, [a], [a, b])[a], [9, 1]); assert.deepEqual(cleanPlacements({ x: [1], [a]: ["2", -1, 2] }), { [a]: [2] });
  assert.deepEqual((avecPlacements(l[1], p).content.pieces as { product: number[] }[]).map((x) => x.product[0]), [5, 7]); assert.equal(avecPlacements(l[0], {}), l[0]);
});
test("contraste", () => { assert.ok(contraste("#ffffff", "#0a0a0a") > 15); assert.equal(contraste("#777777", "#777777"), 1); });
test("pourcentages : entiers, somme toujours égale à 100", () => {
  assert.deepEqual(parts([22000, 16990]), [56, 44]); assert.deepEqual(parts([1, 1, 1]), [34, 33, 33]); assert.deepEqual(parts([0, 0]), [0, 0]);
  for (let k = 1; k < 400; k++) { const v = Array.from({ length: 1 + (k % 8) }, (_, i) => (k * 7919 * (i + 3)) % 9973); assert.equal(parts(v).reduce((s, x) => s + x, 0), 100); }
});

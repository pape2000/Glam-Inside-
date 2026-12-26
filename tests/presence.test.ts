import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanPresence, phrase, simulated } from "../lib/presence.ts";
test("nombre simulé : toujours dans la fourchette, toute la fourchette utilisée, changement à chaque intervalle", () => {
  for (const [min, max, interval] of [[3, 12, 9], [40, 60, 3], [1, 2, 5]]) { const vus = new Set<number>(); let avant = -1, memes = 0; for (let k = 0; k < 3000; k++) { const n = simulated({ min, max, interval }, 1.8e12 + k * interval * 1000); assert.ok(n >= min && n <= max); if (n === avant) memes++; vus.add(n); avant = n; } assert.equal(vus.size, max - min + 1); assert.ok(memes <= 50, `${memes} répétitions sur 3000`); }
  assert.equal(simulated({ min: 5, max: 5, interval: 4 }), 5);
});
test("texte et réglages : valeurs absentes ou étranges ramenées à des valeurs sûres", () => {
  assert.equal(phrase({ text: "" }, 1), "1 personne visite la boutique"); assert.equal(phrase({ text: "{n} en ligne" }, 7), "7 en ligne");
  const v = cleanPresence({ mode: "simulation", publicDisplay: true, min: 3, max: 12, interval: 9 }); assert.deepEqual([v.position, v.bg, v.color, v.interval, v.seuil], ["bas", "#0a0a0a", "#ffffff", 9, 2]); const w = cleanPresence({ min: 50, max: 4, color: "red;}", bg: null, position: "x" }); assert.deepEqual([w.min, w.max, w.color, w.position], [50, 50, "#ffffff", "bas"]);
});

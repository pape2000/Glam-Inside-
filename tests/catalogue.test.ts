import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractFeatures, htmlToText, parseCatalogue, parseCsv, slugify } from "../lib/catalogue.ts";
test("CSV : guillemets, retours à la ligne et séparateur détecté", () => {
  assert.deepEqual(parseCsv('\uFEFFa;b\r\n"x;1";"dit ""oui""\nfin"\r\n'), [["a", "b"], ["x;1", 'dit "oui"\nfin']]);
  assert.deepEqual(parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
});
test("doublons, prix illisibles et anciens prix incohérents sont signalés", () => {
  const r = parseCatalogue("name;price;recommended_price;product_id;category1\nA;1 000,0;900;1;BRACELETS\nA;1000;;1;BRACELETS\nB;abc;;2;\n;100;;3;", "csv");
  assert.equal(r.items.length, 1); assert.equal(r.items[0].price, 1000); assert.equal(r.items[0].compareAt, null);
  assert.equal(r.issues.filter((i) => i.level === "error").length, 3);
});
test("HTML retiré, scripts compris", () => { assert.equal(htmlToText('<p>Bonjour&nbsp;<b>vous</b></p><script>alert(1)</script><p>&eacute;t&eacute;</p>'), "Bonjour vous\nété"); });
test("pyramide olfactive extraite", () => {
  const r = extractFeatures("Un beau parfum.\nNOTE DE TÊTE : CITRON, BERGAMOTE\nNotes de cœur: Rose");
  assert.deepEqual(r.features, [{ label: "Notes de tête", value: "Citron, bergamote" }, { label: "Notes de cœur", value: "Rose" }]); assert.equal(r.description, "Un beau parfum.");
});
test("adresses propres", () => { assert.equal(slugify("L'Œil d'Été & Co"), "l-oeil-d-ete-et-co"); assert.equal(slugify("★"), "article"); });
test("export réel : 454 produits uniques, tous valides", () => {
  const d = JSON.parse(readFileSync(new URL("../data/catalogue.json", import.meta.url), "utf8"));
  assert.equal(d.items.length, 454); assert.equal(new Set(d.items.map((i: { externalId: string }) => i.externalId)).size, 454);
  for (const i of d.items) { assert.ok(i.price > 0); assert.ok(i.compareAt === null || i.compareAt > i.price); }
});

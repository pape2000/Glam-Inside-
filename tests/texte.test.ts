import assert from "node:assert/strict";
import { test } from "node:test";
import { blocs } from "../lib/texte.ts";
test("description : sauts oubliés, puces et pavés, sans changer un mot", () => {
  const a = "La beauté de son jus.« Dior Homme Intense est un oriental « sec » et tenace. » François Demachy, Parfumeur-Créateur DiorUne composition charnelle.";
  assert.equal(blocs(a).length, 3); assert.equal(blocs(a).map((b) => (b.kind === "p" ? b.text : "")).join(""), a);
  assert.deepEqual(blocs("Intro\n• Un\n• Deux\nFin").map((b) => b.kind), ["p", "ul", "p"]);
  assert.ok(blocs("Une phrase assez longue pour remplir la ligne entière. ".repeat(20)).every((b) => b.kind === "p" && b.text.length < 460));
  for (const s of ["Eau de parfum 2.0 de McQueen, L’Homme", "N°26 Perla est un parfum. Très doux !", ""]) assert.equal(blocs(s).length, s ? 1 : 0);
});

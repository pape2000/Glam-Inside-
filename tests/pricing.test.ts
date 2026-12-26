import test from "node:test";
import assert from "node:assert/strict";
import { computeTotals, fullAddress, matchZones, phoneKey, promotionAmount, type Promotion } from "../lib/pricing.ts";
const P = (o: Partial<Promotion> = {}): Promotion => ({ id: 1, name: "Test", code: "T10", kind: "percent", value: 10, startsAt: null, endsAt: null, maxUses: null, perCustomer: null, uses: 0, minAmount: 0, appliesTo: "all", active: true, productIds: [], excludedIds: [], categoryIds: [], ...o });
const L = [{ productId: 1, categoryIds: [5], unitPrice: 10000, quantity: 2 }, { productId: 2, categoryIds: [6], unitPrice: 5000, quantity: 1 }];
const Z = { id: 1, name: "Z", areas: [], fee: 2000, freeFrom: 20000, delay: "" };
test("pourcentage, exclusions et ciblage", () => {
  assert.equal(promotionAmount(P(), L).amount, 2500);
  assert.equal(promotionAmount(P({ excludedIds: [1] }), L).amount, 500);
  assert.equal(promotionAmount(P({ appliesTo: "selection", categoryIds: [6] }), L).amount, 500);
  assert.equal(promotionAmount(P({ appliesTo: "selection", productIds: [1], excludedIds: [1] }), L).amount, 0);
});
test("montant fixe plafonné au panier concerné", () => {
  assert.equal(promotionAmount(P({ kind: "fixed", value: 3000 }), L).amount, 3000);
  assert.equal(promotionAmount(P({ kind: "fixed", value: 90000, appliesTo: "selection", productIds: [2] }), L).amount, 5000);
});
test("conditions : dates, limite, minimum, état", () => {
  const now = Date.parse("2026-12-25T12:00:00Z");
  for (const [o, re] of [[{ active: false }, /actif/], [{ startsAt: "2026-12-26T00:00:00Z" }, /encore/], [{ endsAt: "2026-12-25T12:00:00Z" }, /expiré/], [{ maxUses: 3, uses: 3 }, /limite/], [{ minAmount: 25001 }, /partir de/]] as [Partial<Promotion>, RegExp][]) {
    const r = promotionAmount(P(o), L, now); assert.equal(r.amount, 0); assert.match(r.reason!, re);
  }
});
test("pas de cumul : la remise la plus avantageuse gagne", () => {
  const t = computeTotals(L, { code: P(), automatic: [P({ id: 2, code: null, value: 30 })] }, Z);
  assert.equal(t.discount, 7500); assert.equal(t.promotion!.id, 2); assert.equal(t.total, 25000 - 7500 + 2000);
});
test("livraison offerte calculée après remise", () => {
  assert.equal(computeTotals(L, { code: null, automatic: [] }, Z).shipping, 0);
  assert.equal(computeTotals(L, { code: P({ value: 30 }), automatic: [] }, Z).shipping, 2000);
  assert.equal(computeTotals(L, { code: null, automatic: [] }, null).shipping, null);
});
test("numéros de téléphone équivalents", () => { for (const s of ["78 486 63 27", "+221 78 486 63 27", "00221784866327", "221784866327"]) assert.equal(phoneKey(s), "784866327"); });

test("livraison : zones retrouvées d'après l'adresse", () => {
  const z = [{ name: "Toutes destinations", areas: [] }, { name: "dkr", areas: [] }, { name: "Banlieue", areas: ["Pikine", "Guédiawaye"] }, { name: "Thiès", areas: [] }], n = (a: string) => matchZones(a, z).map((x) => x.name);
  assert.deepEqual(n("Plateau, Dakar"), ["dkr"]); assert.deepEqual(n("GUEDIAWAYE cité 3"), ["Banlieue"]); assert.deepEqual(n("thies nord"), ["Thiès"]); assert.deepEqual(n("Pikine, Dakar"), ["Banlieue"]); assert.deepEqual(n("Saint-Louis"), []); assert.deepEqual(n("Dakarois"), []); assert.deepEqual(n(""), []);
});
test("adresse : un champ aujourd'hui, trois hier", () => { assert.equal(fullAddress({ address: "Rue 10", district: "", city: "" }), "Rue 10"); assert.equal(fullAddress({ address: "Rue 10", district: "Fann", city: "Dakar" }), "Rue 10, Fann, Dakar"); });

import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyWaveSignature } from "../lib/payments.ts";
test("notification Wave : seule une signature exacte et récente est acceptée", () => {
  const body = '{"type":"checkout.session.completed"}', s = "secret-de-test", now = 1_800_000_000_000, t = now / 1000, sig = createHmac("sha256", s).update(t + body).digest("hex");
  assert.equal(verifyWaveSignature(`t=${t},v1=${sig}`, body, s, now), true);
  assert.equal(verifyWaveSignature(`t=${t},v1=${sig}`, body + " ", s, now), false);
  assert.equal(verifyWaveSignature(`t=${t},v1=${sig}`, body, "autre", now), false);
  assert.equal(verifyWaveSignature(`t=${t - 3600},v1=${sig}`, body, s, now), false);
  assert.equal(verifyWaveSignature(null, body, s, now), false);
});

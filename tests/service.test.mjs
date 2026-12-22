import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { init, study, authorized } from "../server/service.mjs";
import handler from "../api/study.mjs";
import deck from "../public/deck.json" with { type: "json" };
test("unique bilingual deck", () => {
  assert.equal(new Set(deck.map((x) => x[0])).size, 9000);
  assert.ok(deck.every((x) => x[1]));
});
test("private by default", async () => {
  const k = "a".repeat(32);
  assert.ok(authorized(k, "Bearer " + k));
  assert.ok(!authorized(k, "Bearer nope"));
  assert.ok(!authorized("", "Bearer "));
  delete process.env.DATABASE_URL;
  const status = await handler(
    { headers: {} },
    { setHeader() {}, status: (n) => ({ json: () => n }) },
  );
  assert.equal(status, 503);
});
test("transactional FSRS, stale writes, history, independent modes", async () => {
  const db = new PGlite();
  try {
    await init(db);
    await init(db);
    const a = { word: "allocate", mode: "read", grade: 3, revision: 0 };
    const post = (data) => study(db, "POST", data);
    assert.equal((await post({ ...a, grade: 0 }))[0], 400);
    const results = await Promise.all([post(a), post(a)]);
    assert.deepEqual(results.map((x) => x[0]).sort(), [200, 409]);
    assert.equal((await post({ ...a, revision: 1, grade: 1 }))[1].revision, 2);
    assert.equal((await post({ ...a, mode: "spell" }))[0], 200);
    const state = (await study(db, "GET"))[1];
    assert.equal(state.cards.length, 2);
    assert.equal(state.history.find((x) => x.mode === "read").pass, 1);
  } finally {
    await db.close();
  }
});

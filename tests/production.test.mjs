import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import handler from "../api/study.mjs";
test(
  "production session privacy, revocation and PostgreSQL",
  { skip: !process.env.TEST_POSTGRES_URL },
  async () => {
    process.env.APP_KEY = randomBytes(32).toString("hex");
    process.env.DATABASE_URL = process.env.TEST_POSTGRES_URL;
    let cookie = "";
    const request = async (method, body, extra = {}) => {
      const headers = {};
      const data = await handler(
        { headers: { cookie, "x-yuzu-request": "1", ...extra }, method, body },
        {
          setHeader: (k, v) => (headers[k] = v),
          status: (status) => ({ json: (result) => ({ status, result }) }),
        },
      );
      return { ...data, headers };
    };
    assert.equal((await request("GET")).status, 401);
    assert.equal(
      (await request("POST", null, { authorization: "Bearer wrong" })).status,
      401,
    );
    const login = await request("POST", null, {
      authorization: "Bearer " + process.env.APP_KEY,
    });
    assert.equal(login.status, 200);
    assert.ok(!JSON.stringify(login).includes(process.env.APP_KEY));
    const field = login.headers["Set-Cookie"];
    assert.match(field, /HttpOnly; Secure; SameSite=Strict; Max-Age=43200/);
    cookie = field.split(";")[0];
    const body = { word: "allocate", mode: "read", grade: 3, revision: 0 };
    assert.equal(
      (await request("POST", body, { origin: "https://other.invalid" })).status,
      403,
    );
    assert.equal(
      (await request("POST", body, { "x-yuzu-request": "" })).status,
      403,
    );
    const writes = await Promise.all([
      request("POST", body),
      request("POST", body),
    ]);
    assert.deepEqual(writes.map((r) => r.status).sort(), [200, 409]);
    const saved = await request("GET");
    assert.equal(saved.result.cards[0].revision, 1);
    assert.equal(saved.result.history[0].total, 1);
    assert.equal(saved.headers["Cache-Control"], "private, no-store");
    assert.equal((await request("DELETE")).status, 200);
    assert.equal((await request("GET")).status, 401);
  },
);

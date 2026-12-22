import pg from "pg";
import { study, authorized, init } from "../server/service.mjs";
import { randomBytes, createHmac } from "node:crypto";
const cookieName = "__Host-yuzu";
const fingerprint = (token) =>
  createHmac("sha256", process.env.APP_KEY).update(token).digest("hex");
function cookie(res, token) {
  res.setHeader(
    "Set-Cookie",
    cookieName +
      "=" +
      token +
      "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" +
      (token ? 43200 : 0),
  );
}
let ready;
async function connect() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    allowExitOnIdle: true,
    connectionTimeoutMillis: 6000,
  });
  pool.on("error", (err) => console.error("pool", err.code));
  const db = {
    exec: (sql) => pool.query(sql),
    query: (...args) => pool.query(...args),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(client);
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
  };
  try {
    await init(db);
    return db;
  } catch (e) {
    await pool.end();
    throw e;
  }
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!process.env.DATABASE_URL || !(process.env.APP_KEY?.length >= 32))
    return res.status(503).json({});
  const h = req.headers;
  if (!["POST", "GET", "DELETE"].includes(req.method))
    return res.status(405).json({});
  if (
    req.method !== "GET" &&
    (h["x-yuzu-request"] !== "1" ||
      (h["sec-fetch-site"] && h["sec-fetch-site"] !== "same-origin") ||
      (h.origin && h.origin !== "https://" + h.host))
  )
    return res.status(403).json({});
  const login = req.method === "POST" && !!h.authorization;
  const token = /(?:^|; *)__Host-yuzu=([a-f0-9]{64})(?:;|$)/.exec(
    h.cookie || "",
  )?.[1];
  if (login ? !authorized(process.env.APP_KEY, h.authorization) : !token) {
    if (req.method === "DELETE") {
      cookie(res, "");
      return res.status(200).json({});
    }
    return res.status(401).json({});
  }
  try {
    ready ??= connect().catch((e) => {
      ready = undefined;
      throw e;
    });
    const db = await ready;
    if (login) {
      const fresh = randomBytes(32).toString("hex");
      await db.query("DELETE FROM sessions WHERE expires_at<=now()");
      await db.query("INSERT INTO sessions(fingerprint) VALUES ($1)", [
        fingerprint(fresh),
      ]);
      cookie(res, fresh);
      return res.status(200).json({});
    }
    if (req.method === "DELETE") {
      await db.query("DELETE FROM sessions WHERE fingerprint=$1", [
        fingerprint(token),
      ]);
      cookie(res, "");
      return res.status(200).json({});
    }
    const valid = await db.query(
      "SELECT 1 FROM sessions WHERE fingerprint=$1 AND expires_at>now()",
      [fingerprint(token)],
    );
    if (!valid.rows.length) return res.status(401).json({});
    const [status, result] = await study(db, req.method, req.body);
    return res.status(status).json(result);
  } catch (e) {
    console.error("study", e.code);
    return res.status(500).json({});
  }
}

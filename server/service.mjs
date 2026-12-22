import { readFileSync } from "node:fs";
import { createEmptyCard, fsrs } from "ts-fsrs";
import { timingSafeEqual, createHash } from "node:crypto";
const words = new Set(
  JSON.parse(readFileSync(new URL("../public/deck.json", import.meta.url))).map(
    (x) => x[0],
  ),
);
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: false });
const digest = (s) => createHash("sha256").update(s).digest();
export function authorized(key, header) {
  return (
    typeof key === "string" &&
    key.length >= 32 &&
    timingSafeEqual(digest("Bearer " + key), digest(header || ""))
  );
}
export async function init(db) {
  await db.exec(schema);
}
export async function study(db, method, data = {}, now = new Date()) {
  if (method === "GET") {
    const cards = (
      await db.query(
        "SELECT word,mode,revision,card->>'due' as due FROM progress",
      )
    ).rows;
    const history = (
      await db.query(
        `SELECT to_char(reviewed_at AT TIME ZONE 'Asia/Shanghai','YYYY-MM-DD') AS day,mode,count(*)::int AS total,count(*) FILTER(WHERE first_seen)::int AS fresh,count(*) FILTER(WHERE grade>1)::int AS pass FROM reviews WHERE reviewed_at >= now()-interval '8 days' GROUP BY 1,2`,
      )
    ).rows;
    return [200, { cards, history }];
  }
  if (method !== "POST") return [405, {}];
  const { word, mode, grade, revision } = data ?? {};
  if (
    !words.has(word) ||
    !["read", "listen", "spell"].includes(mode) ||
    ![1, 2, 3, 4].includes(grade) ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return [400, {}];
  return db.transaction(async (tx) => {
    const old = (
      await tx.query(
        "SELECT * FROM progress WHERE word=$1 AND mode=$2 FOR UPDATE",
        [word, mode],
      )
    ).rows[0];
    if ((old?.revision ?? 0) !== revision) return [409, {}];
    const card = scheduler.next(
      old?.card ?? createEmptyCard(now),
      now,
      grade,
    ).card;
    const saved = await tx.query(
      `INSERT INTO progress(word,mode,card) VALUES($1,$2,$3) ON CONFLICT(word,mode) DO UPDATE SET card=excluded.card,revision=progress.revision+1 WHERE progress.revision=$4 RETURNING revision`,
      [word, mode, JSON.stringify(card), revision],
    );
    if (!saved.rows.length) return [409, {}];
    await tx.query(
      "INSERT INTO reviews(word,mode,grade,reviewed_at,first_seen) VALUES($1,$2,$3,$4,$5)",
      [word, mode, grade, now, !old],
    );
    return [
      200,
      { word, mode, due: card.due, revision: revision + 1, at: now },
    ];
  });
}

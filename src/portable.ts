import { fsrs, createEmptyCard, type Card, type Grade } from "ts-fsrs";
const scheduler = fsrs({ request_retention: 0.9, enable_fuzz: false });
type Entry = { word: string; mode: string; revision: number; card: Card };
type Stat = {
  mode: string;
  day: string;
  total: number;
  fresh: number;
  pass: number;
};
type Action = { word: string; mode: string; revision: number; grade: Grade };
export function portable(payload?: object) {
  const store: { entries: Record<string, Entry>; history: Stat[] } = JSON.parse(
    localStorage.getItem("yume-v1") || '{"entries":{},"history":[]}',
  );
  if (!payload)
    return {
      local: true,
      cards: Object.values(store.entries).map(
        ({ word, mode, revision, card }) => ({
          word,
          mode,
          revision,
          due: card.due,
        }),
      ),
      history: store.history,
    };
  const { word, mode, revision, grade } = payload as Action;
  const key = mode + "-" + word,
    old = store.entries[key],
    at = new Date();
  if ((old?.revision ?? 0) !== revision) throw Error("409");
  const card = scheduler.next(old?.card ?? createEmptyCard(at), at, grade).card;
  store.entries[key] = { word, mode, revision: revision + 1, card };
  const day = new Date(at.getTime() + 28800000).toISOString().slice(0, 10);
  let stat = store.history.find((h) => h.day === day && h.mode === mode);
  if (!stat) {
    stat = { day, mode, total: 0, fresh: 0, pass: 0 };
    store.history.push(stat);
  }
  stat.total++;
  stat.fresh += Number(!old);
  stat.pass += Number(grade > 1);
  localStorage.setItem("yume-v1", JSON.stringify(store));
  return { word, mode, revision: revision + 1, at, due: card.due };
}

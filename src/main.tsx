import { portable } from "./portable";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Layers,
  Headphones,
  Keyboard,
  Volume2,
  ArrowRight,
  Search,
  CloudCheck,
  HardDrive,
  LogOut,
  MoonStar,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Check,
  Target,
} from "lucide-react";
import "./style.css";
type Word = [string, string, string, number];
const modes = { read: "看词识义", listen: "听音辨义", spell: "拼写练习" };
type Mode = keyof typeof modes;
type Card = { word: string; mode: Mode; due: string; revision: number };
type Stats = {
  mode: Mode;
  day: string;
  total: number;
  fresh: number;
  pass: number;
};
type State = { cards: Card[]; history: Stats[]; local?: boolean };
const priority =
  "allocate mitigate significant hypothesis sanction mechanism phenomenon contribute establish evidence indicate predict deteriorate sustain consume".split(
    " ",
  );
const day = (offset = 0) =>
  new Date(Date.now() + 8 * 3600000 - offset * 86400000)
    .toISOString()
    .slice(0, 10);
const tip: Record<string, string> = {
  allocate: "The operating system allocates memory to each process.",
  mitigate: "Wetlands help mitigate the impact of floods.",
  significant: "The difference was statistically significant.",
  hypothesis: "We designed a study to test this hypothesis.",
  sanction: "The committee refused to sanction the experiment.",
  mechanism: "Researchers have proposed a possible mechanism.",
  phenomenon: "The phenomenon occurs only at low temperatures.",
  contribute: "Several factors contribute to soil erosion.",
  establish: "The study could not establish a causal link.",
  evidence: "The evidence supports our initial prediction.",
  indicate: "The results indicate a change in behavior.",
  predict: "Models help us predict future demand.",
  deteriorate: "Air quality may deteriorate in winter.",
  sustain: "The ecosystem cannot sustain a larger population.",
  consume: "Modern processors consume less power.",
};
async function api(payload?: object) {
  if (import.meta.env.MODE === "portable") return portable(payload);
  const r = await fetch("/api/study", {
    method: payload ? "POST" : "GET",
    headers: {
      "X-Yuzu-Request": "1",
      "Content-Type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
function App() {
  const [deck, D] = useState<Word[]>([]),
    [state, S] = useState<State>(),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const [mode, M] = useState<Mode>("read"),
    [library, L] = useState(false),
    [query, Q] = useState(""),
    [page, P] = useState(0);
  const [show, V] = useState(false),
    [input, I] = useState(""),
    [chosen, C] = useState(""),
    [audio, A] = useState("");
  const [goal, G] = useState(Number(localStorage.goal) || 20),
    [now, N] = useState(Date.now());
  function reset() {
    window.speechSynthesis?.cancel();
    V(false);
    I("");
    C("");
    A("");
    N(Date.now());
  }
  const [failed, setFailed] = useState(false);
  async function authenticate(method: "POST" | "DELETE", key?: string) {
    B(true);
    try {
      const response = await fetch("/api/study", {
        method,
        redirect: "error",
        headers: {
          "X-Yuzu-Request": "1",
          ...(key ? { Authorization: "Bearer " + key } : {}),
        },
      });
      if (!response.ok) throw Error(String(response.status));
      setFailed(false);
      if (method === "DELETE") {
        S(undefined);
        reset();
        Q("");
        L(false);
        E("401");
      } else await load();
    } catch (e) {
      setFailed(true);
      E(method === "DELETE" ? "logout" : (e as Error).message);
    } finally {
      B(false);
    }
  }
  async function load() {
    B(true);
    E("");
    try {
      const [data, words] = await Promise.all([
        api(),
        deck.length
          ? deck
          : import.meta.env.MODE === "portable"
            ? (JSON.parse(
                document.getElementById("data")!.textContent!,
              ) as Word[])
            : (fetch("/deck.json").then((r) => r.json()) as Promise<Word[]>),
      ]);
      const map = new Map(words.map((w) => [w[0], w]));
      D([
        ...priority.flatMap((w) => (map.has(w) ? [map.get(w)!] : [])),
        ...words.filter((w) => !priority.includes(w[0])),
      ]);
      S(data);
      reset();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    sessionStorage.removeItem("keyValue");
    void load();
  }, []);
  if (error === "401")
    return (
      <form
        method="post"
        className="login box"
        onSubmit={(e) => {
          e.preventDefault();
          void authenticate(
            "POST",
            String(new FormData(e.currentTarget).get("key")),
          );
          e.currentTarget.reset();
        }}
      >
        <MoonStar />
        <h1>登录梦词</h1>
        <p>
          请输入部署时设置的个人访问密钥。
          {failed ? "上次验证失败。" : ""}
        </p>
        <input type="password" name="key" required placeholder="个人访问密钥" />
        <button disabled={busy} className="primary">
          进入学习
        </button>
      </form>
    );
  if (error === "logout")
    return (
      <section className="login box">
        退出未确认，请重试。
        <button onClick={() => authenticate("DELETE")}>重新退出</button>
      </section>
    );
  if (error)
    return (
      <section className="login box">
        <h2>
          {error === "409"
            ? "另一台设备已更新这张卡"
            : error === "503"
              ? "服务尚未配置数据库或访问密钥"
              : "暂时无法确认学习进度"}
        </h2>
        <button className="primary" onClick={load}>
          重新同步
        </button>
      </section>
    );
  if (!state) return <div className="login">正在载入梦词…</div>;
  const cards = state.cards.filter((c) => c.mode === mode);
  const known = new Map(cards.map((c) => [c.word, c]));
  const due = cards
    .filter((c) => Date.parse(c.due) <= now)
    .sort((a, b) => a.due.localeCompare(b.due));
  const stats = state.history.filter((h) => h.mode === mode);
  const today = stats.find((h) => h.day === day()),
    fresh = today?.fresh ?? 0;
  const current = chosen || due[0]?.word;
  const word = current
    ? deck.find((w) => w[0] === current)
    : fresh < goal
      ? deck.find((w) => !known.has(w[0]))
      : undefined;
  const [w, z, p, extra] = word || ["", "", "", 0];
  const correct = input.trim().toLowerCase() === w;
  const filtered = deck.filter(
    ([en, cn]) => en.includes(query.toLowerCase()) || cn.includes(query),
  );
  const counts = Array.from(
    { length: 7 },
    (_, i) => stats.find((h) => h.day === day(6 - i))?.total || 0,
  );
  function speak(en: string) {
    A("");
    if (!window.speechSynthesis) {
      A("当前设备不支持朗读");
      return;
    }
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(en);
    utter.lang = "en-US";
    utter.rate = 0.86;
    utter.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error))
        A("朗读失败，请检查系统英语语音包");
    };
    speechSynthesis.speak(utter);
  }
  async function grade(g: number) {
    if (busy) return;
    B(true);
    try {
      const card = await api({
        mode,
        word: w,
        grade: g,
        revision: known.get(w)?.revision ?? 0,
      });
      const date = new Date(Date.parse(card.at) + 28800000)
        .toISOString()
        .slice(0, 10);
      const prev = stats.find((h) => h.day === date);
      const next = {
        mode,
        day: date,
        total: (prev?.total ?? 0) + 1,
        fresh: (prev?.fresh ?? 0) + Number(card.revision === 1),
        pass: (prev?.pass ?? 0) + Number(g > 1),
      };
      S({
        ...state!,
        cards: [
          ...state!.cards.filter((c) => c.word !== w || c.mode !== mode),
          card,
        ],
        history: [...state!.history.filter((h) => h !== prev), next],
      });
      reset();
    } catch (e) {
      E((e as Error).message);
    } finally {
      B(false);
    }
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <strong>
            <i>
              <MoonStar size={22} />
            </i>
            YumeWords
          </strong>
          <nav>
            {["今日学习", "我的词库"].map((name, i) => (
              <button
                key={name}
                disabled={busy}
                className={library === !!i ? "active" : ""}
                onClick={() => {
                  L(!!i);
                  reset();
                }}
              >
                {i ? <BookOpen /> : <Layers />}
                {name}
              </button>
            ))}
          </nav>
          <button disabled={busy} onClick={load} title="刷新进度">
            {state.local ? <HardDrive /> : <CloudCheck />}
            {state.local ? "本地保存" : "云端同步"}
          </button>
          {!state.local && (
            <button
              aria-label="退出"
              onClick={() => {
                void authenticate("DELETE");
              }}
            >
              <LogOut />
            </button>
          )}
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            <small>TOEFL &nbsp; / &nbsp; 9000</small>
            <h1>{library ? "我的词库" : "今日学习"}</h1>
          </div>
          <div className="switch">
            {[BookOpen, Headphones, Keyboard].map((Icon, i) => {
              const m = Object.keys(modes)[i] as Mode;
              return (
                <button
                  disabled={busy}
                  key={m}
                  className={mode === m ? "selected" : ""}
                  onClick={() => {
                    M(m);
                    reset();
                  }}
                >
                  <Icon />
                  {modes[m]}
                </button>
              );
            })}
          </div>
        </div>
        {library ? (
          <section className="box">
            <div className="search">
              <Search />
              <input
                placeholder="搜索英文或中文释义"
                value={query}
                onChange={(e) => {
                  Q(e.target.value.trim());
                  P(0);
                }}
              />
              {filtered.length} 词
            </div>
            <p>ECDICT · 托福标签 6,936 词 + 进阶补充 2,064 词</p>
            {filtered.slice(page * 20, page * 20 + 20).map(([en, cn, , ex]) => (
              <div className="row" key={en}>
                <button aria-label={"朗读 " + en} onClick={() => speak(en)}>
                  <Volume2 />
                </button>
                <div>
                  <b>{en}</b>{" "}
                  <small>
                    {ex ? "补充" : "托福"} · {known.has(en) ? "已学" : "新词"}
                  </small>
                  <p>{cn}</p>
                </div>
                <button
                  className="pill"
                  disabled={busy}
                  onClick={() => {
                    reset();
                    C(en);
                    L(false);
                    window.scrollTo(0, 0);
                  }}
                >
                  练习
                </button>
              </div>
            ))}
            <div className="pager">
              <button
                disabled={!page}
                onClick={() => {
                  P(page - 1);
                  window.scrollTo(0, 0);
                }}
              >
                <ChevronLeft />
              </button>
              {page + 1} / {Math.ceil(filtered.length / 20) || 1}
              <button
                disabled={(page + 1) * 20 >= filtered.length}
                onClick={() => {
                  P(page + 1);
                  window.scrollTo(0, 0);
                }}
              >
                <ChevronRight />
              </button>
            </div>
          </section>
        ) : (
          <div className="grid">
            <section className="box study" key={mode + w}>
              <div className="meta">
                <span className="pill">
                  {known.has(w) ? "复习" : "新词"} ·{" "}
                  {extra ? "进阶补充" : "托福核心"}
                </span>
                <span>待复习 {due.length}</span>
              </div>
              {word ? (
                <>
                  <div className="face">
                    {mode === "listen" && !show ? (
                      <button className="listen" onClick={() => speak(w)}>
                        <Volume2 size={36} />
                        播放单词
                      </button>
                    ) : mode === "spell" && !show ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          V(true);
                        }}
                      >
                        <h3>{z}</h3>
                        <input
                          autoComplete="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          value={input}
                          onChange={(e) => I(e.target.value)}
                          placeholder="输入英文单词"
                        />
                      </form>
                    ) : (
                      <>
                        <h2>{w}</h2>
                        <button
                          className="sound"
                          aria-label="朗读单词"
                          onClick={() => speak(w)}
                        >
                          {p && "/" + p + "/"} <Volume2 />
                        </button>
                      </>
                    )}
                    {audio && <p>{audio}</p>}
                    {show ? (
                      <div className="answer">
                        {mode === "spell" && (
                          <p>
                            {correct
                              ? "拼写正确"
                              : "你的答案 · " + (input || "未填写")}
                          </p>
                        )}
                        <h3>{z}</h3>
                        {tip[w] && <p>{tip[w]}</p>}
                      </div>
                    ) : (
                      <p>
                        {mode === "spell"
                          ? "尝试拼写，再核对答案"
                          : "先在心里回忆中文意思"}
                      </p>
                    )}
                  </div>
                  {!show ? (
                    <button className="primary" onClick={() => V(true)}>
                      查看答案 <ArrowRight />
                    </button>
                  ) : (
                    <div className="grades">
                      {["忘记", "困难", "记得", "轻松"].map((s, i) => (
                        <button
                          key={s}
                          disabled={
                            busy || (mode === "spell" && !correct && i > 0)
                          }
                          onClick={() => grade(i + 1)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="face">
                  <Check />
                  <h3>本轮已完成</h3>
                  <p>可切换训练模式或稍后检查到期卡片</p>
                  <button className="primary" onClick={load}>
                    检查复习
                  </button>
                </div>
              )}
            </section>
            <aside>
              <section className="box">
                <h4>
                  <Target />
                  今日新词
                  <select
                    aria-label="每日目标"
                    value={goal}
                    onChange={(e) => {
                      localStorage.goal = e.target.value;
                      G(+e.target.value);
                    }}
                  >
                    {[5, 10, 20, 30, 50, 100].map((n) => (
                      <option key={n} value={n}>
                        {n} 词 / 天
                      </option>
                    ))}
                  </select>
                </h4>
                <div className="number">
                  {fresh} <span>/ {goal}</span>
                </div>
                <div className="track">
                  <div
                    style={{ width: Math.min(100, (fresh * 100) / goal) + "%" }}
                  />
                </div>
                <div className="meta">
                  <span>已学 {cards.length} 词</span>
                  <span>共 9,000 词</span>
                </div>
              </section>
              <section className="box">
                <h4>
                  <CalendarDays />
                  近七天练习
                </h4>
                <div className="chart">
                  {counts.map((n, i) => (
                    <div key={i}>
                      {n}
                      <div
                        style={{
                          height: 4 + (60 * n) / Math.max(...counts, 1),
                        }}
                      />
                      {i === 6 ? "今" : day(6 - i).slice(-2)}
                    </div>
                  ))}
                </div>
                <div className="meta">
                  <span>今日作答 {today?.total || 0} 次</span>
                  <span>记得 {today?.pass || 0} 次</span>
                </div>
              </section>
            </aside>
          </div>
        )}
        <footer>
          按训练模式独立统计 · 北京时间 &nbsp; / &nbsp; FSRS &nbsp; · &nbsp;{" "}
          <a href="/ECDICT-LICENSE.txt">ECDICT</a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

import { build } from "vite";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
const bundle = await build({
  configFile: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  mode: "portable",
  build: {
    write: false,
    lib: { entry: "src/main.tsx", formats: ["iife"], name: "YumeWords" },
  },
});
const output = [bundle].flat()[0].output;
const js = output.find((x) => x.type === "chunk").code;
const css = output.find((x) => x.fileName.endsWith(".css")).source;
const licenses = [
  "public/ECDICT-LICENSE.txt",
  ...["react", "react-dom", "scheduler", "lucide-react", "ts-fsrs"].map(
    (n) => "node_modules/" + n + "/LICENSE",
  ),
]
  .map((n) => n + "\n" + read(n, "utf8"))
  .join("\n\n");
const html =
  read("index.html", "utf8")
    .split("<script")[0]
    .replace("</head>", "<style>" + css + "</style></head>") +
  '<script id="data" type="application/json">' +
  read("public/deck.json", "utf8").replaceAll("<", "\\u003c") +
  "</script><script>" +
  js.replaceAll("</script", "<\\/script") +
  '</script><details style="max-width:90%;margin:0 auto 32px;color:#697089;font-size:12px" id="license"><summary>开源许可 · 单文件本地版，进度仅保存在此浏览器</summary><pre style="white-space:pre-wrap">' +
  licenses.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
  "</pre></details></body></html>";
mkdirSync("portable", { recursive: true });
write(
  "portable/YumeWords.html",
  html.replaceAll("/ECDICT-LICENSE.txt", "#license"),
);

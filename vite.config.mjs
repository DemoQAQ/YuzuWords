import { defineConfig } from "vite";
import { PGlite } from "@electric-sql/pglite";
import { study, init } from "./server/service.mjs";
export default defineConfig({
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [
        "**/.env*",
        "**/*.{pem,key,p12,pfx}",
        "**/.npmrc",
        "**/.git/**",
        "**/.local/**",
      ],
    },
  },
  plugins: [
    {
      name: "local-api",
      apply: "serve",
      configureServer(server) {
        const db = new PGlite(process.env.TEST_DB ? "memory://" : ".local");
        const ready = init(db);
        server.middlewares.use("/api/study", async (req, res) => {
          try {
            if (
              !/^127[.]0[.]0[.]1(:[0-9]+)?$|^localhost(:[0-9]+)?$/.test(
                req.headers.host || "",
              ) ||
              (req.headers.origin &&
                new URL(req.headers.origin).host !== req.headers.host) ||
              (req.method === "POST" && req.headers["x-yuzu-request"] !== "1")
            ) {
              res.writeHead(403);
              return res.end();
            }
            await ready;
            let raw = "";
            for await (const part of req) {
              raw += part;
              if (raw.length > 4096) throw Error();
            }
            const [code, json] = await study(
              db,
              req.method,
              raw ? JSON.parse(raw) : {},
            );
            res.writeHead(code, {
              "Content-Type": "application/json",
              "Cache-Control": "no-store",
            });
            res.end(JSON.stringify({ ...json, local: true }));
          } catch (e) {
            console.error("Local API request failed");
            res.writeHead(500);
            res.end();
          }
        });
      },
    },
  ],
});

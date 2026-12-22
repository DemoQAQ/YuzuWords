# YuzuWords

梦词 · YumeWords 0.1.1
React + TypeScript · Vite · Vercel Node Functions · PostgreSQL · ts-fsrs

## 本地运行
Node 24，项目根目录运行
```sh
npm ci
npm run dev
```
打开终端显示的本机地址。仅供本机使用，开发 API 免登录，禁止对外暴露。开发数据库位于 .local，停服后复制整个目录备份。npm run portable 可另生成 portable/YumeWords.html，下载后用桌面浏览器打开。单文件版仅靠浏览器本地存储，移动文件、清理数据或无痕浏览可能导致进度丢失。三种环境的进度相互独立。

## 练习规则
先选模式，调节该设备的每日新词目标，每个模式单独计算。优先显示到期卡，新词从 15 个有例句的引导词开始。回忆后评分，忘记对应 Again，另外三项计入记得。拼写错误只允许 Again。目标按北京时间重置。独立 FSRS 卡片的目标保留率为 0.9。听音使用设备英语语音，部分系统需要联网或安装语音包。点击顶部同步按钮刷新其他设备进度，冲突时重新同步。词库练习会实际更新调度。首页不在答题途中自动换题。

## 发布
1. 从 main 创建开发分支，测试通过后提交 PR。不要提交 .env、数据库、访问密钥或学习记录。参见 SECURITY.md。
2. GitHub 启用 Actions，检查 checks。Vercel 导入该仓库，框架 Vite，根目录为仓库根，Node 24，构建 npm run build，输出 dist。保留 api/study.mjs 和 vercel.json。单独托管 dist 没有后端。
3. 使用独立 PostgreSQL 库，配置服务端 DATABASE_URL 为供应商提供的 TLS 池化连接串，设置 APP_KEY 为密码管理器生成的长随机值（例如 openssl rand -hex 32 的输出）。仅通过 Vercel 环境变量输入，不加 VITE_ 前缀，不提交密钥。预览环境使用独立测试库与密钥。首次授权请求执行 server/schema.sql，需要建表权限。生产库建议开启自动备份。
4. 部署后检查 /api/study 未登录返回 401，未配置返回 503。登录后搜索 allocate，练习并刷新，在第二台设备验证进度。共享密钥持有人都可修改同一份数据，个人版不适合多人。登录密钥仅在登录时提交。HTTPS 会话 Cookie 最长 12 小时，退出后服务端注销。轮换 APP_KEY 并重新部署可使旧会话失效。站点静态词库公开。
5. 每个改动走分支和 PR，预览验收后合并 main。数据库改动须先备份并保持上一版本兼容。异常时恢复上次成功的 Vercel 部署，数据库单独恢复，先在隔离库验证。
## 测试
npm run check 执行后端测试、类型检查和打包。设置 TEST_POSTGRES_URL 可增加真实 PostgreSQL 联调，只能用一次性空测试库，会写入记录。npx playwright install chromium --only-shell 后运行 npm run e2e。npm run portable 后运行 node scripts/check-portable.mjs。CI 使用独立 PostgreSQL 服务。
## 数据
[ ECDICT ](https://github.com/skywind3000/ECDICT) 的 ecdict.csv，MIT 许可见 public/ECDICT-LICENSE.txt。6936 个带 toefl 标签的纯小写词头，加 2064 个来自 cet6、ky 或 ielts 标签的高频补充词。非 ETS 官方词表。保留原词典释义、音标及缺项，未经逐条人工校订。原始 CSV 指纹在 docs/source.sha256，重建命令 python scripts/deck.py /path/to/ecdict.csv。引导例句为本项目编写。范围与下一版计划见 docs/PLAN.md。

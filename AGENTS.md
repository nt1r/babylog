# AGENTS.md

本项目人工与 Agent 协作开发的核心边界与导航索引。

## 文档指针（按需读取）

- **代码审查、前端交互/视觉改动、维护中文注释或 Go 跨模块改动** → 先读 `CODING_STANDARDS.md`
- **新增、修改或审查测试，或制定 OpenSpec `test-plan.md`** → 先读 `docs/testing-guide.md`
- **架构设计、模块命名、核对业务术语或既有架构权衡** → 先读 `GLOSSARY.md` 与 `docs/adr/`
- **调整视觉样式、亮暗主题或分类色 Token** → 先读 `docs/design-system.md`
- **做免登录 UI 视觉自查（390px 移动 + 桌面亮暗态无头截屏）** → 先读 `docs/temp-verification.md`（前端纯 TS 逻辑单测统一维护在 `tests/` 并经 `pnpm test:web` 运行；临时 UI 预览入口与截图统一放 `$TMPDIR`、可用 `pnpm verify:ui` 执行并在结束时清理）
- **提交前可选 AI 语义自检（静态门禁之外的业务语义与语境级注释缺陷）** → 使用 `.agents/skills/open-code-review-delegate/SKILL.md`（规则单一事实来源：`.opencodereview/rule.json`）
- **分支策略、Conventional Commits 格式、贡献流程与发版说明** → 先读 `CONTRIBUTING.md`
- **查看可用脚本与依赖版本** → 以 `package.json`、`backend/go.mod` 与 `tsconfig.json` 为单一事实来源

## AI 贡献准则

- **外部讨论区属于人类**：禁止 AI 以自身身份直接在 GitHub Issue / PR 外部讨论区自主发表评论；维护者需要对外发声时，仅输出草稿由其审阅后操作。以下两类合法自动化场景不属此限：① 经维护者明确指令与审阅后通过 `gh` 代为创建或更新 Issue / PR；② CI 确定性脚本（如格式校验引导评论）自动发出的通知。
- **先对齐再实施**：非平凡改动（新功能、架构重构、接口或数据模型变更）开工前须先与维护者对齐方向，沿用 `openspec/` 提案或 Issue 讨论达成共识后再动工。
- **AI 贡献披露**：当提交中较大部分由 AI 生成时，在 commit message 末尾追加 `Assisted-by: <智能体名称>` trailer（如 `Assisted-by: Antigravity`、`Assisted-by: Claude Code`），不以 `Co-authored-by:` 替代，避免污染贡献者署名与后续邮箱绑定校验。
- **遵循统一流程与单入口**：分支与提交约定遵循 `CONTRIBUTING.md`；根目录 `AGENTS.md` 为全仓 AI 规则单一入口，不拆分子目录多份 `AGENTS.md`。

## 工程硬边界

- 后端根目录为 `backend/`；全链路保持 `CGO_ENABLED=0`，开发态与发布态内嵌资源互不污染，开发工具不写入主 `backend/go.mod`。
- 前端包管理器固定为 `pnpm`；若当前 shell 的 `node -v` 与 `.node-version` 不一致，先经本机版本管理器（如 `nvs`）切换；新增或修改路由后运行 `pnpm build:web` 重新生成 `src/routeTree.gen.ts` 并纳入版本控制（保证直接运行 `pnpm check`），避免手动编辑。

## 安全与隐私红线

- 禁止将 `data/`、`*.sqlite`、密码文件、`.env` 或任何真实凭据/个人数据写入仓库、测试或日志。
- 所有 SQL 使用参数化查询，禁止拼接用户输入。
- 维持既有安全基线：加盐 `scrypt` 派生与常量时间比较（`subtle.ConstantTimeCompare`）、`HttpOnly; SameSite=Strict` Cookie、Same-Origin 校验、`os.OpenRoot` / `embed.FS` 防路径穿越、请求体大小与 `Content-Type` 限制、脱敏 `log/slog` 输出。

## OpenSpec 与变更工作流

- 新增或修改系统对外行为、接口契约、认证逻辑或数据结构时，按 `openspec/` 流程（`proposal` -> `specs` -> `design` -> `test-plan` -> `tasks`）推进，并保持 `openspec/specs/` 为系统行为的单一事实来源（`pnpm lint` 已内置 `openspec validate --all --strict`，无需重复串联）。
- 涉及后端框架、数据库或整体架构切换等重大工程重构前，先与维护者确认是否需要通过 `openspec/` 留档。
- 纯样式微调、文案修正、工程配置或局部缺陷修复可直接实施并执行对应验证；若命中以下任一条件，须同轮同步规格或先与维护者确认：
  - `openspec/changes/` 存在覆盖相同页面或接口的未归档活动变更；
  - UI 交互或布局改版涉及 `openspec/specs/` 已记录的页面核心区块与强制提示形态。
- 仓库内 `.omp/` 与 `.pi/` 为不同客户端工具的 OpenSpec 目录；调整 OpenSpec 工作流时保持一致，不单边删除。
- 每个 OpenSpec 变更均须生成 `test-plan.md`（编写计划本身不启动实施）；具体编写与任务编排规则见 `openspec/config.yaml`。

## 任务分流矩阵

按改动范围先读对应规范，有代码修改时先执行格式化（`pnpm format`；仅改动单端且无另一侧工具链时可单独执行 `pnpm exec biome check --write .` 或 `cd backend && gofmt -w .`），再执行最小充分本地检查：

| 改动类型 | 先读文档 | 必跑本地命令 |
| --- | --- | --- |
| **仅前端 `src/` 或 `tests/`** | `CODING_STANDARDS.md`（涉及视觉/配色增读 `docs/design-system.md`；新增或修改单测增读 `docs/testing-guide.md`；需免登录 UI 视觉自查增读 `docs/temp-verification.md`） | `pnpm lint:web && pnpm lint:guardrails && pnpm check && pnpm test:web && pnpm build:web`（免跑 Go 静态检查与 Go 测试；增改路由时同步提交生成的 `src/routeTree.gen.ts`） |
| **仅后端 `backend/`** | `CODING_STANDARDS.md`（新增或修改测试增读 `docs/testing-guide.md`） | `pnpm lint:go && pnpm lint:guardrails && pnpm test:go`（涉及并发、锁或事务补跑 `pnpm test:race`；免跑前端检查、前端单测与构建） |
| **跨端 / OpenSpec 契约变更** | `CODING_STANDARDS.md`、`docs/testing-guide.md`、`openspec/specs/` 对应规格（架构/术语查 `GLOSSARY.md` 与 `docs/adr/`） | `pnpm verify`（依次执行 `lint -> check -> test -> build:web`，`lint` 已内置 `openspec validate --all --strict` 与 `audit:api --strict`）；跨模块重构或涉及单二进制/发版行为补跑 `pnpm test:race && pnpm build` |
| **仅文档 / 模板 / CI 配置** | 变更目标对应的规范文档（发版/流程见 `CONTRIBUTING.md`） | 纯 Markdown 文档/模板改动无需跑重型构建与测试；若触及 `openspec/`、`scripts/`、`.githooks/`、`.opencodereview/` 跑 `pnpm lint:guardrails`；若改 `.github/**/*.yml`、`.opencodereview/*.json`、`.mjs` 或根 JSON/YAML 配置补跑 `pnpm lint:web`；若改 Go 检查脚本补跑 `pnpm lint:go` |

## 执行与 PR 约定

- **信息归属清晰分离**：修改历史归 commit message，修复原因与修复前后行为对比归 PR 正文（变更说明 / 解决方案），代码注释只写当前代码的非显然约束（完整反历史叙事判定法、归属映射表与正反例见 `CODING_STANDARDS.md`）。
- **PR 正文口吻**：以变更者第一人称直接陈述改了什么、为什么改，面向数月后查阅代码与历史记录的维护者；不写成对当前审查者的对话腔（「如您所问」「现已修复完成」「请查看」），不带汇报腔（「本 PR 完成了以下工作」）。
- **验证结论如实记录**：PR 正文保留简短测试与验证说明，如实记录实际执行的命令与观察结果，未验证部分明确说明；不省略或虚报验证项。
- **外部参考直取**：查阅明确的外部公开 GitHub 仓库时，优先通过只读 GitHub API 直取目标文件。

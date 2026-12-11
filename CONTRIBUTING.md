# 贡献指南

感谢你关注并愿意参与 BabyLog 的建设！

## 开发环境准备

运行时版本以仓库根目录的 `.node-version`、`package.json` 中的 `packageManager` 与 `backend/go.mod` 中的 Go 版本为准。

```bash
pnpm install
pnpm admin:init --password-file "$PASSWORD_FILE"
pnpm dev
```

常用校验命令（按改动范围对应的最小充分自检与单端分流见 [AGENTS.md](./AGENTS.md)「任务分流矩阵」）：

- `pnpm format`：自动格式化前后端代码（有代码修改时先运行）
- `pnpm lint`：运行全仓静态检查、格式校验与工程门禁（由 `lint:web`、`lint:guardrails`、`lint:go` 组成，详见 `package.json` 与 `scripts/lint-guardrails.sh`）
- `pnpm check`：运行 TypeScript 类型检查（`tsc --noEmit`）
- `pnpm test`：运行前后端全部常驻测试（依次执行 `pnpm test:web` Vitest 纯逻辑单测与 `pnpm test:go` Go 后端单元/集成测试；并发/事务改动可补跑 `pnpm test:race`）
- `pnpm verify`：按快失败顺序执行跨端完整校验（`lint -> check -> test -> build:web`）
- `pnpm build`：构建前端生产产物并打包单二进制 `bin/babylog`
- `pnpm hooks:install`：可选启用 `.githooks/pre-commit`，按暂存区改动范围自动触发对应静态检查

> 仅修改纯 Markdown 文档或纯 Markdown 模板时，无需执行重型构建与测试；若涉及脚本、钩子、规格或配置文件改动，请统一按 [AGENTS.md](./AGENTS.md)「任务分流矩阵」执行对应静态检查。

## 分支与 PR 流程

### 1. 分支策略与方案对齐

1. 默认日常开发分支为 `dev`，请从 `dev` 拉取特性或修复分支并将 PR 提交到 `dev`（`main` 用于稳定发布）。分支命名推荐使用变更类型前缀：`feat/`、`fix/`、`docs/`、`refactor/`、`perf/`、`test/`、`chore/`、`ci/`。
2. 非平凡改动（新功能、架构重构、接口或数据模型变更）开工前先与维护者对齐方向；涉及系统对外行为、接口、认证或数据模型变更时，按 `openspec/` 流程完成变更提案（`proposal.md`、`specs/`、`design.md`、`test-plan.md`、`tasks.md`）再实施代码。
3. 遵循 [AGENTS.md](./AGENTS.md) 与 [docs/testing-guide.md](./docs/testing-guide.md) 中的测试与验证约束：
   - 纳入 Git 的自动化测试包含后端 Go 单元/集成测试与 `tests/` 下的前端 L1 纯 TS 逻辑单测（严禁引入 DOM 测试框架或将测试文件放入 `src/`）；
   - 开发期临时 UI 视觉预览入口、日志与截图放在系统临时目录，不写入仓库。

### 2. 提交格式（Conventional Commits）

提交信息遵循 [Conventional Commits 1.0.0](https://www.conventionalcommits.org/zh-hans/v1.0.0/) 规范：

```text
<type>[可选 scope]: <description>

[可选正文]

[可选脚注，如 BREAKING CHANGE: ... 或 Assisted-by: ...]
```

- **类型（`type`）**：`feat`（新功能）、`fix`（缺陷修复）、`refactor`（重构）、`perf`（性能优化）、`docs`（文档）、`test`（测试）、`style`（格式调整）、`build`（构建/依赖）、`ci`（CI 配置与脚本）、`chore`（杂项维护）、`revert`（回退）。
- **作用域（`scope`，可省略）**：推荐使用 BabyLog 模块词表：`web`、`ui`、`backend`、`auth`、`baby`、`records`、`dashboard`、`vaccines`、`export`、`openspec`、`test`、`ci`、`release`、`docs`、`deps`、`deps-dev`、`governance`、`review`。
- **破坏性变更**：在 `type` 或 `scope` 后追加 `!`（如 `feat!:`），或在脚注使用 `BREAKING CHANGE: <说明>`。
- **PR 标题与提交一致**：`dev` 分支采用 Squash merge，PR 标题将作为最终提交信息，请同步遵循上述格式。
- **AI 辅助披露**：提交中较大部分由 AI 生成时，在 commit message 末尾追加 `Assisted-by: <智能体名称>` trailer（如 `Assisted-by: Antigravity`、`Assisted-by: Claude Code`），不以 `Co-authored-by:` 替代。

### 3. PR 正文与注释职责分离

- **三方职责清晰分离**：修改历史归 commit message，修复原因与修复前后行为对比归 PR 正文（变更说明 / 解决方案），代码注释只写当前代码的非显然约束（反历史叙事判定法、归属映射表与正反例见 [CODING_STANDARDS.md](./CODING_STANDARDS.md)「中文注释规范」）。
- **PR 正文口吻**：以变更者第一人称直接陈述改了什么、为什么改，面向数月后查阅代码与历史记录的维护者；不写成对当前审查者的对话腔（「如您所问」「现已修复完成」「请查看」），不带汇报腔（「本 PR 完成了以下工作」）。
- **验证结论如实记录**：PR 正文保留简短测试与验证说明，如实记录实际执行的命令与观察结果，未验证部分明确说明，不省略或虚报验证项。

## 发版流程（维护者）

BabyLog 采用 `dev`（日常开发）+ `main`（稳定发布）双分支模型，由推送到 `main` 分支的语义化版本标签（`vX.Y.Z` 或预发布 `vX.Y.Z-rc.1`）触发 `.github/workflows/release.yml` 自动发版。

### CHANGELOG 编写规范

[CHANGELOG.md](./CHANGELOG.md) 中对应版本的正文会被自动提取为 **GitHub Release 发布说明** 与 `dev -> main` Release PR 正文，日常维护请遵循以下约定：

- **面向使用者与运维者**：只记录用户或自部署运维者可感知的功能、交互、安全与部署变更；纯内部重构、测试拆分、注释整理与 Lint 门禁微调等无感知工程改动无需写入。
- **平时持续记入 `## [Unreleased]`**：随特性或修复 PR 顺手补充到顶部的 `## [Unreleased]` 下，发版时交由 `scripts/release.sh` 自动切分为 `## [X.Y.Z] - YYYY-MM-DD` 并保留新的空 `## [Unreleased]`。
- **按标准分组精简书写**（仅保留本次实际有内容的分组）：
  - `### Added`：新增功能或部署能力（首个正式版可视为面向用户的首发功能总览）
  - `### Changed`：已有功能、接口或部署配置的调整与体验优化（涉及不兼容变更时注明 **Breaking**）
  - `### Fixed`：修复影响线上使用或部署的问题
  - `### Security`：安全加固或漏洞修复
  - `### Deprecated` / `### Removed`：废弃或移除的特性/配置（按需使用）

### 方式一：一键发版脚本（推荐）

先确保目标变更已合入 `dev` 且 [CHANGELOG.md](./CHANGELOG.md) 的 `## [Unreleased]` 已记录本次发布条目，随后运行 [scripts/release.sh](./scripts/release.sh)（需已登录 `gh` CLI）：

```bash
# 1. 先演练校验与预览变更计划（不改仓库、不推远端）
pnpm release 0.1.0 --dry-run

# 2. 正式执行自动发版（要求当前工作区干净；推送准备分支后自动切回原分支）
pnpm release 0.1.0
```

脚本会在当前仓库/worktree 目录直接运行，自动校验 SemVer 格式、工作区干净状态与标签唯一性/单调递增，并按仓库「`dev`/`main` 强制 PR」规则自动串联：
1. 若 `origin/dev` 尚未切出目标版本，则基于 `origin/dev` 在当前目录临时切出 `release/vX.Y.Z`，更新 `package.json` 并将 `CHANGELOG.md` 的 `[Unreleased]` 切出为 `## [X.Y.Z] - YYYY-MM-DD`，提交推送后立即切回原分支并清理本地临时分支，随后提 PR 合入 `dev` 并等待 CI 通过；
2. 创建（或复用）`dev -> main` Release PR，等待 CI 通过后以 merge commit 合入 `main`；
3. 复核 `origin/main` 并推送附注标签 `vX.Y.Z`，实时跟踪 `.github/workflows/release.yml` 直至多架构 GHCR 镜像（含 `:latest`）与 GitHub Release 发布完成。

### 方式二：手动分步发版

1. **在 `dev` 准备版本变更并本地预检**：
   - 更新 `package.json` 中的 `"version"` 字段为目标版本（如 `0.1.0`）；
   - 将 [CHANGELOG.md](./CHANGELOG.md) 中的 `[Unreleased]` 整理为对应的 `## [0.1.0] - YYYY-MM-DD` 章节，并保留新的空 `## [Unreleased]` 供后续迭代使用；
   - 运行发版预检脚本校验版本号、`CHANGELOG.md` 章节与测试门禁：
     ```bash
     pnpm release:check --with-tests
     ```
2. **合并 `dev` 到 `main`**：
   - 创建 `dev -> main` 的 Release PR，等待 CI 全量检查通过后合并。
3. **打标签并触发自动发布**：
   ```bash
   git checkout main
   git pull origin main
   pnpm release:check --tag v0.1.0 --require-main --require-clean
   git tag -a v0.1.0 -m "Release v0.1.0"
   git push origin v0.1.0
   ```
   `release.yml` 会复用 [scripts/release-check.sh](./scripts/release-check.sh) 校验标签位于 `main` 历史内、版本号与 `package.json` 一致并提取 `CHANGELOG.md` 对应章节，随后执行完整 lint / 类型检查 / 单元与竞态测试，构建镜像并执行容器级冒烟校验（版本信息、只读根文件系统启动、健康检查与优雅停机），最后推送多架构 GHCR 镜像（`linux/amd64`、`linux/arm64`；仅正式版本标签会更新 `latest` 与 `vX.Y`）、编译 4 平台单二进制及 `SHA256SUMS.txt` 并创建 GitHub Release。
4. **首次发版的一次性仓库核对与线上更新验证**：
   - 在 GitHub 仓库 Settings 中为 `main` 与 `dev` 开启分支保护（要求 CI 通过、禁止强推）；
   - 首次推送镜像后，在 GitHub Packages 页面确认 `ghcr.io/nt1r/babylog` 的可见性设为 **Public**（否则未登录服务器无法拉取镜像）；
   - 在已部署 `latest` 的服务器上执行 `docker compose up -d --force-recreate --wait` 并通过 `docker compose logs --tail=20 babylog` 确认新版本号已生效。

## AI / Agent 辅助贡献约定

欢迎使用 AI 编码助手参与开发；全仓 AI 协作规则以 [AGENTS.md](./AGENTS.md) 为单一事实来源，提交 PR 前请确保：

- **遵守外部讨论区边界**：禁止 AI 以自身身份直接在 GitHub Issue / PR 外部讨论区自主发表评论（讨论区属于人类；维护者需要对外发声时仅输出草稿由其审阅后操作）。以下两类合法自动化场景不属此限：① 经维护者明确指令与审阅后通过 `gh` 代为创建或更新 Issue / PR；② CI 确定性脚本（如格式校验引导评论）自动发出的通知。
- **先对齐方向、聚焦目标**：非平凡改动开工前先通过 OpenSpec 提案或 Issue 讨论与维护者达成一致；改动聚焦于当前目标，不夹带无关重构或无意义格式变更。
- **如实披露 AI 辅助**：提交中较大部分由 AI 生成时，按上文「提交格式」约定在 commit message 末尾追加 `Assisted-by: <智能体名称>` trailer（不以 `Co-authored-by:` 替代）。
- **遵守规范并按分流自检**：遵循 [AGENTS.md](./AGENTS.md) 中的架构、安全与任务分流矩阵、上文「PR 正文与注释职责分离」及 [CODING_STANDARDS.md](./CODING_STANDARDS.md) 的反历史叙事中文注释规范，本地实际运行对应检查命令并如实记录结果。
- **可选本地 AI 委托语义自检（推荐、不阻塞合并）**：提交 PR 前可按 [.agents/skills/open-code-review-delegate/SKILL.md](./.agents/skills/open-code-review-delegate/SKILL.md) 对照 [.opencodereview/rule.json](./.opencodereview/rule.json) 做一次本地语义审查，补充覆盖 `pnpm lint` / `pnpm check` 之外的业务边界与语境级注释缺陷。该环节纯本地执行、零 CI LLM 费用且不阻塞合并；如需启用 `ocr` CLI 的规则合并与精准预览，可按需本地安装 `npm install -g @alibaba-group/open-code-review`（不写入 `package.json`），未安装时 AI 助手可直接读取 `.opencodereview/rule.json` 完成降级自检。

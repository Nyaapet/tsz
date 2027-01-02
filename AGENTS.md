# AGENTS.md

`tsz` 维护天生会背 C 端 Web（`apps/web`，Next App Router + Tailwind）、共享前端包及 Web 部署。后台由 `tsz-admin` 独立开发和发布。 [拆仓说明](docs/features/split-frontend-repositories/plan.md)

## 接手任务

- 先 `git fetch origin`，复用本任务已有的 worktree 或进行中的 PR。新建时从最新 `origin/main` 建独立 worktree 和任务分支，分支名默认 `codex/<slug>`。每个 checkout/index 只允许一个写入者，保留用户改动。通过 PR 进 `main`，禁止在 `main` 或 `dev` 直接开发、提交或推送。
- 沿用当前会话的授权。只要求实施时，交付本地改动与验证结果。「开 PR」或「ship」包含必要的提交、推送和 PR，合并与部署各需对应授权。只有范围、产品行为、不可逆风险或授权需用户决定时才提问，等待时继续可独立完成的工作。
- 每个用户能力或问题只维护一份主记录，跨仓及 PR 直接引用。小改动用任务描述，单模块在对话或已有记录写明方案与验收。复杂跨仓功能及契约、权限、迁移等高风险改动，在 `docs/features/<slug>/` 记录目标、范围、可观察验收、依赖、相关 PR、阶段、阻塞与下一步。
- 多步骤任务先盘点主线已有、可复用、需小改、需新增或受阻的工作，给出剩余关键路径和验证方式。仅较长任务估时，耗时超过原估时的 1.5 倍时说明原因并更新安排。

## 按任务选择流程

项目技能在 `.agents/skills/`，`.claude/skills/` 是兼容入口。按阶段主动调用 Superpowers，优先遵循用户指令和项目约定，复用已有设计、实现与验证。Superpowers 不可用时沿用项目流程并在交付时说明。子代理须有宿主支持及相应授权。

### 任务控制与检查点

- 工程任务先使用 `task-control` 输出任务卡和执行计划，按检查点汇报。发现范围、产品行为、契约、权限或交付终点变化时暂停确认。
- 研究、设计、实现、验收、PR、CI 和部署按阶段推进。小改动保持最小范围，不因加载测试或 UI 技能自动扩展为全仓重型流程。
- 真实页面优先使用 Codex 内置浏览器。内置浏览器无法使用时，报告已完成的代码或 HTTP 验证，不自动切换其他浏览器。

- **小改动** 直接做最小修改并定向检查，不强制评估、写 spec 或新增测试。
- **Bug 或测试失败** 固定版本和现场，用 `systematic-debugging` 复现并定位根因，最小修复后沿原路径回归。 [Bug 修复](.agents/skills/bugfix/SKILL.md)
- **新功能或跨仓改动** 核对已有能力、依赖与契约。新功能或新方案用 `brainstorming`，需要多步骤实现计划时用 `writing-plans`。需求、方案及授权明确后直接实施。 [功能开发](.agents/skills/feature/SKILL.md)
- **补测与契约核对** 业务逻辑和可稳定复现的 Bug 优先测试先行。需要补回归时用 `test-driven-development`，确认旧行为失败后再验证修复。 [测试与验收](.agents/skills/test/SKILL.md)

## 实现约定

- **包边界** 请求、共享逻辑、语音和配置分别放在 `packages/api-client`、`packages/shared`、`packages/voice-editor`、`packages/config`。`packages/frontend-core` 打包供后台按版本使用。改动影响两端时，核对各自的消费者与版本。发包和各端升级分别按授权处理。
- **接口契约** `@tsz/types` 以 `snake_case` 原样镜像后端 JSON，HTTP 层只解析。组件 props 和本地 state 用 `camelCase`。按选定 `tsz-rust` 的 `docs/openapi.json` 和实现核对端点。契约测试的 `PENDING` 只列后端缺失项。对接进度见该仓 `docs/frontend-integration.md`，旧 tsz-go Swagger 仅供历史参考。
- **同步快照** 只读核对不运行生成器。更新时将 `OPENAPI_SOURCE` 指向选定的 Rust spec，清除 `SYNC_OPENAPI_RUNTIME_ONLY` 后运行 `pnpm --filter @tsz/api-client sync:openapi`。禁止手改生成字段，按影响核对运行时校验与消费者。 [契约同步](.agents/skills/contract-sync/SKILL.md)
- **鉴权** 共享逻辑改在 `@tsz/shared/auth`，Web 的 `lib/request`、`stores/user` 只作适配。refresh cookie 受路径限制，受保护路由使用客户端守卫。页内登出、注销用 `window.location` 整页跳转，避免守卫竞态。
- **Web 界面** 复用 `@nyaapet/ui/components` 和项目设计变量，按原型保留功能，关注体验、性能及公开页面 SEO。标题说明用途，按钮命名动作。保留字段要求、权限限制、错误原因、恢复方式和指定品牌文案，删去口号、重复提示及设计说明。 [Web 界面规范](apps/web/style.md)
- **组件试点** 仅[教师班级成员筛选](apps/web/style.md#教师班级成员筛选试点)、[认证表单试点](apps/web/style.md#认证表单试点)、[签到按钮试点](apps/web/style.md#签到按钮试点)、[主错误页重试按钮试点](apps/web/style.md#主错误页重试按钮试点)、[定级结果按钮试点](apps/web/style.md#定级结果按钮试点)、[外观切换按钮试点](apps/web/style.md#外观切换按钮试点)、[定级引导按钮试点](apps/web/style.md#定级引导按钮试点)、[搜索历史按钮试点](apps/web/style.md#搜索历史按钮试点)和[客服链接按钮试点](apps/web/style.md#客服链接按钮试点)可按对应范围使用 @nyaapet/ui。其他页面和共享组件沿用原有入口。
- **主题** `useTheme` 从 `localStorage` 读取偏好并解析系统配色。水合后的 layout effect 将 `.dark` 同步到 `<html>`，避免从 DOM 反推主题。

## 本地开发与验证

- **启动** 使用 `Node = 24.19.0` 和 pnpm `10.33.0`。日常开发用 `pnpm dev`。本地页面验收用 `pnpm build` 后接 `pnpm --filter @tsz/web start`，避免 `next dev` 的内存峰值。API 代理默认 `http://localhost:8383/api/v1`，可用 `BACKEND_API_URL` 覆盖。 [本地环境](.agents/skills/dev-env/SKILL.md)
- **定向检查** 迭代只跑受影响项，代码、配置、依赖和环境相同时复用结果。按需运行 `pnpm test`、`pnpm test:cov`、`pnpm typecheck` 或 `pnpm lint`。纯文档只查格式、链接与行为一致性。`pnpm format` 会写回文件。 [项目命令](package.json)
- **测试取舍** 验证业务行为、权限、契约、异常与并发。覆盖率用于找盲区，不设百分比门槛。精简重复测试，不靠弱断言或排除分支逻辑提高数字。固定文案、配色及装饰尺寸无需逐项断言。 [Vitest 共享配置](vitest.shared-config.ts)
- **音频** 覆盖权限、计费、幂等、保存与回读、资产归属与引用、取消与迟到结果、冲突及失败恢复。音效、解码、波形、播放展示及装饰几何不建专项测试。交付无需真实 Azure/OSS 生成、试听或样本验收。
- **真实联调** 跨仓功能须验证真实用户链路。核实运行版本、代理和数据隔离，关闭目标链路的 mock。页面用 Codex 内置浏览器验收，持久化结果须重新请求或重新打开确认。不维护 E2E 套件。缺环境或凭据时报告未验证项，mock 或各仓测试通过不能代替联调。 [真实后端验收](.agents/skills/test/references/real-backend-acceptance.md)

## 交付与发布

- 实施者在报告完成前用 `verification-before-completion` 核对验收。单独要求审查时只报告发现。获准推送时，对待推送的精确提交做一次独立审查。修复后定向验证、增量复查，范围扩大或初审假设失效才全量重审。 [前端审查](.agents/skills/code-review-frontend/SKILL.md) · [提交、推送与 PR](.agents/skills/ship/SKILL.md)
- 交付时让原生 hooks 执行对应检查。pre-commit 用 Prettier 格式化暂存文件、按包运行 ESLint，commit-msg 校验 Conventional Commits，pre-push 执行 `pnpm typecheck`。禁止 `--no-verify`、`LEFTHOOK=0` 等绕过方式。推送失败先读完整输出，区分钩子、远端拒绝、网络或认证问题，修复根因后重推。 [Hooks 配置](lefthook.yml)
- CI 按分片运行覆盖率测试，校验每个测试文件恰好执行一次。面向 `main` 的 PR 合并报告。`main` 推送仅在同仓 PR 的成功 CI、测试过的 Git tree 与合并来源均匹配时复用结果。手动 CI 始终重跑。 [CI 工作流](.github/workflows/ci.yml)
- 配套发布先验证新旧版本组合与回退限制，再排顺序。`tshb-test` 的 Web 部署绑定当前 GitHub `main` 的 SHA 和成功 CI 的 run/attempt，校验 Linux 制品后用 rsync 上传。禁止部署端重建或服务器拉源码。生产环境启用 `COOKIE_SECURE`，仅纯 HTTP 测试环境可设为 `false`。 [配套发布清单](.agents/skills/contract-sync/references/paired-release.md) · [测试环境部署](.agents/skills/deploy/SKILL.md)
- 按约定终点报告结果。评估交付方案，真实联调说明已走通的用户链路，PR 附链接与实际检查状态，部署附各组件版本与验收结果。区分失败、未运行与未知。

## tshb-test 临时测试数据

所有临时测试（含联调、部署冒烟）在成功、失败或中断后都要清理。中断恢复时先核对已创建及已清理的资源。同一已授权范围内自动清理，不逐次询问或通知，正常结果并入最终验收。

1. **创建前** 确定唯一批次、归属、依赖与清理方式，优先使用独立 fixture。记录精确资源 ID，服务端分配的 ID 在创建后立即登记。保护共享账号、正常数据和共享文件，必须修改既有状态时记录原值并恢复。
2. **涉及 OSS 时** 语音、图片等临时对象只写 `tshb-test-assets/temporary-tests/<run-id>/`。创建本批资源前运行 `scripts/cleanup-test-oss.py --run-id <run-id> --check-permissions`，确认可列举、读取指定版本和永久删除。接口未接入专用前缀时先补齐隔离，保留正常存储根目录。 [OSS 批次与凭据配置](.agents/skills/test/references/oss-test-resources.md)
3. **删除前** 停止本批写入，核实环境、归属、外部引用与并发风险，必要时先做事务回滚预演。禁止凭词面、时间或模糊前缀批删、清空共享库或缓存、关闭约束或更改保留策略。保留既有备份、部署记录和系统日志。
4. **按依赖清理** 涉及 OSS 时运行 `scripts/cleanup-test-oss.py --run-id <run-id> --apply` 删除全部对象版本和删除标记，独立复查后再删对应数据库与缓存登记。按精确 ID 和依赖顺序清理本批账号与会话、词条与发布快照、关联记录、幂等响应、outbox、专属审计、上传暂存和缓存。
5. **独立复核** 确认数据库实体及引用、OSS、缓存无本批残留，受保护数据仍在。清除本地样本、原始录音、凭据、完整数据副本和专用浏览器数据，只留脱敏证据与回执。撤回、归档、禁用或等待生命周期回收均不算清理完成。

归属不明、发现正常业务引用、权限不足或清理失败时，停止有风险的删除，继续安全清理。有残留就报告未清理项、原因及下一步。仅扩大范围或影响正常业务数据时另行确认。

# 环境核对：按证据选择检查

以下路径都相对已经核实的对应 checkout。这里只给诊断入口，不把历史运行记录作为当前值。

## 进程与产物

macOS 可用 `lsof -nP -iTCP:<port> -sTCP:LISTEN` 找监听 PID，再用 `ps -p <pid> -o pid=,ppid=,lstart=,comm=` 和 `lsof -a -p <pid> -d cwd,txt` 查启动时间、cwd/可执行文件。
Linux 用 `ss -ltnp`、`/proc/<pid>/cwd`、`/proc/<pid>/exe`；权限不足标明缺失，不擅自提权。
避免完整进程参数/环境转储，它们可能携带凭据。Next/Vite 子进程、旧 binary 或同仓不同 worktree 要分别核对。

现有 manifest/构建日志能证明版本就复用；mtime、端口、当前 HEAD 或 health 本身不能证明构建 SHA。
需要新进程才能绑定来源时，记录构建输入 SHA/差异和启动句柄，不擅自把原监听服务停掉。

## tsz Web 环境

- 从 `apps/web/next.config.mjs` 核对 `/api/v1` rewrites，以及构建、启动各自读取的 `BACKEND_API_URL`，默认 `http://localhost:8383/api/v1`。
- 沿页面核对实际 client 装配，例如 `apps/web/src/features/placement/lib/client.ts` 直接创建 mock client。报告仍未接通真实 API 的路径。

## tsz-admin 环境

以下路径相对所选 `tsz-admin` checkout。启动命令与本地 env 配置见该仓说明。 [后台本地启动说明](https://github.com/Nyaapet/tsz-admin/blob/main/README.md)

- 在 `apps/admin/vite.config.ts` 与 `apps/admin/src/lib/dev-proxy.ts` 核对 mode、代理目标、路径 rewrite 和 cookie domain。单独验证 preview 或部署产物实际经过的代理。
- 在 `apps/admin/src/lib/env.ts` 与 `apps/admin/src/lib/env-flags.ts` 核对 `VITE_API_BASE_URL`（默认 `/api/v1`）及功能开关。真实语音验收要求 `VITE_ADMIN_TTS_MOCK` 的有效值为 `false`。

两端都核对目标功能开关、浏览器拦截、service worker 和 fixture，通过实际网络响应确认请求去向。记录时省略登录凭据。

## 服务端依赖

前端转发目标涉及 Rust/Agent 时，核实对应任务 checkout 并按需读取其 `.agents/skills/dev-env/SKILL.md`。数据库连接、启动迁移与 worker 规则由服务所属仓库维护，前端不复制默认值。

登录、refresh、草稿创建等会改变会话或数据。明确真实验收范围后可使用已有授权，不为每次请求重复确认；仅诊断时不自动写业务数据。
隔离库/Redis DB 或键空间仍有其他任务数据时不能整库清理。只删除本任务确实创建且可识别的 fixture；保留共享服务。

代码更新不代表运行进程已重启，必须核对进程与制品来源；旧验收记录中的 PID、端口、数据库及 Redis DB 不是本技能的默认设置。

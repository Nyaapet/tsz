---
name: dev-env
description: 用于诊断或按授权准备 tsz Web 本地环境，或联查 tsz-admin 的构建、进程、API 代理和 mock。
---

# 前端环境与真实请求去向

遵循 [AGENTS.md](../../../AGENTS.md)，复用主任务有效版本证据。诊断默认只读；明确要求启动/修复本地环境时完成必要可逆操作，不能接管未知进程或扩大到服务器部署。

1. 核实任务 checkout、SHA 和未提交差异、目标页面、实际 URL、监听 PID、进程 cwd、启动时间及构建来源。端口、mtime、HEAD 和 health 均不能单独证明运行版本。Web 从 3000 查找，Admin 从 3001 查找，以现场进程为准。
2. Web 在 `tsz` 核对 Next rewrites、API 基地址和 cookie 路径，保留 `/api/v1` 前缀。Admin 在所选 `tsz-admin` checkout 读取其 `AGENTS.md`，核对实际 Vite mode 与代理。 [环境核对](references/environment-checks.md) · [后台本地启动说明](https://github.com/Nyaapet/tsz-admin/blob/main/README.md)
3. 检查构建开关、实际 client 装配、service worker 和浏览器请求拦截。用真实只读请求或 Network 响应证明目标链，不输出 token、cookie 或整份 env。
4. Web 验收在本仓运行 `pnpm build` 和 `pnpm --filter @tsz/web start`。代理或构建输入有变化时重建。Admin 按实际启动模式核实路由，Vite dev 的代理结果仅覆盖 dev。

涉及服务端时，从用户目标、Git 身份和工作树列表定位所选 tsz-rust/tsz-agent checkout，按需读取各自 `.agents/skills/dev-env/SKILL.md`；不能从前端健康或代理成功推断数据库隔离、迁移安全及 worker 可用。缺少配套环境就明确未验证项。

只停止/重启本任务拥有且身份明确的进程；记录新服务句柄、日志与清理方式。仅诊断不写业务数据；授权验收的数据清理遵循项目规则，不批量清共享库/缓存或杀原服务。
交付「页面 → URL/进程 → 构建版本 → API 去向 → mock → 已验证/待验证」。真实页面与持久化验收按 [真实后端验收](../test/references/real-backend-acceptance.md)，契约疑点按 [contract-sync](../contract-sync/SKILL.md)。

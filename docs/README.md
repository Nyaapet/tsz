# tsz 文档

## 开发与联调

- Web 和共享包从本仓的任务规范、启动说明和界面规则开始。 [开发规范](../AGENTS.md) · [本地环境](../.agents/skills/dev-env/SKILL.md) · [Web 界面规范](../apps/web/style.md)
- Admin 在 `tsz-admin` 独立开发，Vite 配置和界面规则以该仓为准。 [后台开发规范](https://github.com/Nyaapet/tsz-admin/blob/main/AGENTS.md) · [Admin 界面规范](https://github.com/Nyaapet/tsz-admin/blob/main/apps/admin/style.md)
- 接口以本次任务选定的 `tsz-rust` 版本为准。 [OpenAPI](https://github.com/Nyaapet/tsz-rust/blob/main/docs/openapi.json) · [后端对接](https://github.com/Nyaapet/tsz-rust/blob/main/docs/frontend-integration.md) · [契约同步](../.agents/skills/contract-sync/SKILL.md) · [真实后端验收](../.agents/skills/test/references/real-backend-acceptance.md)
- 涉及 AI 委托、模型或账本的跨仓改动，同时核对 Rust API 和所选 Agent 版本的协议。 [Agent 对接](https://github.com/Nyaapet/tsz-agent/blob/main/docs/integration.md)
- V3 词条编辑的保存、关联和语音规则见指南。 [词条编辑指南](word-editor.md)

## 发布与运维

- 测试环境按组件消费各自仓库的 CI 制品。 [Web 部署](../.agents/skills/deploy/SKILL.md) · [Admin 发布入口](https://github.com/Nyaapet/tsz-admin/blob/main/README.md) · [配套发布清单](../.agents/skills/contract-sync/references/paired-release.md)
- 生产切换、回退及测试环境发布目录的保留规则分开维护。 [生产发布与回退](../deploy/production-frontend.md) · [发布资源保留](../deploy/frontend-retention.md) · [前端拆仓记录](features/split-frontend-repositories/plan.md)

## 功能记录

- 账号、身份和权限沿用已有批次编号及范围，实际进度按对应任务版本核实。 [六批交付记录](account-identity-permissions-batches.md) · [注册登录](features/web-auth-register/)
- V3 三项评审和词条自动生成保留原需求，接续前核对当前后台实现及后端契约。智能词库 v2 的生成接口有独立契约。 [V3 评审记录](features/smart-lexicon-v3-pending-review/) · [V3 自动生成需求](features/auto-generate-word-content/requirements.md)
- 词形检测和列表审计保留待核对的验收场景。 [重复检测矩阵](features/smart-lexicon-inflection-duplicate-detection/) · [列表审计矩阵](features/smart-lexicon-inflection-list-audit/)

功能记录里的目录、命令和验收结论对应当时版本。新任务从上方的现行入口出发，已移除的一次性计划或调研可通过 Git 历史查询。

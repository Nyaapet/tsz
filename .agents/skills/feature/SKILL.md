---
name: feature
description: tsz 成型新功能或跨仓改动的项目专用约束与本地回退流程；不用于小修复、文案、样式或技能文档维护。
---

# tsz 新功能

遵循 [AGENTS.md](../../../AGENTS.md)。以下项目约束始终适用；Superpowers 可用时由其承担通用的需求澄清、计划与执行，复用已有结果，不重复这些阶段。不可用时按下述步骤完成任务。

1. 查现有代码、测试和依赖，明确目标、验收及缺口；需求明确且已授权就实施，只对会改变产品行为、范围或涉及不可逆风险的决定提问。按风险在现有记录中保留必要设计。
2. 跨仓先核对所选前后端 checkout、版本与消费者；接口以 tsz-rust 的 `docs/openapi.json`、实现和 `docs/frontend-integration.md` 及前端快照为依据。契约变化使用 [contract-sync](../contract-sync/SKILL.md)，配套发布读取 [清单](../contract-sync/references/paired-release.md)。
3. 保持 snake_case wire 与共享鉴权内核。涉及 Web 和 Admin 时，在 `tsz` 与 `tsz-admin` 分别核对消费者及共享包版本。跨仓功能验证真实用户链路，涉及持久化须重新请求或打开确认。环境不足时报告未验证项。 [测试](../test/SKILL.md) · [真实后端验收](../test/references/real-backend-acceptance.md)
4. 复用已有证据核对验收；按授权进入 [ship](../ship/SKILL.md) 或目标仓部署流程，不自动扩大交付范围。

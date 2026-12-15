# 通过 DeepSeek API 使用模型

## 范围

移除后台的 OpenCode 登录、连接、服务商密钥和模型目录入口。词库对话和新建命题默认使用 DeepSeek API 的 `deepseek-flash`。独立 ChatGPT 账号、已选的其他受支持模型、既有业务记录和历史调用账单保留。翻译评审可以显式启用 DeepSeek 或继续使用已有的通用 Chat Completions 配置。

四个仓库分别通过 PR 交付。本次范围不含合并、发包、部署、注销远程账号或清除服务器凭据。

## 版本与依赖

四个仓库均在 `codex/retire-opencode` 上开发。

| 仓库      | 基线       | 负责范围                       |
| --------- | ---------- | ------------------------------ |
| tsz-agent | `12224e5`  | 直连模型、探测和存量选择迁移   |
| tsz-rust  | `9c23ea9`  | 超管接口、翻译评审、OpenAPI    |
| tsz       | `8d3440ad` | 共享类型、客户端和发布契约     |
| tsz-admin | `8fa110c8` | 账号设置、出题模型和共享包补丁 |

## 行为和验收

- 超管通过 `GET/POST /api/v1/admin/ai-models/probes` 读取或启动探测，通过 `GET/PUT /api/v1/admin/ai-models/model` 读取或保存模型。保留已有权限检查和禁止缓存策略。普通管理员无权调用。
- 客户端使用 `api.aiModels`。可选来源为 `direct` 和 `chatgpt`。读取报告不发起收费探测，其他来源或意外凭据字段不能通过响应校验。
- Agent 保持 `/v1/model-probes` 和 `/v1/model-selection` 路径。旧模型的账单仍按原始模型名展示。已锁定停用来源的任务不得自动换供应商重新计费。
- 词库服务从服务端读取 `DEEPSEEK_API_KEY`。翻译评审使用 `LEARNING_TRANSLATION_REVIEW_PROVIDER=deepseek` 和服务端 `DEEPSEEK_API_KEY`。旧供应商密钥不得作为 DeepSeek 密钥使用。
- 在隔离数据库验证模型选择迁移与历史账单。用同一份 Rust OpenAPI 核对共享客户端和后台消费者。通过后台实际页面检查账号与模型入口。

## 本地验证

- 从 Rust `9c23ea9` 加工作区差异原生导出 OpenAPI，SHA-256 为 `930609bfd72f5d591abce551ac7c8cd17a91276aacbec2a72777ccc44be55f0e`。移除 11 个旧路径，新增 2 个路径。共享客户端的 223 项后台操作与新接口匹配，Web 消费契约不变。
- 后台仍锁定 `@nyaapet/tsz-frontend-core@0.3.11`。新的 `patches/frontend-core-0.3.11.patch` 合并原有连读两端横移补丁和模型客户端变更。按锁文件重新安装后，依赖的 `dist` 逐文件比对通过，后台共享、后台本地和词库读取三份契约均已核对。
- 在独占 PostgreSQL 上验证 `0012_example_review_v2` 至 `0013_model_sources`。旧来源选择恢复为 DeepSeek，清除失效的混合探测批次。迁移前后的账单行相同。通过本地后台代理回读原模型和用量，移除的账号与模型路径返回 404，提交旧来源返回 422，未登录访问新接口返回 401。模型选择接口的回归测试另核对了无效来源和 JSON 语法错误的 Problem Details。
- 既有直连和 ChatGPT 选择保留。已锁定退役来源的旧任务以 `model_unsupported` 结束。卸载新迁移不会还原已清除的选择或探测报告。
- 通过 Codex 内置浏览器，在 1440 和 390 像素宽度检查模型账号与出题模型页面。登录、刷新和重新打开后均显示 `deepseek-flash`。独立 ChatGPT 入口可见，查询模型不会发起计费探测。
- 后台 3,989 项、共享 API 客户端 923 项、Agent 753 项测试通过。Rust 完成模型与权限、历史账单、翻译评审和旧词条兼容测试。此次配置切换验收未向外部模型发送请求。

## 配套发布

旧后台请求旧路径，新后台请求新路径，不能单独切换其中一端。后续发布时先确认已停用来源的在途任务已结束或取消，检查服务端凭据和原有模型选择，再安排 Agent 迁移和服务升级。用实际发布的 Rust 提交更新后台 API 固定目标，协调切换 Rust 与后台。发布新版共享包后再替换后台的临时补丁。应用回退须同步恢复同版接口和客户端，历史账单保持不变。

# 词条编辑指南

本页汇总 `tsz-admin` 的 V3 词条创建和编辑规则。实际请求以选定后端版本的 OpenAPI 和实现为准。 [后台开发规范](https://github.com/Nyaapet/tsz-admin/blob/main/AGENTS.md) · [OpenAPI](https://github.com/Nyaapet/tsz-rust/blob/main/docs/openapi.json) · [V3 模型](https://github.com/Nyaapet/tsz-rust/blob/main/docs/word-data-model.md)

## 编辑与完成情况

- 词条 V3 创建和编辑沿用现有向导，旧 V1/V2 向导已退役。智能词库 v2 在后台有独立页面和契约。 [V3 向导](https://github.com/Nyaapet/tsz-admin/blob/main/apps/admin/src/features/dictionary/word-creation-v3/V3WordCreationWizard.tsx) · [智能词库 v2 入口](https://github.com/Nyaapet/tsz-admin/blob/main/apps/admin/src/pages/LexiconNext.tsx)
- 完成情况基于有效内容，不把空数组节点、空释义容器或一次生成请求成功当作已经完成；相关计算在 `posCompletion.ts`，步骤访问规则在 `stepAccess.ts`。
- 词频是选填项，不因缺少可信词频而阻断完成与发布，也不能为了通过校验编造数据。
- 管理员方言偏好是账号设置，不等同于词条本身的地区拼写事实；不要重新引入旧第 3 步的英美内容双份编辑流程。
- 表单状态、草稿内容与服务器修订号共同决定能否安全保存。切页、刷新、恢复草稿不能静默丢弃未保存内容，也不能将过期草稿覆盖新版本。
- 跨步骤保存先保存 forms，再用响应中的新修订号保存 meanings；后者失败时保留已保存的 forms 与本地 meanings，允许重试，不宣称两次请求具备数据库级原子性。

## 词形与词义

- 具体词形与词形组成员是不同概念；稳定节点 ID 不能因排序、切换展示或保存而随意重建。
- 通用组与专用组按当前 `scope` 和绑定关系处理；专用组允许多词义绑定，不沿用早期只绑定一个词义的设计。
- 细分词性不再限制为五个基础词性的子项。目录维护与词条引用校验交给当前 API，不能从旧种子清单恢复此限制。
- 关联候选展示顺序遵循目标词条配置，不按全局词形类型顺序重新排序。
- 同一源词义下，相同目标词条的派生词关系可合并为一行多选词义；wire 仍是一条目标词义对应一条 relation，并保留既有 relation ID。分组逻辑见 `relationGroups.ts`。

## 引用与发布

- `GET /api/v1/admin/lexicon/entries/related-search` 查询当前发布内容，传入 `include_drafts` 会收到 400，包括值为 `false` 的情况。既有草稿引用通过已保存的目标 ID 回显。 [关联候选契约测试](https://github.com/Nyaapet/tsz-rust/blob/main/tests/lexicon_handler.rs)
- `POST /api/v1/admin/lexicon/entries/component-targets/search` 默认查询发布内容。需要已保存草稿的选择流程可传 `include_drafts: true`，仅查草稿用 `draft_only: true`。 [组件候选 DTO](https://github.com/Nyaapet/tsz-rust/blob/main/src/lexicon/dto/operations.rs)
- 两类候选搜索都按服务端 `next_cursor` 加载后续页，直到没有下一页游标。首页的 `total` 仅反映当时的数量，后续加载以游标为准。
- 被引用节点的编辑或删除受后端引用保护约束；前端不能靠换 UUID 或仅隐藏控件绕过校验。
- 保存、校验、发布、历史版本回退、归档和永久删除是不同操作，各自遵守权限、修订号和能力响应，不能只改变页面状态模拟成功。
- 例句正文、译文和句内关联由共享例句能力维护；词条选择例句不等于复制或发布该例句。

## 语音与音频

- 后台语音编辑复用 `@tsz/voice-editor/editor`。字典音标、实际发音和 Azure IPA/UPS 分别遵守后端约定。V3 的旧 SAPI 来源选择流程已退役。 [IPA/UPS 指南](https://github.com/Nyaapet/tsz-rust/blob/main/docs/ipa-ups-integration.md)
- 临时 TTS 试听与持久化音频资产不同。上传必须完成“申请许可 → 直传 → 确认”，对象上传成功不等于业务已关联。
- 音色语速与勾选状态分别处理，试听、调速不应意外改变业务选择。请求失败或部分完成时保留人工输入。
- 上传与生命周期由后端维护。 [对象存储](https://github.com/Nyaapet/tsz-rust/blob/main/docs/object-storage-design.md) · [音频资产运维](https://github.com/Nyaapet/tsz-rust/blob/main/ops/audio-asset-lifecycle/README.md)

## 编辑器快捷键

- 焦点在编辑器正文或工具栏时，Mac 使用 `⌘`，Windows 使用 `Ctrl`：`Z` 撤销，`B` 加粗，`I` 斜体，`U` 下划线，`L` 一次性添加连读。
- 正文使用系统剪贴板：`C` 复制、`V` 粘贴、`X` 剪切纯文本；剪切与粘贴进入编辑器历史，沿用改字时的标注重映射和确认。正文只读时可复制。
- 格式、一次性连读和撤销按钮悬停时只显示当前系统的快捷键提示：Mac 显示 `⌘`，Windows 显示 `Ctrl`。复制、粘贴、剪切不显示快捷键提示。
- 格式与连读作用于已选文字，沿用当前字段可用的工具和编辑权限；没有选区时不新增标注。一次性连读连接选区首尾字符，保留原有停顿冲突确认和跨行限制。
- 撤销与「上一步」共用历史，包含正文、格式、连读与关联；辅助输入框和弹出的确认窗口不接管这些快捷键。

## 验证

相关组件和模型已有就近测试，新增改动先运行对应回归，再按项目规范进行真实浏览器验收。测试要覆盖保存重开、并发修订、引用保护和失败后输入保留；旧报告、mock 通过或历史截图都不能替代本次验收。

# 单选题原位反馈技术优化方案

> 2026-12-16 · V1 已完成本地实施和联调。`tsz` 与 `tsz-rust` 共用此记录，配套 PR 记录候选提交与 CI 状态。

**目标**　点一次选项就提交。判题后，学习者在原位置看到自己选了什么、正确答案在哪里，按需展开解析，主动进入下一题。

**架构**　`LearningPractice` 继续管理轮次、提交、回执与续做。单选独立渲染题面和反馈。先用现有接口完成整个答题流程，再按需读取逐项释义和例句，解析的快慢不影响判题和前进。

**技术栈**　Next App Router、React、TanStack Query、Tailwind、`@nyaapet/ui/components`、Rust、OpenAPI。沿用 Node `24.19.0`、pnpm `10.33.0`。

**设计依据**　[本文的 V1 验收约定](#v1-验收约定)记录已确认原型的关键状态。沿用[练题专注态](../../superpowers/specs/2026-12-07-practice-ui-hierarchy-design.md)和 [Web 规范](../../../apps/web/style.md)，仅调整单选题面、选项和答后操作区。

## 实施前的范围与现状

核对基线为 `tsz` 的 `origin/main` `a04d73ec` 和 `tsz-rust` 的 `origin/main` `c3335f36`。读取 Rust 提交中的 `docs/openapi.json`，未使用本地未提交的导出文件。整份 spec 与 Web 运行时快照的来源哈希不同，按生成规则对齐引用路径、整数格式后，涉及能力、轮次、题目、选项、反馈和回执的 10 个 schema 一致。此处仅证明静态契约，未验证部署版本。

| 现有能力                                                                                      | 处理方式                                                                                                     |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 练习入口 `/student/practice/[run_id]`、顶部退出、题号、口音、已答进度、分页、奖励、总结与历史 | 复用。题号沿用 `position + 1`，进度条按 `answered_count / target_count`，重练可能改变总题数。                |
| `meaning_choice` 看英文选中文、`options` 看中文选英文                                         | 按当前题目字段识别，包括混合轮次中的单选。中选英沿用中文题干、词性和答后发音。                               |
| `ChoiceAnswerField` 同时处理单选和多选，任一中文选项超过 18 字即改为一列                      | 单选移出，列数按容器宽度决定。原组件保留多选的勾选、列数和显式提交。拼写回退、手写、跟读、翻译均保持原路径。 |
| 选择先写草稿，再通过表单提交。答后用 `AnswerDetails` 替换选项                                 | 单选激活直接提交选项 ID，同一组按钮原位更新。仅即时反馈移除结果面板，历史记录继续使用 `AnswerDetails`。      |
| `feedback` 已有提交值、正确项和可选纯文本解析                                                 | 当前接口足以判题。逐项中英对照和目标例句需要补充结构化数据。                                                 |

**原型与正式业务的边界**　默认从服务端当前未答题开始。原型预置错答、五道样题、重答本题、设备预览、主题切换、模拟暂停和本地计分仅用于演示。正式页面继续用全站主题、正式音频、退出回任务及服务端重练规则。保留复习和错题重练标记，不新增覆盖已交答案的入口，不改出题、判分、奖励或记忆规则。

## V1 验收约定

- 顶栏下只有一张题卡。词面左对齐，旁边是发音按钮，下方用同一行显示作答提示或反馈。去掉重复的单选标签、底部异色分区、分隔线和内嵌结果卡。英选中沿用 `LearningAnswerAudio` 的题面发音，无正式资源时不显示空按钮。中选英答前不请求答案音频。
- 原型卡宽上限 744px。容器宽度至少 534px 时两列，窄于 534px 时单列。桌面内边距 36px、选项最小高度 70px，手机内边距 16px、最小高度 56px。字号随宽度调整，长词和释义完整换行。使用既有主题语义色、Andika、等宽数字和线性图标。
- 选项顺序及 `option_id` 在同一题内保持不变。编号和对错图标共用等宽位置，边框始终占 2px。反馈行和底部操作各预留位置，切换对错不改变选项坐标。只有用户主动展开解析才增加解析高度。多语言长文案允许换行，不截断。

| 状态           | 原位置显示                                                               | 可做的操作                                                                 |
| -------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 待答           | 题型提示、编号选项，桌面提示数字键                                       | 点击、触摸或按 `1`–`4` 直接提交。仅 `practice_mode` 存在时显示「不确定」。 |
| 提交中         | 选中项用品牌蓝提示，显示「提交中…」，不预判对错                          | 锁定选项、数字键、不确定和翻页。                                           |
| 答对           | 「答对了！」，命中项绿色实线和 ✓，其余弱化                               | 查看解析、下一题。                                                         |
| 答错           | 「没关系，再记一次。」，误选项红色实线和 ×，正确项绿色虚线和 ✓，其余弱化 | 两个关键选项同时可读，不自动跳题。                                         |
| 选择不确定     | 「先看看正确答案吧」，只标正确项绿色虚线和 ✓                             | 保留服务端记分和重练安排。                                                 |
| 提交结果未确认 | 保留原选项和点选状态，说明原因                                           | 先回读，未确认时只允许「重试原答案」。这与主动选择「不确定」是两种状态。   |
| 已确认失败     | 显示服务端错误与恢复操作，不显示对错                                     | 仅当原题仍可答时解锁。失效、权限变化走既有恢复路径。                       |

答后复用 `continueButton` 聚焦「下一题」，最后一题显示「查看本轮总结」，本页无下一题而轮次仍在进行时保留「继续练习」和分页。回车只激活当前焦点按钮，不绑定全局前进。解析默认收起，展开时每项下补另一种语言，底部最多一组目标例句和译文。换题、切页和重练重置展开状态。

## 技术取舍

| 方案                                          | 收益与代价                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 仅 Web，折叠原有 `feedback.explanation`       | 可独立完成点选、原位判题和下一题。老服务可这样使用，无法保证逐项对照和例句。                                 |
| 在 `feedback` 加入所有解析                    | 无额外点击请求，但每次提交和每页已答题都携带解析。现有严格解码会拒绝未知字段，还需处理旧客户端兼容。         |
| **推荐先交付 Web 基础交互，再按题懒加载解析** | V1 的逐项对照和例句完整落地。仅首次展开增加一次只读请求，既有答题请求和回执保持原样。需要 Rust 与 Web 配套。 |

Rust 的 `src/question_bank/algorithm.rs` 与 `src/question_bank/list_choices.rs` 先拼出解析文本，`src/question_bank/learning.rs::shuffle_answer` 随后打乱展示顺序并重新分配 ID。`src/learning_tasks/repository.rs::question_view` 仍从原内容读取 `explanation`。因此解析第 1 行可能对应界面第 3 项。前端不得按换行、冒号、文字相等或数组位置推断映射。

## 优先复查的五个问题

1. 点选、数字键、连点和长按回车只产生一次作答，不能误跳下一题。
2. 回执、列表刷新和重试的先后顺序变化时，反馈属于同一道题，已经保存的答案不能重复入账。
3. 混合轮次和同词重练可能换题型、顺序和 ID，旧选中态、解析和请求不能串题。
4. 答前、无权读取、来源失效、旧服务和缺例句时，不提前显示答案，不错配解析，不挡住正常答题。
5. 长词、长释义、多语言和窄屏下，选项与主操作可读可达，键盘和读屏能识别答题结果。

## 实施与验证

### 1. 单选点选提交与原位反馈 · Web 可独立验收

修改 [LearningTasks.tsx](../../../apps/web/src/features/task/components/LearningTasks.tsx)、[ChoiceAnswerField.tsx](../../../apps/web/src/features/task/components/ChoiceAnswerField.tsx)、[task.ts](../../../apps/web/src/i18n/messages/task.ts)，新增 `apps/web/src/features/task/components/SingleChoiceQuestion.tsx`。行为回归放在 [LearningTasks.test.tsx](../../../apps/web/src/features/task/components/LearningTasks.test.tsx)。

- [x] 先调整现有「点击后等待提交」及混合题型的单选断言。用延迟回执验证点击第 2 项立即提交其 ID，交替点击和按键仍只有一次请求。先运行 `pnpm --filter @tsz/web test src/features/task/components/LearningTasks.test.tsx`，确认旧实现未立即请求。

```tsx
fireEvent.click(await screen.findByRole("button", { name: /边缘/ }));
fireEvent.keyDown(window, { key: "1" });
expect(mocks.answer).toHaveBeenCalledTimes(1);
expect(mocks.answer.mock.calls[0]![1]).toMatchObject({
  question_id: "q1",
  answer: "o-edge"
});
expect(screen.queryByRole("button", { name: "提交答案" })).toBeNull();
```

- [x] 在 `LearningPractice` 增加 `submitChoice(optionId: string): void`。点击和数字键共用此入口，显式传入本次 `optionId` 给现有 `submit`，同时用于可提交判断、当题 ID 校验与请求构造。避免 `setDraft` 后立即读旧值。多选继续 `toggleChoice` 和 `selected_option_ids`，拼写继续草稿提交。保留 `submitting.current`、`pending`、`op.current()`、页面重载保护和原幂等键。
- [x] 在现有 `PracticeStage` 内按当题类型分支。单选用原生 `type="button"` 表达直接作答，按 `option_id` 渲染并禁用已答项。方向键仅移动焦点，Tab、回车、空格遵循按钮语义。过滤重复按键、组合输入、修饰键和其他输入区。保留题号、可见焦点和 `role="status"` 播报，简体、繁体、英文文案统一进 `webTask`。复用顶栏、继续按钮、错误及重试处理，不改共享 `PracticeStage` 默认样式。
- [x] 用 `pending.answer` 仅显示提交中状态。用 `revealed.feedback.is_correct` 判定结果，`submitted_answer` 与 `correct_option_id` 对齐当前选项。提交值为原协议字面量 `不确定` 时无错误项。若正确 ID 缺失或不属于本题，改用 `accepted_answers` 展示文字答案，不猜测或暴露内部 ID。旧服务有解析时先提供折叠原文。
- [x] 补测答对、答错、不确定、缺 ID、超时重放同一个 `idempotency_key`、服务端已入账、最后一题和题型切换。回执须属于当前题且来源可见，允许回执先展示，刷新进度后由用户前进。保留已有多选、拼写回退、翻译后接单选、跟读、续做及分页用例。重跑本节命令，预期全部通过。

### 2. 逐项解析与目标例句 · Rust 和契约

已新增 `GET /api/v1/me/learning-runs/{id}/questions/{question_id}/choice-explanation`，沿用题目列表请求的 `X-TSZ-Learning-Capabilities` 能力头。在已有 `GET /api/v1/me/learning-capabilities` 的 `practice_features: string[]` 中声明 `choice_explanation_v1`。不扩展原有题目和答题回执，不新增写入或数据库迁移。

```ts
interface LearningChoiceExplanation {
  question_id: string;
  options: { option_id: string; spelling: string; definition: string }[];
  example?: {
    text: string;
    translation: string;
    highlight_start: number;
    highlight_end: number;
  };
}
```

- [x] 在 `tsz-rust/tests/question_bank_handler.rs` 增补按题解析测试，复用 `meaning_choice_hides_answers_until_grading_and_restores_options` 的样本。断言未答请求被拒绝，答后 200，按展示 ID 查回的「苹果」对应 `apple`，重练新 ID 和旧题各自正确。运行 `cargo test --locked --test question_bank_handler choice_explanation`，先确认已答请求缺少路由。
- [x] 新增 `src/learning_tasks/choice_explanation.rs`，在 `src/learning_tasks/{mod,handler}.rs`、`src/openapi.rs` 注册，在 `src/question_bank/handler.rs` 公布能力。沿用按题音频读取的本人轮次、题目归属、已答事实和来源可见性检查。未作答返回 403，非本人、题目不属于轮次、非单选或来源不可用返回 404。响应设 `private, no-store`，不返回来源或内部候选身份。
- [x] 遍历 `choice.options` 取得本题公开 ID，复用 `question_view` 对冻结候选的查找规则，要求唯一匹配，绝不用原始 A–D 或重练前的 ID。例句只读题目固定发布版本，参照 `src/learning_tasks/translation/source.rs` 的目标词义、词形、英美偏好、难度和中文译文筛选，按发布顺序取首条能明确定位目标的双语例句。无合格例句省略 `example`，不查最新同名词，不生成例句。高亮区间按 Unicode 码点左闭右开。
- [x] 补测重排、重复读取、同形异义、无例句、跨用户、来源撤回及非单选。重跑本节测试，确认旧题目和原作答响应形状不变。按后端规范导出 `docs/openapi.json`，更新 `docs/frontend-integration.md` 并引用本记录。

### 3. 按需展开解析 · Web 接入

- [x] 在 [choice-learning.contract.test.ts](../../../packages/api-client/src/choice-learning.contract.test.ts) 和 `LearningTasks.test.tsx` 先覆盖旧服务无能力、未展开零请求、展开读取一次、返回顺序不同、例句缺省、错误重试和换题后旧响应迟到。先确认新解析无法展示。
- [x] 在 [类型镜像](../../../packages/types/src/learning-tasks.ts) 增加上节类型，在 [请求模块](../../../packages/api-client/src/learning-tasks.ts) 增加 `choiceExplanation(id: string, questionId: string, o?: Options): Promise<LearningChoiceExplanation>`。沿用 `learningOptions` 和 `decode`。在 `packages/api-client` 的 `scripts/sync-openapi.mjs`、`src/runtime-schema.ts`、`src/runtime-schema.test.ts` 注册根类型，更新 `scripts/consumer-operations.json`。按[契约流程](../../../.agents/skills/contract-sync/SKILL.md)从选定 Rust spec 生成运行时和 Web 消费契约，逐项审查差异，不手改生成物。
- [x] 解析状态按题 ID 隔离。仅本题可见、已答、已展开且有能力时发起查询，键包含用户、轮次和题目 ID，传递 `AbortSignal`。仅接受同题且选项 ID 唯一、完整匹配的结果。英选中补英文，中选英补中文，例句按 `Array.from(text)` 切片高亮。收起不改判题，当前题成功结果复用，离题不沿用。
- [x] 旧服务或能力不可用时仅折叠展示已有的非空 `feedback.explanation`，无内容不显示空入口。新版解析暂时失败时局部提示重试，始终可前进。权限或来源失效时移除解析并回读题目，不能用缓存绕过可见性。运行 `pnpm --filter @tsz/api-client test` 及第 1 节的 Web 定向测试，预期全部通过。

### 4. 联调、验收与回退

- [x] 先验证旧 Web 配新服务、新 Web 配旧服务，再验证新新组合。建议先上支持新读取接口的服务，再上 Web。回退 Web 不影响已交答案。回退服务后重新探测能力，使用原文解析。提交、PR 和部署另按授权执行。
- [x] 运行 `pnpm typecheck`、`pnpm lint`、`pnpm test`、`pnpm build`，再用 `pnpm --filter @tsz/web start` 验收。浏览器覆盖 320px、390px、768px、1440px 宽度，补查容器 533px 和 534px 两侧，深浅色和三种界面语言。以 `hand` 的两条长干扰项、`photosynthesis` 和长正确项验证换行。记录选择前后边界、触摸命中、焦点和对比度，反馈不挤动选项，页面无横向溢出。
- [x] 使用隔离数据、关闭目标链路 mock，走通词表直练和任务入口、英选中和中选英、混合题型、弱网重试、解析、错题重练与末题总结。重新请求题目和轮次核对一次作答、已答数、正确数、动态总数和重练新 ID。确认解析只在展开时请求，无重复作答或多余解析请求。按[真实联调约定](../../../.agents/skills/test/references/real-backend-acceptance.md)清理本批数据。

## 本地实施记录

Web #1177 的 `deploy/api-target.json` 固定到 `tsz-rust` #603 的合并提交 `aa6b8e68377439910d055767c255c31ffbe40ddb`。旧目标 `e23f8021` 缺少 `choice-explanation`；新目标的 `pnpm ci:api-preflight` 通过，契约哈希与下方快照一致。预检不代表该版本已部署，发布时仍需先核实实际 API 兼容性。

- Web 分支 `LonelyFellas/单选题ui优化`，Rust 分支 `codex/single-choice-ui`。交付前分别快进至 `80f8885c` 和 `a3455e59`。Rust 导出的 OpenAPI SHA-256 为 `f696d2ed9d9822bf0940b869c115098f2bb37341a5f1a3128ad26723f83a5ed0`，相对后端基线仅增加解析 GET 和三个响应模型。同步全量路径快照时同时收录 Rust 主线已有的教学审核回执及请求头；未修改后台功能或 Admin 发布契约。
- 前端初测单选点击实际提交 0 次，后端初测已答读取为 404。实施后 `pnpm test` 通过 184 个文件、2,811 项，API 客户端 950 项通过；全仓类型检查、lint、生产构建通过，lint 保留原有 4 条导航警告。Rust 1.98.0 全功能测试 2,346 项通过、0 失败、6 项按原设置忽略。首次使用系统 1.95.0 运行 Clippy 报 11 处既有 `nonminimal_bool`；切回后端锁定的 1.98.0 后，格式与全目标 Clippy 通过，复导出的 OpenAPI 逐字节一致。
- 真实验收使用 `next start` 和独立构建的 Rust 服务、专属 PostgreSQL 与 Redis。宿主未提供 Codex 内置浏览器，改用 Playwright Chromium。无页面接口模拟。任务入口答错、选不确定各一次，随后完成含两道重练的 6 题，重新加载为 4 对、2 错；词表直接练习断网后恢复连接、重试原答案，只记录一次。混合轮次的单选和拼写各成功提交一次。中选英答后才请求音频，英选中解析四项与例句匹配，展开前不请求，收起重开没有重复请求。
- 兼容性：原 Web 严格解码器接受新服务的实际能力、题目和作答回执；新 Web 连无增强能力的服务能查看原文解析，未请求新端点。没有部署或执行线上回退。新服务使用单独的构建目录和干净数据库，避免与其他工作区的共享产物和不同迁移集合混用。
- 320、390、768、1440px 及容器 533/534px 两侧实测无横向溢出，深浅色选项文字对比度最低 5.06:1，对错图标最低 5.29:1。简体、繁体和英文界面均验收。修复中选英答后音频行和英文窄屏按钮换行引起的 26px 位移；复测同题四个选项的坐标、尺寸保持一致。长词和长释义另以替换页面显示文本方式检查排版，未将它们作为真实词库验收样本。
- 独立复查后补充回归：数字键在当前题提交的同一次渲染中读取选项，避免切换到多选时写入旧 ID；答错时状态区播报误选项与正解；解析 403/404 同时回读轮次和题目，确认前暂停作答。隔离库实际撤回已答题来源后，解析 404、轮次及题目重新读取 200，页面显示轮次失效而非下一题。例句同形词 `bat` 的目标片段如果明确指向另一个词条，不能再依靠拼写唯一推断词义。
- 独立复核后已停止本批 Web、Rust、PostgreSQL 和 Redis，移除本地临时夹具、验收账号、数据目录、临时服务产物及原始截图。未使用共享环境，无线上数据变更。
- 推送前复查补充：回读错误页不接受数字键，提交未确认时锁定下一题控件，解析失权复核期间暂停前进，拦截切题后同位置的连续点击。英文重练答后发音占位已用实际组件 DOM、生产 CSS 在 320、390、488、768px 验证。例句优先采用该词义明确关联的单个连续片段，兼容屈折词形与旧发布快照。

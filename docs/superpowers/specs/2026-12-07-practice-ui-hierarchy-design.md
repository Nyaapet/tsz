# 刷题界面 Quizlet 风格层次升级与专注态瘦身设计

- **日期**：2026-12-07
- **仓库**：`tsz`（`apps/web`）
- **状态**：已确认，准备进入实施计划

## 1. 背景与目标

当前学生端刷题界面（`/student/practice/[run_id]` 及词表独立跟读 `/student/follow-along/[run_id]`）存在三个明确体验问题：

1. **视觉层次偏平、长词断行破坏阅读**：跟读题面被锁在 `max-w-md` 窄容器内且硬编码 `sm:text-7xl` + `break-words`，`photosynthesis` 等长词会被折成 `photosynthe / sis` 两行；题头、题面与作答区明度反差偏弱，缺乏焦点层次。
2. **答题中下方信息干扰专注**：在 `LearningPractice` 答题进行态（`focused = true`）下方仍渲染已答统计、截止时间、「每日学习奖励」卡片和「本次记录 / 本轮记录」卡片，让单屏刷题拖成长页面。
3. **跟读录音交互缺少音频反馈感、文案偏冗长**：圆形麦克风按钮样式单调，录音时缺少随人声高低起伏的分贝反馈；「录音将发送给语音评测服务」常驻提示偏冗余。

目标：参考 Quizlet 的单屏专注刷题体验，建立清晰的四层视觉层次（网格画布 → 悬浮主卡 → 释义/信息柔槽 → 浅灰作答底舱），统一升级全题型刷题舞台，引入实时分贝声波录音按钮，并在答题进行中移除下方干扰区块。

## 2. 方案对比与决策

评估了三种排版方向，并通过浏览器原型对比确认了最终方案：

| 方案                              | 特点                                                                                                                                            | 取舍                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **A. Quizlet 居中沉浸卡（已选）** | 极简顶栏 + 通栏细进度条；悬浮白卡内分元信息栏、大字号居中词面与音标播放胶囊、柔底释义卡槽；底部接浅灰作答舱；次要操作（跳过本题）移至卡外右下角 | 层次最鲜明、单屏焦点最强，延展到选择/拼写/翻译题最自然                       |
| B. Quizlet 双卡分离结构           | 顶部短分段进度条，物理拆分为上层闪卡 + 下层悬浮作答条                                                                                           | 轻快但选择题/手写板/翻译输入框等较高内容难以装进独立底条，全题型一致性不如 A |
| C. Cling 双层玻璃进阶             | 保留现有毛玻璃外框和左对齐阅读流，仅在内卡加渐变头和虚线带                                                                                      | 改动最保守，但无法根本拉开“专注刷题舞台”的沉浸层次感                         |

声波按钮形态二选一，最终选定 **形态 1（圆球声波 + 两侧实时分贝条）**：待机时 5 根高低错落的白色声波柱取代普通麦克风图标，录音时接入 Web Audio `AnalyserNode` 实时采麦克风音量驱动球内 5 柱 + 两侧 8 柱同步起伏。

## 3. 详细设计

### 3.1 统一刷题舞台（`PracticeStage.tsx`）

升级 [PracticeStage.tsx](../../../apps/web/src/features/practice/components/PracticeStage.tsx) 作为全部刷题题型（跟读、单选、多选、拼写/手写、翻译）的共享专注舞台：

- **容器与四层明度层次**：
  - L0 画布：沿用全站 `grid-backdrop` 背景。
  - L1 顶栏：极简三栏头（左侧题型/退出入口、居中 `当前题 / 总题数` 粗体数字、右侧返回/结束/口音标签），下方紧贴一条通栏 `h-1.5` 圆角进度条（`LearningProgressBar`）。
  - L2 主卡（题面区 `PracticeStagePrompt`）：从半透明毛玻璃改强为高对比悬浮实感卡片（`bg-surface`、`border-border/80`、清晰柔和的抬升阴影 `shadow-[0_18px_40px_-18px_rgb(15_23_42/0.14),0_2px_6px_rgb(15_23_42/0.04)]`、`dark:` 下保持语义边框与深阴影），内部清晰划分为元信息条、主焦点题面与次级信息槽。
  - L3 作答底舱（`PracticeStageAction`）：使用明显区分的浅底（`bg-muted/75`、`border-t border-border/80`）形成“上读下操”的清晰界限。
  - L4 卡外操作带（新增可选 `footer` 插槽）：承载“跳过本题”等低优先级次要操作，置于主卡外下方右对齐，避免与主作答动作抢夺注意力。
- 仍严格使用 `apps/web/style.md` 与 `globals.css` 语义 token（`bg-surface`、`bg-muted`、`text-foreground`、`primary`、`danger`、`success`），不硬编码非语义色，确保浅色/深色主题自然切换。

### 3.2 跟读题面与声波分贝按钮（`FollowAlongQuestion.tsx` + 实时电平采集）

1. **题面排版修复与层次重构**：
   - 取消 `max-w-md` 窄容器限制，让题面在主卡宽度内自然舒展居中。
   - **元信息顶栏**：左上展示「词性」主色轻胶囊 +「请朗读」中性胶囊；右上展示口音胶囊（「美音 / 英音」）。
   - **词面主焦点**：采用响应式流式字号 `text-[clamp(1.85rem,5.2vw,3.5rem)]`（移动端 ~30px，桌面端 ~56px），配合 `font-(family-name:--tsz-font-words) font-bold tracking-tight leading-tight text-foreground` 与 `break-normal [overflow-wrap:anywhere]`——像 `photosynthesis` 这类 14+ 字母长词在桌面、平板和 375px 手机均可单行完整显示，仅在极端超长词时才保底折行，不再出现无意义的断词。
   - **音标播放胶囊**：将示范发音按钮（`AudioButton`）与 IPA 音标收进同一枚居中浅底描边胶囊（`rounded-full border border-border/80 bg-muted/60`），点播放有清晰的点击热区和反馈。
   - **释义柔底卡槽**：多条释义装进居中 `rounded-2xl border border-border/60 bg-muted/50 px-4 py-3` 柔底卡槽内，左对齐展示 CEFR 徽章与中文释义，与上方大词面拉开明显主次；超过 3 条时保留「展开更多释义 / 收起」交互。
2. **声波分贝录音控件（形态 1）**：
   - 抽出独立的展示组件 `VoiceWaveButton`（同置于 `features/practice/components/`），保持单职责与可测性。
   - **待机态（`ready` / `result` / 错误可重录）**：中心 64px（小屏 58px）品牌蓝渐变质感圆球，内部渲染 5 根高低错落的白色圆角声波柱（替代旧麦克风图标）；球两侧各 4 根半透明浅蓝侧翼声波柱。
   - **录音中（`recording`）**：圆球切换为语义危险红，外圈 SVG 6 秒进度环随时间平滑推进；接入实时麦克风分贝电平（0~1 归一化数组），驱动球内 5 根白柱与两侧 8 根红柱同步随声音大小实时跳动。
   - **请求麦克风 / 处理中 / 评测中 / 取消中**：外圈柔和脉冲 + 清晰取消图标 `X`，保持原有取消语义和 `aria-label` / `aria-labelledby`。
   - **实时分贝采集实现（`follow-along-recording.ts` & `useFollowAlongAttempt.ts`）**：
     - 在 `recordFollowAlong` 拿到 `MediaStream` 后新增可选回调 `onLevel?: (level: number) => void`（向后兼容现有调用方和测试 mock）。
     - 内部创建轻量 `AudioContext` + `AnalyserNode`（`fftSize = 256`），通过 `requestAnimationFrame` 读取时域 RMS 振幅并做平滑滤波（attack 快、release 柔），输出 0~1 的分贝能量值；若运行环境缺少 `createMediaStreamSource` / `createAnalyser` 或用户开启 `prefers-reduced-motion`，静默降级为无波形采样的基础态，绝不阻断正常录音流程。
     - 录音停止或 abort 时立即取消 `requestAnimationFrame` 并关闭分析用 `AudioContext`，杜绝资源泄漏。
     - UI 侧用分贝能量值叠加每根柱子的频带权重与微相位差，形成自然对称的高低分贝律动。
   - **文案精简**：
     - `ready` 态不再展示「录音将发送给语音评测服务」（仅保留主操作标签「开始录音」）；不添加「空格试听 · 回车继续」。
     - 录音中显示「停止录音」+ 胶囊计时器「`N / 6 秒`」；评测结果（已确认 / 这次跟读未确认 / 听我的录音 / 评测中 / 权限错误 / 失败重试）全部保留完整反馈和可访问状态。
   - **次要操作分离**：「跳过本题 →」放在主卡外右下角 `footer` 插槽中；当评测返回有效结果（`resultId` 非空）时切换为品牌蓝主按钮「下一题 →」，保持清晰推进路径。

### 3.3 全题型舞台一致性（选择 / 拼写 / 手写 / 翻译）

统一 `LearningTasks.tsx`、`ChoiceAnswerField.tsx`、`TranslationQuestion.tsx` 对齐方案 A 的层次语言：

- **统一顶栏**：`LearningPractice` 的 `practiceHeader` 沿用极简三栏头 + 通栏细进度条；`FollowAlongQuestion` 在任务内与词表独立入口使用同款三栏头 + 通栏进度条（左侧标题+点标，居中 `当前 / 总数`，右侧「返回任务」或「结束练习」）。
- **选择题（`ChoiceAnswerField.tsx`）**：升级为 Quizlet 风格立体选项卡——白底表面、底部轻实体厚度感阴影 `shadow-[0_2px_0_rgb(var(--ch-border))]`，圆角方块数字键角标 `1`–`4`（选中时变为品牌蓝实底白字），选项卡悬停与选中边界更分明。
- **拼写 / 手写 / 翻译题面**：题面顶部增加轻胶囊元信息（题型指示 + 词性/重试标记），正文与答案区之间通过 `PracticeStagePrompt` 白底与 `PracticeStageAction` 浅灰底舱清晰分层；长英文词同样采用流式防折词策略。

### 3.4 移除答题进行态下的图二多余区域（`LearningTasks.tsx`）

在 `LearningPractice` 中，`focused = !!current` 表示当前正处于答题进行态（包含提交后查看当题即时反馈 `revealed`）：

- **答题进行态（`focused = true`）不渲染**：
  1. 轮次周期提示卡片（`current_cycle`）
  2. 已答统计文字行（`已答 X / Y · 正确 Z`）
  3. 截止时间文字行（`截止：...（北京时间）`）
  4. 「每日学习奖励」卡片（`LearningRewardSummary`）
  5. 「本次记录 / 本轮记录」卡片
- **非答题态（`focused = false`，即本轮已完成 / 失效 / 过期 / 历史查看 / 当前页无题）完整保留**：
  - 保留 `PageHeader`（含截止时间）、`SummaryRatioCard`、轮次周期说明、`LearningRewardSummary` 和「本次记录 / 本轮记录」及筛选/分页功能。
- **>50 题多页批次在答题中的翻页保护**：
  - 仅当 `focused && qs.data.pagination.total_pages > 1` 时，在舞台最下方渲染一个极简的 `Pager`（一页以内不渲染任何额外节点，单页 ≤50 题完全干净），保证超长批次仍能手工翻页且请求未确认期间禁用翻页（满足既有契约与测试）。
- **垂直居中与单屏收敛**：
  - 答题进行态（`focused = true`）外框使用适度紧凑的顶部留白与垂直居中容器，使桌面、平板、手机端都能一屏完整聚焦在题目和作答交互上，无多余滚动噪音。

## 4. 不做什么（Non-goals）

- 不改动任何后端接口、契约 schema、评分逻辑或持久化流程。
- 不改动结算页（`completed`）和任务详情页（`/student/tasks/[id]`）的奖励卡片与作答历史功能。
- 不新增全局快捷键（用户明确要求去掉「空格试听 · 回车继续」文案，避免引入未约定的快捷键）。
- 不为实时分贝波形构建视觉像素或波形几何专项单测（遵循仓库 `AGENTS.md` 音频测试取舍；重点测试权限、录制中断清理、降级兜底、状态流转与多页翻页保护）。

## 5. 测试与多尺寸设备审查标准

1. **自动化验证**：
   - 更新受影响的组件单测（`LearningTasks.test.tsx`、`WordFollowAlong.test.tsx`、`follow-along-recording.test.ts`），补充：
     - 答题进行态不渲染「每日学习奖励」「本次记录」「截止时间」；完成/历史态完整渲染；
     - 跟读就绪态不渲染「录音将发送给语音评测服务」；
     - 实时分贝分析器缺失时静默降级、录音终止时释放 `AudioContext` 和 `requestAnimationFrame`。
   - 运行定向单测、全量 `pnpm test`、`pnpm typecheck`、`pnpm lint`。
2. **真实构建与多尺寸设备交互审查**：
   - 按 `apps/web/style.md` 约定执行 `pnpm build` + `pnpm --filter @tsz/web start`（通过 Preview 工具拉起，避免 `next dev` 内存峰值）。
   - 在真实浏览器中覆盖 **3 种视口尺寸** × **浅色 / 深色主题**：
     - **手机端**：`375 × 812`（iPhone 窄屏，重点查长词 `photosynthesis` 单行不折词、单手一屏容纳、底部跳过按钮触控热区、无横向溢出）
     - **平板端**：`768 × 1024`（iPad 竖屏，检查卡片居中比例与选项 2×2 排版）
     - **桌面端**：`1440 × 900`（标准宽屏，检查四层视觉反差、居中舞台高度、声波录音态动画与交互反馈）
   - 使用 `preview_inspect` 量测真实字号、对比度、热区尺寸，并截图确认后交付。

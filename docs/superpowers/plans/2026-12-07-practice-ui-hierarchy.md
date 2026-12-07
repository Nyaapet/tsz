# 刷题界面 Quizlet 风格层次升级与专注态瘦身实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按方案 A（Quizlet 居中沉浸卡）升级学生端全题型刷题舞台的视觉层次，打造支持实时分贝跳动的圆球声波录音按钮，去掉多余文案与答题中下方的图二区域，并完成多尺寸设备与明暗主题真实浏览器验收。

**Architecture:** 先将实时音频分贝采集抽成 `follow-along-recording.ts` 的可选回调并通过 `useFollowAlongAttempt` 暴露 `level: number`（0–1），再用独立的 `VoiceWaveButton` 组件渲染圆球 5 柱 + 两侧 8 柱分贝声波与 6 秒进度环；随后升级 `PracticeStage` 统一四层悬浮舞台与卡外 `footer` 插槽，最后将跟读、选择、拼写/手写、翻译及 `LearningPractice` 专注态逐一接入并收敛答题态下方的图二区块。

**Tech Stack:** Next.js App Router (`apps/web`), React 19, TypeScript, Tailwind CSS v4 (语义 token), Lucide icons, Web Audio API (`AnalyserNode`), Vitest + React Testing Library.

**Spec:** [2026-12-07-practice-ui-hierarchy-design.md](../specs/2026-12-07-practice-ui-hierarchy-design.md)

## Global Constraints

- 所有样式必须沿用 `apps/web/style.md` 与 `apps/web/src/app/globals.css` 语义 token（`bg-surface`、`bg-muted`、`text-foreground`、`text-foreground-muted`、`primary`、`primary-foreground`、`danger`、`success`、`border-border`），禁止新增 `blue-*`、`gray-*`、`bg-white`、`text-white` 或硬编码十六进制色。
- 英文词面和音标分别保持 `--tsz-font-words` 与 `.tsz-phonetics` 字体规范，不引入新字体。
- 去掉「录音将发送给语音评测服务」提示，不添加「空格试听 · 回车继续」文案或未约定的全局快捷键。
- 不改动任何后端接口、契约 schema 或持久化逻辑；结算页（`completed`）、失效/过期页及任务详情页保留完整奖励与作答历史。
- 尊重 `prefers-reduced-motion`；Web Audio 分析器失败或不可用时静默降级，绝不阻断录音与评测。
- 交付前运行定向及全量 `pnpm test`、`pnpm typecheck`、`pnpm lint`，并执行 `pnpm build` + `next start` 在手机（`375×812`）、平板（`768×1024`）、桌面（`1440×900`）与浅/深色模式下进行真实浏览器交互审查。

## Review Focus

- **分析器环境缺失或抛出异常**：旧浏览器或测试环境（jsdom）中 `AudioContext.prototype.createMediaStreamSource` / `createAnalyser` 缺失或抛错时，`recordFollowAlong` 仍能正常启动 `MediaRecorder` 并产出 WAV，不触发 `recording_failed`（由 Task 1 单元测试锁定）。
- **录音中止或正常结束时的音频资源泄漏**：`abort` 或 `stop` 后必须立即 `cancelAnimationFrame` 并关闭分析用 `AudioContext`、重置 `level` 为 `0`，不能在组件卸载或连续重录后持续占用麦克风/动画帧（由 Task 1 单元测试锁定）。
- **极长英文词与窄屏（375px）横向溢出**：`photosynthesis` 等 14+ 字母长词及长 IPA 音标在 375px 手机屏下不得被窄容器折断或撑出横向滚动条，多条释义展开/收起也不得撑破卡片（由 Task 3 样式约束与 Task 6 真实浏览器测量锁定）。
- **多页长批次（>50 题）在专注态的翻页与重试保护**：隐藏答题中「本次记录」卡片后，`total_pages > 1` 的批次在 `focused = true` 时仍须渲染轻量 `Pager` 并在 `busy || uncertain || !!pendingTranslation` 时禁用翻页，而在 `total_pages === 1` 时绝不渲染任何底部多余区块（由 Task 5 单元测试锁定）。
- **非就绪态与跟读状态流转中的按钮无障碍名与可交互性**：将 `Mic` 替换为 `VoiceWaveButton` 后，「开始录音」「停止录音」「重新录音」「取消录音」「取消评测」「重试加载进度」的可访问名称（`aria-labelledby`）与非就绪态反馈（`aria-describedby`）必须保持完整一致，确保键盘/读屏与既有交互测试全通过（由 Task 2 & Task 3 单元测试锁定）。
- **无 `window.matchMedia` 或无 `requestAnimationFrame` 的运行环境**：jsdom 或受限 WebView 下缺少 `matchMedia` / `requestAnimationFrame` 时，`startLevelMeter` 必须安全兜底返回空清理函数，不影响正常录音。

---

### Task 1: 录音链路增加可选实时分贝采样与优雅降级

**Files:**

- Modify: `apps/web/src/features/practice/follow-along-recording.ts`
- Modify: `apps/web/src/features/practice/useFollowAlongAttempt.ts`
- Test: `apps/web/src/features/practice/follow-along-recording.test.ts`

**Interfaces:**

- Produces:
  - `recordFollowAlong(signal: AbortSignal, onStarted: (stop: () => void) => void, onStopped?: () => void, onLevel?: (level: number) => void): Promise<Blob>`
  - `useFollowAlongAttempt(...)` 返回对象新增 `level: number`（范围 `0..1`，非录音态恒为 `0`）。

- [ ] **Step 1: 写失败测试覆盖分贝采样回调、资源关闭与缺失分析器降级**

在 `apps/web/src/features/practice/follow-along-recording.test.ts` 新增 2 个测试：

1. `samples microphone level via AnalyserNode and releases the analyser context when stopped`：stub `AudioContext`（含 `createMediaStreamSource`、`createAnalyser` 返回非零时域字节、`close`）、`MediaRecorder`、`OfflineAudioContext`、`requestAnimationFrame` / `cancelAnimationFrame`，验证 `onLevel` 收到 `(0, 1]` 区间的数值，且停止录音后调用 `cancelAnimationFrame`、关闭分析器 `AudioContext` 并将最后一次电平归零 `onLevel(0)`。
2. `continues recording when AudioContext lacks analyser methods`：stub `AudioContext` 仅提供 `decodeAudioData` 与 `close`（无 `createMediaStreamSource`），传入 `onLevel` 验证 `recordFollowAlong` 不抛错、正常调用 `onStarted` 并产出 WAV `Blob`。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @tsz/web test src/features/practice/follow-along-recording.test.ts`
Expected: FAIL（`onLevel` 未被调用且分析器尚未接入）。

- [ ] **Step 3: 在 `follow-along-recording.ts` 实现轻量分贝采样器并接入 `useFollowAlongAttempt.ts`**

在 `apps/web/src/features/practice/follow-along-recording.ts`：

- 新增内部 helper `startLevelMeter(stream: MediaStream, onLevel: (level: number) => void): () => void`：
  - 若 `typeof requestAnimationFrame !== "function"` 或 `window.matchMedia?.("(prefers-reduced-motion: reduce)").matches`，直接返回空清理函数。
  - 在 `try/catch` 内构造 `AudioContext`，检查 `createMediaStreamSource` 与 `createAnalyser` 可用性；配置 `analyser.fftSize = 256`、`smoothingTimeConstant = 0.65`。
  - 每帧调用 `analyser.getByteTimeDomainData(buffer)` 计算归一化 RMS 振幅，做增益缩放与平滑滤波（上升系数 `0.45`、回落系数 `0.2`，钳位 `[0, 1]`）后传给 `onLevel`。
  - 清理函数幂等：取消 `rafId`、断开 source、调用 `void context.close().catch(() => {})`、调用 `onLevel(0)`。
- `recordFollowAlong` 新增第 4 个可选参数 `onLevel?: (level: number) => void`，在 `recorder.start()` 成功后启动 `startLevelMeter`，在 `cleanup()` 中释放。

在 `apps/web/src/features/practice/useFollowAlongAttempt.ts`：

- 新增 `const [level, setLevel] = useState(0);`。
- 调用 `recordFollowAlong` 时传入第 4 参 `(next) => { if (!controller.signal.aborted) setLevel(next); }`。
- 在 `discard()`、`stopRecording()`、`onStopped` 以及 `start()` 的 `finally` 中重置 `setLevel(0)`；返回值追加 `level`。

- [ ] **Step 4: 运行测试验证通过**

Run: `pnpm --filter @tsz/web test src/features/practice/follow-along-recording.test.ts src/features/practice/components/WordFollowAlong.test.tsx`
Expected: PASS（全部通过）。

- [ ] **Step 5: 提交（先确认 `docs/superpowers/` 是否随代码一并提交，或仅按需提交代码改动）**

注：仓库约定「仅在用户明确要求时执行 commit / push」，本计划中各任务的提交步骤作为实施完成后的逻辑切分点；若当前会话仅获准实施本地改动，则在所有任务验收通过后等待用户确认再统一或分步提交。

---

### Task 2: 创建圆球分贝声波录音控件 `VoiceWaveButton`

**Files:**

- Create: `apps/web/src/features/practice/components/VoiceWaveButton.tsx`
- Create: `apps/web/src/features/practice/components/VoiceWaveButton.test.tsx`

**Interfaces:**

- Produces:

  ```ts
  export type VoiceWaveMode = "idle" | "recording" | "busy" | "retry";

  export function VoiceWaveButton(props: {
    mode: VoiceWaveMode;
    level: number; // 0..1 实时分贝能量
    progress: number; // 0..1 录音时长进度（外圈弧）
    disabled?: boolean;
    labelId: string; // 绑定 aria-labelledby
    describedById?: string; // 绑定 aria-describedby
    onClick: () => void;
  }): JSX.Element;
  ```

- [ ] **Step 1: 写失败测试验证声波按钮的四种形态、分贝高度响应与无障碍属性**

在 `apps/web/src/features/practice/components/VoiceWaveButton.test.tsx` 编写测试：

1. `renders idle 5-bar inner wave and flanking wing bars with accessible label`：`mode="idle"` 时渲染 button（通过外部 `labelId` 命中可访问名），内部包含 5 根声波柱（`data-wave-bar="inner"`）与左右各 4 根侧翼柱（`data-wave-bar="wing"`），且不包含普通麦克风 SVG 依赖。
2. `scales wave bar heights with live audio level while recording`：`mode="recording"` 下，比较 `level={0.05}` 与 `level={0.9}` 渲染的声波柱高度样式，高分贝时内柱与侧翼柱平均高度明显高于低分贝，且倒计时圆环 `stroke-dashoffset` 随 `progress` 变化。
3. `renders cancel icon when busy and keeps button disabled state`：`mode="busy"` 时渲染取消图标而非声波柱，`disabled` 透传到原生 `<button>`。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @tsz/web test src/features/practice/components/VoiceWaveButton.test.tsx`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 实现 `VoiceWaveButton.tsx`**

在 `apps/web/src/features/practice/components/VoiceWaveButton.tsx` 实现形态 1 声波按钮：

- 严格采用语义 token：`bg-primary` / `text-primary-foreground`（待机与重试）、`bg-danger` / `text-danger-foreground`（录音中，不写 `text-white`）、`bg-primary/30`（待机侧翼）、`bg-danger/70`（录音侧翼）、`text-border/70` 与 `text-danger`（外圈 SVG 进环）。
- 外圈尺寸 `size-[4.75rem] sm:size-[5.25rem]`，圆球主体 `size-14 sm:size-16`，两侧各 4 根 `w-[3.5px] sm:w-1 rounded-full` 侧翼柱，间距 `gap-3 sm:gap-4`。
- 待机静息高度：内 5 柱 `[10, 20, 28, 18, 11]px`，左侧翼 `[8, 14, 22, 13]px`，右侧翼镜像 `[13, 22, 14, 8]px`。
- 录音态动态高度算法：用确定性频带权重 `INNER_WEIGHTS = [0.62, 0.92, 1.0, 0.86, 0.58]` 与 `WING_WEIGHTS = [0.42, 0.72, 1.0, 0.68]` 将 `level` 映射到 `[7..30]px`（内柱）与 `[6..34]px`（侧翼），配合 `transition-[height,background-color] duration-100 ease-out` 呈现平滑高低分贝律动；`mode="busy"` 渲染 `X` 图标并附带 `motion-safe:animate-pulse` 外环，`mode="retry"` 渲染 `RotateCcw` 图标。
- `aria-describedby` 仅在 `describedById` 非空时挂载；所有装饰 SVG 与声波柱均标注 `aria-hidden="true"`。

- [ ] **Step 4: 运行测试验证通过**

Run: `pnpm --filter @tsz/web test src/features/practice/components/VoiceWaveButton.test.tsx`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add apps/web/src/features/practice/components/VoiceWaveButton.tsx apps/web/src/features/practice/components/VoiceWaveButton.test.tsx
git commit -m "feat(web): 新增实时分贝圆球声波录音按钮组件"
```

---

### Task 3: 升级 `PracticeStage` 四层舞台与 `FollowAlongQuestion` 方案 A 排版

**Files:**

- Modify: `apps/web/src/features/practice/components/PracticeStage.tsx`
- Modify: `apps/web/src/features/practice/components/FollowAlongQuestion.tsx`
- Modify: `apps/web/src/features/practice/components/WordFollowAlong.test.tsx`

**Interfaces:**

- Consumes: `VoiceWaveButton`（Task 2）、`useFollowAlongAttempt().level`（Task 1）。
- Produces:

  ```ts
  export function PracticeStage(props: {
    header?: ReactNode;
    footer?: ReactNode; // 新增：卡外底部操作带（跳过本题等低优先级次要操作）
    children: ReactNode;
    className?: string;
  }): JSX.Element;
  ```

- [ ] **Step 1: 在 `WordFollowAlong.test.tsx` 增加失败测试**

新增 2 个测试并核对既有测试：

1. `omits the redundant recording notice in ready state while keeping assessment feedback`：打开跟读题，断言页面**不存在** `"录音将发送给语音评测服务"`，点击「开始录音」后仍可正常进入「停止录音」并显示评测结果「已听到目标词」。
2. `keeps skip outside the main question card and promotes next after a result`：就绪态下「跳过本题」位于主卡 `<section>` 之外的 `<footer>` 中；评测返回 `confirmed` 后切换为「下一题」且保留 `aria-describedby` 指向结果提示。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @tsz/web test src/features/practice/components/WordFollowAlong.test.tsx`
Expected: FAIL（`recording_notice` 仍在页面中且 `footer` 仍在卡片内部）。

- [ ] **Step 3: 升级 `PracticeStage.tsx` 四层层次与 `footer` 插槽**

修改 `apps/web/src/features/practice/components/PracticeStage.tsx`：

- `PracticeStage` 容器宽度收敛为 `mx-auto w-full max-w-[44rem] space-y-3.5`，新增 `footer?: ReactNode`。
- 主卡 `<section>` 使用清晰悬浮实感卡片：`overflow-hidden rounded-[24px] border border-border/80 bg-surface shadow-[0_18px_40px_-18px_rgb(15_23_42/0.14),0_2px_6px_rgb(15_23_42/0.04)] dark:border-border dark:shadow-[0_20px_48px_-16px_rgb(0_0_0/0.65),0_0_0_1px_rgb(255_255_255/0.05)]`。
- `PracticeStagePrompt`：`bg-surface px-5 py-6 sm:px-9 sm:py-8`。
- `PracticeStageAction`：`border-t border-border/80 bg-muted/75 px-5 py-5 sm:px-9 sm:py-6`（与白底题面拉开明显明度反差）。
- `footer` 若传入，直接渲染在 `<section>` 下方。

- [ ] **Step 4: 按方案 A 重构 `FollowAlongQuestion.tsx` 排版与声波按钮**

修改 `apps/web/src/features/practice/components/FollowAlongQuestion.tsx`：

- **统一三栏顶栏 + 通栏进度条**：左侧为品牌蓝圆点 + `<h1>跟读练习</h1>`，居中为粗体 `当前 / 总数`（带 `sr-only` 完整读法），右侧为 `返回任务`（`exitHref`）或 `结束练习`（`onFinish`），下方紧贴全宽 `LearningProgressBar`。
- **题面 `Prompt` 居中分层**：
  - 移除 `max-w-md` 窄锁，改为 `w-full min-w-0`。
  - 顶部元信息行：左侧放「词性」主色轻胶囊（`bg-primary-muted text-primary`）+「请朗读」中性胶囊（`bg-muted text-foreground-muted`），右侧放「美音 / 英音」口音胶囊。
  - 词面主焦点居中展示：`<h2 ref={heading} tabIndex={-1}>` 内包含屏幕阅读器可访问标题信息，词面使用 `block font-(family-name:--tsz-font-words) text-[clamp(1.85rem,5.2vw,3.5rem)] font-bold leading-[1.12] tracking-tight text-foreground break-normal [overflow-wrap:anywhere]`，确保 `photosynthesis` 单行完整展示不折词。
  - 音标播放胶囊居中：`inline-flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-border/80 bg-muted/60 py-1 pl-1.5 pr-4`，内嵌 `AudioButton`（或禁用态音量按钮）+ `.tsz-phonetics`。
  - 释义收进居中柔底卡槽：`mx-auto mt-5 w-full max-w-xl rounded-2xl border border-border/60 bg-muted/50 px-4 py-3.5 text-left`，左对齐 CEFR 徽章与中文释义，保留 >3 条展开/收起按钮。
- **作答舱接入 `VoiceWaveButton` 并去掉冗余文案**：
  - `assessment.phase === "ready"` 时令 `feedback = ""`（不再渲染 `"录音将发送给语音评测服务"`）；仅当 `feedback` 非空或处于 `recording` 态时渲染 `role="status"` 区域，`aria-describedby` 仅在有实际反馈文本时指向 `feedbackId`。
  - 录音主按钮替换为 `<VoiceWaveButton mode={waveMode} level={capture.level} progress={Math.min(elapsed / maxRecordingSeconds, 1)} ... />`，下方居中展示 `micLabel` 与（录音时）胶囊计时器 `N / 6 秒`。
  - 保留「听我的录音 / 停止播放」、评测结果卡片（`confirmed` 浅绿 / `uncertain` 中性）、评测失败「重试评测」按钮。
- **卡外 `footer` 插槽**：将「跳过本题 → / 下一题 →」、保存中状态与保存失败「重试加载进度」移入 `PracticeStage` 的 `footer` 插槽，右对齐，不与作答舱内的声波按钮抢焦点；且 `question.content_available === false` 时维持原有不可用提示。

- [ ] **Step 5: 运行跟读与任务测试验证通过**

Run: `pnpm --filter @tsz/web test src/features/practice/components/WordFollowAlong.test.tsx src/features/task/components/LearningTasks.test.tsx`
Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add apps/web/src/features/practice/components/PracticeStage.tsx apps/web/src/features/practice/components/FollowAlongQuestion.tsx apps/web/src/features/practice/components/WordFollowAlong.test.tsx
git commit -m "style(web): 按 Quizlet 方案 A 升级刷题舞台与跟读声波交互"
```

---

### Task 4: 全题型视觉统一（选择题立体选项块 + 拼写 / 手写 / 翻译题面层次）

**Files:**

- Modify: `apps/web/src/features/task/components/ChoiceAnswerField.tsx`
- Modify: `apps/web/src/features/task/components/TranslationQuestion.tsx`
- Modify: `apps/web/src/features/task/components/LearningTasks.tsx`（仅题头与题面 `PracticeStagePrompt` / `PracticeStageAction` 区域，约 L1406–L1867）

**Interfaces:**

- Consumes: `PracticeStage`、`PracticeStagePrompt`、`PracticeStageAction`（Task 3）。
- Produces: 全题型统一使用方案 A 的元信息胶囊、清晰分层与 Quizlet 立体选项交互；不改变任何表单字段 `name`、`aria-label`、`htmlFor` 或提交行为。

- [ ] **Step 1: 升级 `ChoiceAnswerField.tsx` 为 Quizlet 风格立体选项卡**

修改 `apps/web/src/features/task/components/ChoiceAnswerField.tsx`：

- 每个选项 `<label>` 使用高对比白底、清晰厚度底影 `shadow-[0_2px_0_rgb(var(--ch-border))]`、`hover:-translate-y-px hover:border-primary/60 hover:bg-surface`、`data-[checked=true]:border-primary data-[checked=true]:bg-primary-muted data-[checked=true]:shadow-[0_2px_0_rgb(var(--ch-primary)/0.35)]`（遵守 `motion-reduce:hover:translate-y-0`）。
- 数字键角标由圆点改为 Quizlet 风格的圆角小键帽 `rounded-lg border border-border/80 bg-muted text-xs font-semibold tabular-nums`，选中时变为 `border-primary bg-primary text-primary-foreground`。

- [ ] **Step 2: 统一 `TranslationQuestion.tsx` 与 `LearningTasks.tsx` 题面层次**

修改 `apps/web/src/features/task/components/TranslationQuestion.tsx`：

- 题面顶部以主色轻胶囊展示 `translation_prompt`，中文原句突出层次感；作答舱与底部操作行之间加细分隔线 `border-t border-border/70 pt-4`。

修改 `apps/web/src/features/task/components/LearningTasks.tsx`（约 L1406–L1867）：

- `practiceHeader` 统一与跟读顶栏一致的视觉节奏：左侧退出按钮、居中粗体 `当前 / 总数`、右侧口音胶囊，下方全宽细进度条。
- 题面 `PracticeStagePrompt` 顶部使用轻量胶囊行展示「题型指引」（主色轻胶囊）、「错题重练 / 到期复习」（如存在）以及「词性」胶囊；英文词面使用防折词流式字号 `text-[clamp(1.75rem,4.8vw,3rem)] break-normal [overflow-wrap:anywhere]`，长英文词不再在中途被拆断。

- [ ] **Step 3: 运行相关测试确认全绿**

Run: `pnpm --filter @tsz/web test src/features/task/components/LearningTasks.test.tsx src/features/task/components/HandwritingAnswerField.test.tsx`
Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add apps/web/src/features/task/components/ChoiceAnswerField.tsx apps/web/src/features/task/components/TranslationQuestion.tsx apps/web/src/features/task/components/LearningTasks.tsx
git commit -m "style(web): 统一选择、拼写与翻译题面的 Quizlet 分层视觉"
```

---

### Task 5: 移除答题进行态下的图二多余区域，保留结算与长批次翻页保护

**Files:**

- Modify: `apps/web/src/features/task/components/LearningTasks.tsx`（约 L1442–L2147）
- Modify: `apps/web/src/features/task/components/LearningTasks.test.tsx`

**Interfaces:**

- Consumes: `focused = !!current` 状态与 `Pager` 组件。
- Produces:
  - 当 `focused === true`（正在刷题或查看当题即时反馈）：仅展示刷题舞台本身（以及当 `total_pages > 1` 时用于多页长批次切换的轻量 `Pager`）；不渲染轮次周期卡片、已答统计行、截止时间、「每日学习奖励」卡片和「本次记录 / 本轮记录」卡片。
  - 当 `focused === false`（本轮已完成 / 失效 / 过期 / 当前页无可用题）：完整保留原有结算头、`SummaryRatioCard`、轮次周期说明、`LearningRewardSummary` 和「本次记录 / 本轮记录」卡片及筛选/分页。

- [ ] **Step 1: 在 `LearningTasks.test.tsx` 写失败测试并核对受影响的既有断言**

在 `apps/web/src/features/task/components/LearningTasks.test.tsx`：

1. 新增测试 `hides reward summary, deadline, and records list during active practice and restores them on completion`：
   - 设置 `task_type: "daily"`、`business_day: "2026-10-07"`、`expires_at: "2026-12-08T04:00:00+08:00"`、`state: "active"`，渲染 `<LearningPractice id="run" />`。
   - 断言页面中**不出现** `"每日学习奖励"`、`"本次记录"`、`"本轮记录"`、`/\b截止\b/`。
   - 切换为 `state: "completed"` 后重渲染，断言 `"每日学习奖励"` 与 `"本轮记录"` 正常出现。
2. 审查受旧结构影响的 2 处既有测试断言（见下方）：
   - L432–L532（`replays the read-aloud answer ($outcome) and continues to spelling`）：原 L527 断言的是底部「本轮记录」列表里的 `已跳过` / `未确认` 标签。调整为验证重放提交后成功进入第 2 题拼写（`mocks.answer` 第 2 次调用携带相同 `follow_along_attempt_id`，且顶栏进度推进到 `2 / 2`、不再显示「开始录音」），并在结算态测试覆盖记录标签。
   - L1366–L1422（`mastery practice records uncertainty and restores the server retry queue`）：原 L1420–L1421 断言的是底部「已答 1/3 题」和「本次记录」卡片里的「你的答案：不确定」。调整为断言进入 `错题重练` 题目、进度条 `aria-valuenow="1"` 且 `aria-valuemax="3"`（`target_count` 恢复为 3）。

- [ ] **Step 2: 运行测试确认新测试失败**

Run: `pnpm --filter @tsz/web test src/features/task/components/LearningTasks.test.tsx`
Expected: FAIL（答题进行态下仍渲染了「每日学习奖励」「本次记录」「截止」）。

- [ ] **Step 3: 修改 `LearningTasks.tsx` 专注态布局边界**

修改 `apps/web/src/features/task/components/LearningTasks.tsx`（约 L1993–L2145）：

- 将轮次周期卡片（`current_cycle`）、`LearningRewardSummary` 和「本次记录 / 本轮记录」卡片全部门控在 `!focused` 下。
- 删除答题专注态下的 `focused && r.answered_count > 0` 与 `focused && deadline` 两段底部辅助文字（进度已由顶栏与进度条清晰表达，截止时间留在结算/历史 `PageHeader`）。
- 仅在 `focused && qs.data.pagination.total_pages > 1` 时渲染一个极简 `<Pager page={page} total={qs.data.pagination.total_pages} disabled={busy || uncertain || !!pendingTranslation} onChange={...} />`（单页批次 `total_pages === 1` 不输出任何 DOM）。
- 答题专注态外容器垂直节奏与跟读页对齐（`min-h-[calc(var(--tsz-viewport-height)-11rem)] flex flex-col justify-center`），桌面端自然居中一屏展示。

- [ ] **Step 4: 运行全量测试、类型检查与 Lint**

Run:

- `pnpm --filter @tsz/web test src/features/task/components/LearningTasks.test.tsx src/features/practice/components/WordFollowAlong.test.tsx`
- `pnpm test`
- `pnpm typecheck`
- `pnpm lint`
  Expected: 全部 PASS，无报错、无跳过。

- [ ] **Step 5: 提交**

```bash
git add apps/web/src/features/task/components/LearningTasks.tsx apps/web/src/features/task/components/LearningTasks.test.tsx
git commit -m "feat(web): 答题专注态移除每日奖励与记录区块，保持单屏聚焦"
```

---

### Task 6: 生产构建 + 多尺寸设备与明暗主题真实浏览器交互审查

**Files:**

- 仅在发现布局、热区、长词换行或暗色对比度缺陷时修补对应组件并补测；审查完毕不保留任何临时文件。

- [ ] **Step 1: 执行生产构建并用 Preview 启动 `@tsz/web`（避免 `next dev` 内存峰值）**

Run: `pnpm build`
检查 `.claude/launch.json`（若无则配置 `@tsz/web` 的 `pnpm --filter @tsz/web start` 端口），通过 `preview_start` 启动生产服务。

- [ ] **Step 2: 审查 3 种设备尺寸 × 浅/深色主题的真实渲染与交互**

在浏览器预览中验证（若本地后端未运行或需展示多种题型态，先核对本地/测试后端可用性；无法直连数据时说明未覆盖的真实后端状态，绝不造假数据冒充联调）：

1. **手机端（`375 × 812`，浅色 + 深色）**：
   - 使用 `preview_inspect` 检查长词 `photosynthesis` 的 `boundingBox` 与行高，确认单行完整无断词、`document.documentElement.scrollWidth <= window.innerWidth` 无横向溢出。
   - 核对声波录音按钮、`AudioButton`、底部「跳过本题」触控热区均 ≥ 44px。
   - 确认一屏内不出现「每日学习奖励」「本次记录」「截止时间」「录音将发送给语音评测服务」。
2. **平板端（`768 × 1024`，浅色）**：
   - 检查卡片居中比例、选择题 2×2 立体选项块排列与数字角标对齐、点击选中态反馈。
3. **桌面端（`1440 × 900`，浅色 + 深色）**：
   - 检查四层明度层次（画布 → 悬浮白卡 → 释义浅槽 → 浅灰作答舱）的 `computedStyle` 对比度。
   - 点击声波录音按钮 / 选项 / 键盘焦点切换，检查 `preview_console_logs` 无报错并截取关键尺寸视觉证据。
   - 审查完成后执行 `preview_resize` 恢复 `desktop` 并停止临时预览服务。

- [ ] **Step 3: 若审查发现问题则定点修复、重跑验证并提交**

修复后复跑 `pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm build` 并重新截图复核，确保零回归。

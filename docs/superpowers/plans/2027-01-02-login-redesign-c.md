# 学习端登录页 C 方案 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将已确认的 C 方案应用到学习端 `/login`，保留所有认证行为并加入受控的 GSAP 入场与切换动效。

**Architecture:** 保持 `AuthShell` 负责页面两栏骨架与主题，`AuthBranding` 负责左侧书页和记忆曲线，`LoginForm` 负责右侧表单及表单状态。GSAP 动画使用各组件的 `useRef` scope，动画只读取 DOM，不接管认证状态。

**Tech Stack:** Next App Router、React 19、Tailwind CSS、CSS Modules、`gsap`、`@gsap/react`、Vitest、Testing Library。

**Spec:** `docs/superpowers/specs/2027-01-02-login-redesign-c-design.md`

## Global Constraints

- 不改认证端点、请求参数、错误码、会话持久化或回跳行为。
- 不改注册、找回密码、账号安全和其他认证页面的业务行为。
- 页面文案移除宣传段落、卖点列表和技术说明，仅保留登录所需文案。
- 使用 `useGSAP` 并传入组件 scope，动画在组件卸载时自动回收。
- `prefers-reduced-motion` 时直接显示最终状态。
- 颜色使用 Web 主题 token，不在组件中引入新的固定品牌色。

## Review Focus

- 方向键只移动 Tab 焦点，回车或空格才切换，切换后字段清空规则保持现状。测试归属 `LoginForm.test.tsx`。
- 密码登录与短信登录的请求参数、验证码冷却和失败恢复保持现状。测试归属 `LoginForm.test.tsx`。
- 登录失败、资料加载失败、注册成功和密码重置成功提示仍可见且可操作。测试归属 `LoginForm.test.tsx`。
- 主题切换和窄桌面布局不能让表单横向溢出。生产页面验收归属真实浏览器步骤。
- 减少动态效果时不隐藏品牌区、表单或错误提示。组件样式与浏览器验收归属 `AuthShell.module.css` 与真实页面步骤。

---

### Task 1: Add scoped animation dependencies

**Files:**

- Modify: `apps/web/package.json`
- Modify: `pnpm-lock.yaml`

**Interfaces:**

- Produces: `gsap` and `@gsap/react` available to `@tsz/web`.

- [ ] **Step 1: Add dependencies**

Run `pnpm --filter @tsz/web add gsap @gsap/react` from the repository root. Keep the existing package manager and lockfile format.

- [ ] **Step 2: Verify dependency resolution**

Run `pnpm install --frozen-lockfile`.
Expected: install completes with no lockfile changes.

---

### Task 2: Rebuild the shared auth shell and brand panel

**Files:**

- Modify: `apps/web/src/features/auth/components/AuthShell.tsx`
- Modify: `apps/web/src/features/auth/components/AuthShell.module.css`
- Modify: `apps/web/src/features/auth/components/AuthBranding.tsx`

**Interfaces:**

- Consumes: existing `AuthShell`, `AuthBranding`, `SupportLinks`, `BrandMark`, theme state and `children` API.
- Produces: the two-column C layout used by login, register and forgot-password routes.

- [ ] **Step 1: Preserve shared shell behavior**

Keep the existing header link, theme provider, support footer and child rendering. The shell must remain valid for register and forgot-password forms.

- [ ] **Step 2: Replace the desktop shell geometry**

Make the desktop shell use a deep primary brand rail and a light form side. Keep the mobile rule that hides the brand panel. Use the existing theme variables and a single centered form card with a maximum width of 430px.

- [ ] **Step 3: Replace the brand panel content**

Keep the brand mark and use the title `让复习` followed by `变成习惯。`. Remove the subtitle, three benefit bullets and curve labels. Add an accessible decorative word card for `remember`, phonetic text, Chinese definition and a memory curve SVG. Keep the SVG label concise and mark purely decorative layers `aria-hidden`.

- [ ] **Step 4: Add scoped entry animation**

Use `useGSAP` with a root ref in `AuthBranding`. Animate the title, word card and curve path once. Do not use looping motion or initial `opacity: 0`. Use `gsap.matchMedia()` for `prefers-reduced-motion` and leave the final state visible when motion is reduced.

- [ ] **Step 5: Run focused component checks**

Run `pnpm --filter @tsz/web test -- --runInBand apps/web/src/features/auth/components/LoginForm.test.tsx`.
Expected: existing login behavior tests pass. If the command form is unsupported, run the repository’s equivalent targeted Vitest command and record it.

---

### Task 3: Restyle the login card without changing auth behavior

**Files:**

- Modify: `apps/web/src/features/auth/components/LoginForm.tsx`
- Modify: `apps/web/src/features/auth/components/AuthShell.module.css`
- Test: `apps/web/src/features/auth/components/LoginForm.test.tsx`

**Interfaces:**

- Consumes: existing `LoginForm` state, `api.auth` methods, `AuthCodeField`, `AuthShell`, i18n keys and navigation helpers.
- Produces: the same login form semantics with C card structure and scoped transitions.

- [ ] **Step 1: Add a scoped panel ref**

Keep all state and handlers unchanged. Add a ref around the login card content so animation selectors cannot reach outside the login form.

- [ ] **Step 2: Remove page-level explanatory copy**

Keep the localized sign-in heading, success notices, field labels, error messages, registration action and legal/support footer. Do not add new product slogans or technical guidance.

- [ ] **Step 3: Apply the C card geometry**

Use the existing shared form controls. Make the card 430px maximum width with 22px rounding, stable padding, a 38px segmented control and 50px form controls through the existing theme-aware styles. Preserve all accessible labels, `aria-describedby`, `aria-invalid`, tab/panel associations and button names.

- [ ] **Step 4: Animate form changes**

Use `useGSAP` with the panel ref and `mode`/`error` dependencies. On login-method change, animate only a short 7px y offset for 240ms. On error insertion, animate the alert for 180ms. Do not animate input focus or the submit button. Respect reduced motion and keep the final state visible.

- [ ] **Step 5: Run the full auth component test**

Run `pnpm --filter @tsz/web test -- apps/web/src/features/auth/components/LoginForm.test.tsx`.
Expected: all existing tests pass with no request-count or navigation regressions.

---

### Task 4: Build, lint and real-page acceptance

**Files:**

- Modify: any formatting-only changes from Tasks 1–3.

**Interfaces:**

- Consumes: completed C login implementation.
- Produces: verified production build and real `/login` acceptance evidence.

- [ ] **Step 1: Format changed files**

Run Prettier on the changed TSX, CSS, JSON and lockfile files. Re-run `git diff --check`.

- [ ] **Step 2: Run focused static checks**

Run `pnpm --filter @tsz/web typecheck` and `pnpm --filter @tsz/web lint`.
Expected: exit code 0.

- [ ] **Step 3: Run production build**

Run `pnpm build` from the repository root.
Expected: the web build completes successfully.

- [ ] **Step 4: Start the production web app**

Use the repository’s documented build/start flow with a local API target. Do not enable auth mocks for the visual route.

- [ ] **Step 5: Use the Codex built-in browser**

Open `/login` at 1440px desktop and a narrower desktop viewport. Verify the initial frame is visible, the brand title and word card are legible, the form card is stable, password and SMS tabs switch, errors remain actionable, keyboard focus is visible, and no horizontal overflow occurs.

- [ ] **Step 6: Inspect browser logs and final diff**

Confirm browser warning/error logs are empty for the route, then run `git status --short`, `git diff --check`, and review the final diff for auth behavior changes.

# 发布型 @nyaapet/ui 迁移实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 Admin UI 收敛到独立的 `Nyaapet/ui/packages/ui` 并发布 npm 包，随后更新 Admin 和 C 端登录页消费者。

**Architecture:** 以 `Nyaapet/ui/packages/ui` 为唯一 UI 源码，保留 `@nyaapet/ui/components`，新增 `@nyaapet/ui/admin/*` 入口。Admin 通过 npm 版本消费发布包，Web 登录页只迁移基础控件，不复制 Admin 代码。

**Tech Stack:** pnpm workspace、React 19、TypeScript、Vite/tsc、Vitest、npm pack、Changesets。

**Spec:** `docs/superpowers/specs/2027-01-02-publishable-tsz-ui-design.md`

## Global Constraints

- Admin 业务行为和登录认证行为保持不变。
- `@nyaapet/ui/admin/*` 是唯一 Admin UI 入口。
- 不再在 `tsz` 或 `tsz-admin` 仓库维护 `packages/ui/src/admin` 的本地副本。
- npm 包必须包含 dist、声明文件、Admin CSS 和 exports。
- 发布前必须通过 build、typecheck、test 和 pack 检查。

## Review Focus

- Admin 组件的 `@tsz/shared`、lucide 和 rc-component 依赖必须从 npm 包正确解析。
- CSS tokens 和 Admin CSS 必须被打包且消费者无需导入源码路径。
- Admin 的 admin/controls、forms、display、editor、table、overlays 子路径必须保持导入 API。
- Web 登录页的认证请求、Tab 切换、错误恢复、验证码冷却和回跳保持现状。
- npm pack 产物不能包含测试、源码依赖或工作区路径。

---

### Task 1: Consolidate Admin UI into central package

**Files:**

- Create: `Nyaapet/ui/packages/ui/src/admin/**`
- Modify: `Nyaapet/ui/packages/ui/package.json`
- Modify: `Nyaapet/ui/packages/ui/tsconfig.json`
- Modify: `pnpm-lock.yaml`

- [ ] Copy the Admin `src/admin` tree, tokens and related CSS into `Nyaapet/ui/packages/ui/src/admin`.
- [ ] Reconcile imports against central `@tsz/shared` and package-local paths.
- [ ] Add admin exports, CSS exports and runtime dependencies.
- [ ] Run UI package typecheck and tests.

### Task 2: Make @nyaapet/ui publishable

**Files:**

- Modify: `Nyaapet/ui/packages/ui/package.json`
- Create: `Nyaapet/ui/packages/ui/tsconfig.build.json`
- Create: `.changeset/**`

- [ ] Add a build that emits JS and declarations to `dist`.
- [ ] Add `exports` for components and every admin subpath.
- [ ] Add `files`, `publishConfig`, package metadata and pack checks.
- [ ] Add a changeset for the first published version.
- [ ] Run `pnpm --filter @nyaapet/ui build`, `typecheck`, `test` and `npm pack --dry-run`.

### Task 3: Migrate Admin to npm package

**Files:**

- Modify: Admin `package.json`
- Modify: Admin `pnpm-lock.yaml`
- Modify: Admin imports that reference local UI workspace paths
- Delete: Admin local `packages/ui/src/admin/**` after migration

- [ ] Replace local UI dependency with the published `@nyaapet/ui` version.
- [ ] Keep Admin imports on `@nyaapet/ui/admin/*` subpaths.
- [ ] Run Admin build, typecheck, lint, tests and UI checks.
- [ ] Verify Admin resolves CSS and tokens from the package.

### Task 4: Migrate login controls without copying Admin code

**Files:**

- Modify: Web auth components and package dependencies only where needed
- Modify: Web `package.json` / lockfile if old controls can be removed safely

- [ ] Keep authentication logic unchanged.
- [ ] Use central shared controls and Admin-aligned tokens for login visual consistency.
- [ ] Run the 100 auth regression tests and local test-API browser review.

### Task 5: Publish and verify

- [ ] Run package build, tests, pack check and changeset validation.
- [ ] Publish the approved `@nyaapet/ui` version to npm.
- [ ] Install the published tarball/version into Admin in a clean install.
- [ ] Verify Admin and Web builds against the published package.
- [ ] Record package version, tarball contents, consumer versions and remaining warnings.

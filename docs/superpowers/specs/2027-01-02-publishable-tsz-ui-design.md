# 发布型 @nyaapet/ui 设计系统迁移

## 目标

把 Admin 现有 `packages/ui/src/admin` 组件、tokens、CSS 和测试迁移到独立的 `Nyaapet/ui/packages/ui`，将 `@nyaapet/ui` 变成可构建、可发布的 npm 包。Admin 通过发布版本消费 Admin 控件，Web 登录页继续使用 Web 共享控件并统一从 `@nyaapet/ui` npm 包导入。

## 不做的事情

- 不把业务请求、权限判断、页面路由放进 UI 包
- 不把 Admin 组件复制到 Web 仓库
- 不在这次迁移里改认证端点和登录流程
- 不自动发布破坏性 major 版本

## 包边界

- `@nyaapet/ui/components` 保留 Web 基础控件
- `@nyaapet/ui/admin/*` 迁移 Admin 专用控件、tokens 和样式
- 包只声明运行时必需依赖，React 与 ReactDOM 通过 peerDependencies 提供
- Admin 和 Web 通过 npm 版本消费，不使用跨仓 workspace 依赖

## 发布策略

- 包从 `Nyaapet/ui/packages/ui` 构建
- `package.json` 设为可发布，使用 `dist` 作为 main/module/types/exports 目标
- 添加 `build`、`pack:check` 和发布前检查
- 使用 Changesets 管理版本、变更记录和 npm 发布
- 先发布一个 patch/minor 版本，Admin 使用精确版本验证

## 验收

- UI 包 build、typecheck、test、`npm pack --dry-run` 通过
- `tsz-admin` 和 `tsz` 删除本地 `packages/ui` 目录及 workspace 依赖，改为 npm 版本后 build、typecheck、test 通过
- Web 登录页保留现有认证测试，基础控件迁移不改变 API 调用和导航行为

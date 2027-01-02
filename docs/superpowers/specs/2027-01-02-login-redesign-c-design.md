# 学习端登录页 C 方案设计

## 意图

把学习端 `/login` 迁移到已确认的 C 方案。左侧用深蓝书页和记忆曲线承担品牌识别，右侧只呈现登录任务。页面文案保持克制，保留密码登录、短信验证码、忘记密码、注册、错误反馈和协议入口。

## 目标

- 桌面端使用书页品牌区与表单卡片双栏布局
- 保留现有认证请求、校验、错误映射、回跳、验证码冷却和恢复流程
- 移除登录页的宣传段落、卖点列表和技术说明文案
- 为首屏、登录方式切换、错误提示提供短时、可逆、可减弱的动画
- 让字段标签、Tab 关联、焦点和错误语义保持可访问

## 非目标

- 不改认证端点、请求参数、错误码或会话持久化
- 不改注册、找回密码、账号安全和其他认证页面的业务行为
- 不引入社交登录、Passkey 或新的登录方式
- 不把移动端当作主要视觉目标，窄桌面仍需保持单栏可用

## 方案选择

- 方案 A 只做居中表单，品牌识别不足
- 方案 B 保留学习曲线双栏，但信息与留白仍偏多
- 方案 C 保留学习语境，同时用书页词条提供单一视觉主体，选择 C

## 视觉设计

- 左侧使用现有主题 `primary` / `primary-muted` 语义色，不新增页面色板
- 左侧只保留品牌字标、标题「让复习 / 变成习惯。」、书页词条和记忆曲线
- 右侧使用 `bg-background`，表单卡片最大宽度 430px，圆角 22px，沿用主题边框和阴影
- 右侧只保留「登录」、登录方式、字段、主按钮、注册入口和协议/客服入口
- 小屏隐藏品牌区，表单保持单列

## 动效

- 使用 `@gsap/react` 的 `useGSAP`，所有选择器限制在组件 ref scope 内
- 首屏保持可见，只做轻微位移入场，不使用整区透明度隐藏
- 记忆曲线只绘制一次，约 1.25 秒
- 书页只做一次入场定位，不循环漂浮
- 密码 / 短信切换只做约 240ms 的短距离过渡，不改变表单布局
- 错误提示约 180ms 淡入上移
- `prefers-reduced-motion` 时直接呈现最终状态

## 受影响文件

- `apps/web/package.json`
- `pnpm-lock.yaml`
- `apps/web/src/features/auth/components/AuthShell.tsx`
- `apps/web/src/features/auth/components/AuthShell.module.css`
- `apps/web/src/features/auth/components/AuthBranding.tsx`
- `apps/web/src/features/auth/components/LoginForm.tsx`
- `apps/web/src/features/auth/components/LoginForm.test.tsx`

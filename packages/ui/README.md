# @nyaapet/ui

天生会背共享 UI 包。

## 入口

- `@nyaapet/ui/components` Web 基础控件
- `@nyaapet/ui/admin/*` Admin 控件
- `@nyaapet/ui/admin/styles.css` Admin 外观样式
- `@nyaapet/ui/admin/tokens.css` Admin 设计变量

Admin 控件需要宿主提供 `@tsz/shared` peer dependency，并在应用根部按项目规范初始化对应的国际化与外观上下文。

```tsx
import { Button } from "@nyaapet/ui/admin/display";
import "@nyaapet/ui/admin/styles.css";

<Button type="primary">保存</Button>;
```

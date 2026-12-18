# 学生打卡记录

学生从学习菜单或「我的任务」进入 `/student/check-ins`，查看当月打卡数、当前连续天数和逐日任务明细。支持跨年切月和回到本月。今天按总题量显示完成比例，例如个人 10/10、班级 8/15 合计 18/25，显示 72%。未完成时百分比最高显示 99%。

## 已确认的规则

- 北京时间 04:00 换日。学习日开始后，个人和班级每日任务都计入，包括未打开的任务。同一班级作业分给同一学生的多份班级授权只算一次。长期、固定、直接练习和专属私测任务不计入。
- 有效作答计进度，正确率另算。按当天可作答量、最后一批和实际追加的重练计数。来源失效的不可作答部分豁免。任务全部完成即打卡，今天再收到任务会重新计算。学习奖励保持独立。
- 采用方案 B。休息日显示 100%，不增加也不中断连续天数。今天部分完成保留此前连续天数，过了截止时间仍未完成才中断。切换月份不会重算当前连续天数。
- 首日取功能启用日与注册学习日的较晚者。之前的任务范围无法可靠还原，保留空白，不补记缺卡。翻月不早于首日所在月，不晚于当前月。

## 记录与接口

Rust 迁移 `20261218100000_student_check_ins` 保存任务名、来源、已答题数和应答题数。相同的每日要求用半开日期区间存储，有作答的日期单独存一天。新增任务、作答、变更范围或归档时在原事务里只重算当天及以后的区间。这样在未登录、服务临时停机或跨月的情况下，已过去的学习日仍可按当时的要求还原。无任务日期无需写入空记录。月历和每日明细读取同一份记录，不触发练习和奖励。

- `GET /api/v1/me/check-ins?month=YYYY-MM` 可省略月份，默认当前学习月。返回 `month`、`business_day`、`next_day_at`、`first_day`、`streak`、`completed_days` 和 `days`。每日包含 `date`、`status`、`answered`、`total`。状态为 `completed`、`incomplete`、`in_progress` 或 `rest`。
- `GET /api/v1/me/check-ins/{date}` 返回 `day` 和 `tasks`，每项包含 `name`、`source`（`personal` 或 `class`）、`answered`、`total`。日期格式为 YYYY-MM-DD。仅本人可查，沿用学生学习设置与绑定手机要求。非法日期返回 400，未登录 401，权限不足 403，范围外明细 404，学习设置缺失 409。

## 实施与验证

实施与浏览器联调基线为 Web `752ed3b8` 与 Rust `a51b10a3`，均叠加同名分支 `codex/student-check-ins` 的改动。交付前 Web 已同步到 `2ff0478e`。接口源为配套 Rust 的 `docs/openapi.json`，SHA-256 为 `4676644a225ae52221154986639dcc39f315bdf55b43b18cd8ac9dbdc6e94ed3`。

- [x] 在 Rust 的 `src/check_ins` 实现月历、有效题量、日明细和连续天数。隔离 PostgreSQL、Redis 下运行 `cargo test --test learning_tasks_handler --test learning_runs_handler --test teacher_certification_handler --test question_bank_handler check_in`。覆盖凌晨边界、离线缺卡、休息日、重练并发、班级授权、私测、访问隔离与归档。
- [x] 在 `packages/types`、`packages/api-client` 对接 OpenAPI 与运行时校验。运行 `pnpm --filter @tsz/api-client test`、`pnpm typecheck`。
- [x] 在 `apps/web/src/features/check-ins` 实现月历及明细。运行 `pnpm --filter @tsz/web test src/features/check-ins`，核验跨年、换日、切换账号、明细变化和失败重试。
- [x] 用生产构建和真实 API 验证登录、任务入口、月历、手机明细和最后一题提交后的刷新回读。隔离账号从 1/2 到 2/2，连续天数从 3 天到 4 天。本批过往日期使用隔离样例，实际学习日切换另由数据库受控时钟验证。
- [x] 通过 Web 同源代理向真实后端发布一项每日任务，接收学生同时属于两个目标班级。个人完成 2/2 后，新增班级任务使当天变为 2/3。答完班级任务后月历、日明细与数据库分别回读为 3/3，班级题量只统计一次。

## 兼容与回退

新增两个只读端点，既有接口响应保持原样。旧 API 没有打卡路径，新页面会加载失败。发布时应先升级后端，再开放 Web 入口。空记录可回退迁移，已有打卡记录时 down 主动拒绝丢失历史。此时先回退 Web 并保留记录和兼容 API。基线 Web 配合新 API、新 Web 配合新 API 的消费者契约检查均通过，新 Web 配合基线 API 按预期缺少打卡接口。两仓配套 PR 互相引用，发布另行安排。未在生产环境混跑不同版本。

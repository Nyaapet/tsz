# 天生会背｜按考点出题与分能力复习实施计划

> **执行说明**　获准实施后按任务勾选 `- [ ]`。推荐使用 `superpowers:executing-plans` 顺序推进核心路径。若明确选择分工执行，采用 `superpowers:subagent-driven-development`。同一 checkout 和 index 只设一个写入者。

**目标**　个人词表、学习任务和班级作业共用同一套题源与判分规则，能解释每一题为何出现、考了什么、何时重练，保留历史成绩、权限、打卡和奖励口径。

**架构**　Rust 负责考点、选题、题面冻结、判分和进度。Web 只展示服务端决定的题目和进度，通过已有能力协商逐步启用。复用现有个人计划、批次和班级作业，给新建练习增加版本化规则和独立补练记录，旧任务按原版本完成。

**技术栈**　Rust / Axum / SQLx / PostgreSQL，沿用现有 Redis、音频和翻译服务。Web 使用 Next App Router、React、TanStack Query、TypeScript、Tailwind 和 Vitest。Node 24.19.0，pnpm 10.33.0。

**已确认范围**　[三张原型汇总后的产品方案](design.md)。这是实施主记录。技术名称、表结构、工期及上线阈值为本计划建议，实施前用阶段 0 的最新主线结果复核。

**状态**　阶段 0～5 已通过 tsz-rust #628、tsz #1214 合入并在测试服启用。阶段 6 已完成本地验收，进入配套 PR 审查。阶段 7.1 个人纯听写已在本地验收，范围及发布前置条件见文末。其余阶段按原计划。

## 阶段 6 本地记录 · 2026-12-19

两仓从 Web `c221fd81`、Rust `9c102cf8` 建立独立工作区，分支均为 `codex/practice-skill-phase6`。本阶段交付到配套草稿 PR，未合并或部署。两仓提交、审查与 CI 状态见配套 PR。仅涉及 Web 个人任务及直练，班级、听写、跟读与后台发布不在本阶段范围内。

- **协商与存量**　沿用 `LEARNING_SKILLS_ENABLED` 和 `skill-practice-v1`。扩展客户端再发送 `skill-text-v1`，收到 `practice_features` 中的 `skill_text_v1` 后可选单选、多选、拼写和翻译。旧端不列出扩展任务，直链返回冲突。创建时保存题型配置，恢复读原批次。新增 `POST /me/learning-runs/{id}/remedies/{remedy_id}/translation` 复用翻译步骤，独立保存补练请求与评审进度。
- **实现与计划的差异**　复用候选和词表成员结构，`skills/custom.rs` 保存独立选项快照，`skills/spelling.rs` 按允许词形和完整边界生成题面。变形与结构的读音只在答后按冻结词形查找。多义判分由 `skills/recognition.rs` 写入周期内的逐义证据。选义范围改变的多选不继承旧覆盖。翻译按句冻结题位，按词义共享运用进度。混练同词上限为 2，仅纯翻译且只剩一个可练词条时允许 3 句。
- **迁移与回退**　`20261219130000_skill_text` 增加扩展配置、辨义进度、漏选及混淆记录、翻译分项和补练评审状态。隔离 PostgreSQL 16 实测 up → down → up。已有扩展任务或辨义记录时 down 会拒绝丢弃历史。关闭新建入口后须保留能读取已发题目的 API 与 Web。未演练在已有新数据下回退二进制。
- **真实链路**　Next 生产构建经本机代理访问 Rust API，独占 PostgreSQL 16 和 Redis 7，内置浏览器以 A1、BrE 学生登录。共 8 个批次、14 项主答。例句突出 bank，正确项“银行”和同词错项“河岸”并存，答后可查看原句及译文。中性多选只选“板球”，刷新仍显示漏选“蟋蟀”，库内仅该词义记失败。指定多选全对，两项证据均带词表身份。自定义单选首题提交后重新加载，从第二题续答，最终 4/4。短语只填 look 判错，反馈 look after。原形 centre、结构 to ____ something 和过去式 centred 分两批练完，答后显示原结构，覆盖 3/3。自然冷却 10 分钟后重新作答多选和短语，补练各通过 1/1，刷新后主练仍各错 1 题。
- **翻译**　四句候选选三句。首次精确命中、未提交草稿刷新、非精确答案待判定、重开后重试、结束查看三种中文译文和英文参考句均已实测。重新打开汇总为首答达意 2、独立用词 1、提示后用词 0、暂未判定 1。补练换用主练未出现的第四句，重开后提交精确答案，补练 1/1，三项主答及各分项不变。数据库回读 14 条主答、3 条已成功的补练及 8 条完成记录。未配置真实 AI，改写成功、超时及迟到的评审分支由自动化测试验证。未生成 OSS 对象或试听录音。
- **审查**　前后端独立审查后修复了待确认奖励与薄弱重练、同一词义多句重复掌握、同形标注、来源重选的多义覆盖、跨表错项轮换、答后音频、缺题提示和分组计数等问题。原审查项已增量复核。提交审查另发现多选暂停后无法恢复、词表未逐义回读多选状态、主动查看翻译答案没有计入词表三项问题。修复后，扩展客户端逐义展示多选结果，汇总扣除共享题次，旧客户端仍按原格式读取。复查发现词条重发并移除第一义后，剩余词义仍可能被当作重复题次。改为按当前可见的词义分配题次后，重发回读和相关 Rust 接口回归共 34 项通过。
- **契约与兼容**　阶段 6 的 CI 预检固定到 [Rust 配套提交](https://github.com/Nyaapet/tsz-rust/commit/7e326e265432fb91969c09cb70717cfea05c275f)。原目标缺少翻译补练接口。后续发布前须核实兼容的 API 与迁移已生效，再发布 Web。Rust OpenAPI 的 SHA-256 为 `7c18862168632f8974c98a4b910f0b91521c118266694db0278c56cadbb007f0`，已同步端点、运行时及 Web 消费契约。通过同一 Web 代理分别发送前一版与当前版能力头。前者仍可预览拼写，但请求扩展翻译预览返回 400、打开已发扩展题目返回 409。当前版可创建并恢复。未用旧版二进制做发布演练。
- **自动化验证**　提交审查修复后前端 `pnpm test` 通过 192 个文件共 3,141 项，含 API 客户端 991 项。类型检查、改动文件 ESLint 和生产构建通过。Rust 学习记忆、奖励、练习、任务、题库五个集成目标扩大回归通过 289 项，按仓库配置跳过 6 项手动性能或外部语料验证。最终调整翻译上限并增加待确认奖励回归后，技能单测 12 项、练习接口 18 项、题库接口 12 项全部通过。真实请求复验混练只剩翻译时最多 2 句，薄弱重练不纳入待确认句。Rust 格式检查和全部目标、全部特性的 Clippy 通过。临时账号已退出，专用 PostgreSQL 与 Redis 容器及匿名卷均已删除并复查。

## 阶段 0～5 本地实施与验收记录

本轮范围是第 0～5 阶段。两个本地 checkout 均使用 `codex/practice-by-skill`，基线见第二节。执行中前端主线合入 PR #1212，最终 Web 基线已快进至 `988db298961e7aebc69520c1ec2bf116e518f8bb`。保留新版每日和长期详情、班级任务布局，考点模式在原布局中显示分能力进度。后台只核对发布字段和消费者，未变更、发包或升级。此前本地实施没有提交、PR、合并或部署，后续交付见下节。当时阶段 6～9 仍在计划中。

### 测试服配套交付

同步通知中心改动后的基线为 Web `19d68e81`、Rust `6b64b3de`。合入前用 `deploy/api-target.json` 锁定当前配套 API 的精确提交，同一提交导出的契约包含通知与学习两条链路。先发布 API，再核实已部署契约并发布 Web。新建练习仅在测试环境显式开启 `LEARNING_SKILLS_ENABLED`。旧版客户端不发送 `skill-practice-v1` 时只读原有模式。新增迁移按服务端 CI 的 `forward_only` 执行。出现问题先关闭新增、保留已发练习与历史数据，禁止对共享环境自动执行 down。

本批次的 PR、最终提交、独立审查及运行回执在配套 PR 中记录。测试服验收使用独立临时学生和已有发布词表，不改词条、词义和共享列表。

### 启用与版本

- Rust 新建开关为 `LEARNING_SKILLS_ENABLED=true`，默认关闭。新客户端针对本人词表、每日或长期任务只选择单选、原形拼写或两者组合时进入 `skill_v1`。选择其他题型仍走既有模式。关闭新建开关不会中断已创建的练习。
- 沿用 `question_type` 的 `choice_en_to_zh` 与 `form_spelling_zh_to_en` 和现有策略字段。数据库用 `generation_policy` 及 `practice_mode` 区分新版本。单个周期单元记录一项能力，主练题位映射回原奖励身份。新增四张表，计划、到期日和掌握状态仍由原任务及周期单元持有。第 6 阶段引入多义多选时再添加单题多目标关联。
- 新增迁移 `20261218233100_skill_practice`，包括打卡函数的兼容变更。无新模式数据可按逆序回退，已有新计划时拒绝有损回退。新能力出现前不允许旧端解码新题。接口缺题原因采用 `{reason, count}` 列表，保持现有严格校验。Rust 生成的 OpenAPI 与前端 runtime 哈希及消费快照同步。
- 实施期间发现共享构建目录存在另一工作区的编译活动，后续证据使用专属 Cargo target、独立 PostgreSQL 16 与 Redis 7。只使用本地合成样本和项目内置短信模拟通道。学习计划、出题、答题、进度、补练和打卡均由真实 API 处理。

### 题源与依赖核查

| 内容             | 本次依据及口径                                                                                                               | 对本轮的影响                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 词义等级和语境   | `lexicon_next/assessment_document.rs` 保留词义元数据。A1 学生面对 B2 词义和另一条依赖语境的含义，自动单选和原形拼写均为 0 题 | 先做题源授权和资格校验。保留完整词典证据用于排除干扰项                                                          |
| 词频             | 后台词义默认字符串 0，Rust 允许可选百分数。新版发布内容没有同语料的绝对词频及版本，旧词库的 0～100 字段不能证明可比          | 不将词义百分数直接作跨词排序。本轮使用中性档、词表顺序和等待时间。只有来源可比时才能使用频率归一化结果          |
| 词形、搭配与音频 | 20 词混合样本含 4 个正式发布的合成词条、16 个自定义条目。4 个词条有发音文本，无正式音频，样本没有结构或音频覆盖率代表性      | 验证带音标的拼写提示及无提示作答。没有调用外部语音、AI 翻译或 OSS。结构片段听写、跟读与正式音源能力属于后续阶段 |
| 来源和权限       | 自定义词由原词表及条目身份限定。指定释义、发布与成员关系由原有来源校验和新范围筛选共同限制                                   | 同一词义的辨义与拼写保持不同身份，重新确认来源时分别匹配。旧任务沿用旧逻辑                                      |

### 性能对照

`cargo test --test learning_runs_handler skill_supply_baseline -- --ignored --nocapture` 使用 20、200、1000 个不同的自定义词，每词一个中文释义，均为 B1/AmE 拼写。表内为首次预览、同输入再次预览、开练至问题页第一次回读的毫秒数。SQL 列为三次调用各自捕获的 SQLx 查询事件数。测试时另有回归套件和编译运行，以下为单次调试构建的对照数据，不代表线上 p95 或交付 SLA。

| 样本 | mastery_v1        | adaptive_v1       | skill_v1          | 新模式 SQL 次数 | 新模式主练 |
| ---- | ----------------- | ----------------- | ----------------- | --------------- | ---------- |
| 20   | 95 / 61 / 120     | 68 / 90 / 135     | 76 / 67 / 119     | 30 / 30 / 89    | 20         |
| 200  | 357 / 348 / 130   | 316 / 305 / 164   | 314 / 300 / 139   | 30 / 30 / 89    | 20         |
| 1000 | 6739 / 7859 / 222 | 7932 / 7549 / 472 | 7221 / 6707 / 243 | 30 / 30 / 89    | 20         |

两种旧模式的 SQL 次数分别稳定为 28 / 28 / 85、29 / 29 / 86。旧自适应主练量随词数增长到 200 和 1000。班级基线保持旧五题型路径，三档同类样本建班、预览并发布合计 148 / 137 / 277 毫秒，首次取题 53 / 48 / 56 毫秒，查询事件为 55+14 / 55+14 / 58+14。大词表预览仍受全量拼写消歧计算影响，需在扩大使用范围前单独评估性能。

### 页面与数据库回读

1. 内置浏览器从词表选择单选和拼写，预览 20 个考点、20 道题，分为 2 道单选和 10+8 道拼写。刷新首题后选项与顺序一致，完成三题后刷新从第 4 题恢复。主练答对 16、答错 4。完成 4 道补练后首答仍为 16/20，覆盖 20/20，数据库 20 条主答证据、4 条正确补练和 1 条完成记录。再练薄弱词仅出现这 4 个目标。
2. 创建 7 天的每日任务，每日 4 题。第 3 题主动取音标后答对，页面记录 3/4 正确、2/4 独立正确。补练首个错误时隐藏原题答案，剩余提示题因间隔不够显示稍后继续。打卡详情显示 4/4，其他入口的练习未挤入当日任务。单词进度能区分待巩固的辨义能力。
3. 长期单词表仅 1 个可练考点，按 1 题开练，未用提示答对后汇总为 1/1。复习间隔和业务日边界使用独占测试库的可控时钟验证，未修改设备时间。
4. 独占数据库额外运行 20 题的固定案例，16 道独立正确、1 道提示正确、3 道错误，补练通过 4 道。回读主练 20、可判 20、正确 17、独立正确 16，打卡 20/20，奖励合格单元按原政策在 10 个截断，数据库断言恰有一笔 5 币结算。浏览器使用的独立本地服务未启用实际发币政策。

5. 第二批从同一词表选出前一批未覆盖的 4 项能力。浏览器重新载入已答一题的进度，从第 2 题继续，完成后主练 4/4、独立正确 4/4，考点覆盖保持 20/20。再次预览显示 0 题并禁止开始。每日任务重新确认了 24 项能力，原 4/4 的作答和 3 道首答正确得以保留。

6. 前端对齐任务详情新版后，再次登录检查每日 4/4、独立答对 2/4、补练通过 1/2，查看长期任务确认 1/1 与 3 天后复习。混合题型全部覆盖且无到期项时预览为零，禁止重复开练。隔离账号已退出，临时数据库、Redis、匿名卷和服务端口均已复核无残留，未使用 OSS。

### 本轮检查

| 验证对象        | 结果                                                                                                                                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rust 主练与补练 | 去重统计 282 项通过，含 273 个集成用例、8 个单元用例与单独执行的 1 个规模用例。受影响套件覆盖个人任务、题库、记忆、奖励、迁移、跨日、并发、来源撤回、旧能力头、指定空选、未确认与提示。来源变化后单独补测两道题中的第二题失效，仅补一题 |
| Rust 工具       | 格式、定向 Clippy、SQLx 元数据检查和 OpenAPI 导出。生成的 spec 与前端严格校验快照 SHA-256 一致，为 `56481c6811bf7c8d4054e5b1b1cde2e7e69cd7316ac03644955f3972eb9c3e01`                                                                   |
| Web             | 7 个受影响测试文件共 317 项通过，包含合入任务详情新版布局后的个人和班级显示。受影响文件 ESLint、Prettier、8 包类型检查及生产构建通过                                                                                                    |
| API 客户端      | 46 个测试文件共 982 项通过。2 个新端点已登记，7 个现有 schema 有增量变化，既有 DTO 没有新增必填字段                                                                                                                                     |
| 独立测试        | 另运行 20、200、1000 词的规模对照。未执行已有的 5 万候选性能、旧单选延时、自然词库审计及两项需要额外语料的多选回放。无需真实 Azure 或 OSS 生成                                                                                          |

### 实施对照与边界

- 阶段 0 使用现有发布辅助工具、单选词典样本、自定义词和班级来源，补充同一题面不能重复证明辨义、A1 学生的超纲及语境排除、旧端隔离等案例。形变、带录音的结构题和翻译仍由阶段 6～7 各自验收。未对线上全库进行缺失率统计。
- 阶段 1～2 的身份和分组集中在 `skills/{eligibility,inventory,frequency,schedule}.rs`。同一词义用原有稳定身份分辨，单项能力附加类型。复用原发布文档中的具体词形、词义和结构关系，按学生档位检查已启用形式。未启用题型的材料不占本次题量。预览与开练都重新检查授权，不复用旧版预览缓存。日后接入可比词频时需把经过版本核验的计数传给资格计算。
- 阶段 3～4 的存储职责集中在 `skills/store.rs`，请求及回执使用既有计划、开练与作答事务。补练的两个新端点在 `skills/remedies.rs`。采用原有按用户、周期、题位的索引及新增主键、唯一约束。对当前 API 关闭新建后，原记录仍可访问。没有部署或按线上用户放量。
- 阶段 5 只扩大新练习的能力记录。主答与补练分离，补练按原授权材料出题，单选重新打乱选项与 ID。到期单选另行尝试更换干扰项，缺少不同题面时不增加独立成功次数，并暂缓再次验证，重新确认来源后可再试。相同单词在本批第二次出现时保守记为已见，可能低估独立答对数。
- 本轮沿用既有来源失效策略。不可继续时保留已答记录，支持明确重新确认来源，重新开练只用当前获准的目标补足未答份额，无法等量补足时保留部分记录，不自动结算。没有在作答途中静默覆盖已发题目。若用户必须更换口音或等级，重新按新设置建单，旧任务保留原快照。
- 浏览器重开已答 1 题的第二批时，另一标签恢复到相同的第 2 题、相同选项顺序。为检验到期页面，只在隔离库把长期任务的一个考点调为昨天首次练习、今天到期。重新登录、完成复习后跨天确认从 0/1 变为 1/1，下次复习为 3 天后。此项未使用两台物理设备，也没有自然等待多个学习日。

## 一、交付顺序与投入

按一名熟悉三仓的全栈工程师估算，单位为人日，含编码、定向测试、阶段联调和修正。假设本地隔离环境可用、示范音和内容可复用。涉及两个仓库时分别审查。表中编号代表交付批次。

| 阶段 | 用户可验证的交付物                                           | 依赖                  | 人日 |
| ---- | ------------------------------------------------------------ | --------------------- | ---: |
| 0    | 现状样本、兼容基线、题源缺口及可比的词频口径                 | 已确认方案            |  2–3 |
| 1    | 同词多义、变形和结构都能被识别，预览能说明为何缺题           | 0                     |  4–6 |
| 2    | 可重复计算的选题、同题型分组、优先复习和限量规则             | 1                     |  4–6 |
| 3    | 可迁移的数据结构、版本协商、新旧端隔离                       | 0、1，可与 2 分开推进 |  5–8 |
| 4    | 真实词表用单选和原形拼写完成预览、开练、续练和成绩回读       | 2、3                  |  6–9 |
| 5    | 个人每日与长期任务、补练、分能力复习、奖励和打卡闭环         | 4                     |  5–8 |
| 6    | 正式语境单选、两类多选、自定义选择、变形拼写、结构填空及翻译 | 1、3，集成依赖 4、5   |  6–9 |
| 7    | 结构与变形跟读、听写、录音失败恢复和六题型混练               | 1、3，集成依赖 4、5   | 7–11 |
| 8    | 班级预检、冻结、学生答题、教师报告和作业补练                 | 5、6、7               | 6–10 |
| 9    | 混合版本验收、灰度、回退演练和学习效果对照                   | 8                     |  3–5 |

- **预计合计 48–75 人日**。第 4 阶段累计 21–32 人日可内部走通最小链路，第 5 阶段累计 26–40 人日可试用个人两题型完整流程，第 7 阶段累计 39–60 人日可试用个人六题型。各阶段估算相加，不将并行人日当成日历工期。
- 关键路径为 0 → 1 → 2 与 3 汇合 → 4 → 5 → 6 与 7 汇合 → 8 → 9。6、7 可先各自做题源和判分测试，统一由一个集成人维护共享 DTO、生成物及答题入口。
- 不含大批量补录、语料加工、外部服务采购或审批时间。次日和第 7 天的观察需真实时间，可从个人试用开始。阶段 0 和 4 结束后按数据缺口、查询成本和设备兼容结果重估。
- 一个阶段交付一个可验收结果。阶段 3、4、5、6、7、8 都可能产生配对 PR，按接口、实现、接入顺序拆分。此文不授予提交、推送、发包、合并或部署权限。

## 二、规划时的主线盘点和文件边界

| 仓库        | 核对版本                                   | 已有能力与缺口                                                                                                                                                      |
| ----------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tsz`       | `36a9806e21d9bd9ab32f7fb89634bd93da21073f` | 词表直练启用 `adaptive_v1`，普通计划优先 `mastery_v1`。已有五题型 UI、词表进度、班级任务及严格运行时校验。新增版本分支、小组、听写及能力明细                        |
| `tsz-rust`  | `e05bbbb9610e089b864e0ff7526e99fe71c9255b` | 直练每词优选一义，首轮打乱，2～4 轮。计划按到期日取不同词条，补练会扩大原批次。语境单选只有回放入口。班级有独立的目标、答题及报告表                                 |
| `tsz-admin` | `a5b11fafd79139ed1bac46ce10b5621260c2484c` | 已有词义等级、频率、语境及语法结构编辑，锁定 `@nyaapet/tsz-frontend-core` 0.3.11，和本次 Web 仓包版本一致。仅当现有编辑、发布或资产标记无法表达目标时才增加后台改动 |

Rust `docs/openapi.json` 的 SHA-256 为 `6c509bb38496cc1fce97b1656024d882f0a71d4d96277b26ab8691ecfd7e20ef`。Web 的 `packages/api-client/src/admin-word-v3.runtime-schema.json` 中 `_source_sha256` 与之相同。基线从远端主线 Git 对象读取，未使用旧 checkout 的未提交 Rust 文档。

### 文件索引

表中和后文的前缀均从对应仓库根目录解析。花括号表示同目录下的具体文件。标有“新增”的路径是拟创建项。

| 前缀    | 目录与现有文件                                                                                                                                                                                                    | 职责                                                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| L       | Rust `src/learning_tasks/` 下的 `question.rs`、`question/structured/{catalogue,selection}.rs`、`service.rs`、`repository.rs`                                                                                      | 复用来源校验、答案快照、词形和词义映射                                                                                                       |
| P       | Rust `src/learning_tasks/plans/` 下的 `mod.rs`、`dto.rs`、`handler.rs`、`adaptive_pool.rs`、`mixed_questions.rs`、`runs.rs`、`readiness.rs`、`preview_cache.rs`、`source_refresh.rs`、`queries.rs`、`check_in.rs` | 版本分流、预览、开练、轮次和过期处理                                                                                                         |
| S       | Rust 新增 `src/learning_tasks/skills/`，在 `L/mod.rs` 声明模块                                                                                                                                                    | 纯规则、存储及新版本适配，按下文各任务拆文件，旧 `L/adaptive.rs` 和 `L/mastery.rs` 保留原行为                                                |
| Q       | Rust `src/question_bank/` 下的 `handler.rs`、`dto.rs`、`learning.rs`、`source.rs`、`algorithm.rs`、`list_choices.rs`、`semantics.rs`                                                                              | 复用能力协商、选义、语义排除、分层抽选、冻结                                                                                                 |
| C       | Rust `src/teacher_classes/` 下的 `handler.rs`、`model.rs`、`sources.rs`、`publish.rs`、`practice.rs`、`translation.rs`、`reports.rs`                                                                              | 保留班级授权、分学生设置出题和固定发布快照                                                                                                   |
| T       | Rust `tests/`                                                                                                                                                                                                     | 用原有集成测试目标挂载新增模块，避免新增独立测试入口                                                                                         |
| A、Y    | Web `packages/api-client/src/`、`packages/types/src/`                                                                                                                                                             | `learning-capabilities.ts` 在 A。两边分别维护 `learning-plans.ts`、`learning-tasks.ts`、`teacher-classes.ts`、`wordlists.ts`。请求与类型分离 |
| W、F、B | Web `apps/web/src/features/task/components/`、`apps/web/src/features/practice/`、`apps/web/src/features/class/components/`                                                                                        | 计划与练习容器、可共享题面与录音、班级入口。复用 `F/components/PracticeStage.tsx`，不另建一套练习首页                                        |

### 全局约束

- 新练习建议标识 `skill_v1`。旧 `legacy_v1`、`coverage_v1`、`mastery_v1`、`adaptive_v1`，已有作答、手写输入和历史班级作业继续走原路径。新策略只对允许的用户和新建练习生效。不得批量重算旧掌握度。
- 每批个人主练 1～20 题，按实际可练数确认。复习默认约 60%，每组同题型最多 10 题。同词通常最多 2 题，仅单词条翻译专项可到 3 个不同句子。每日按上海时间 04:00 换日。班级沿用教师总量，分批只影响展示。
- 按授权和发布版本过滤，再看词义、释义、例句等级及词形开关。未选或超纲的真实词义也要参与歧义排查。没有可信唯一答案、明确标记或正式音频时返回原因。
- 选题、计分和结算均在 Rust。Web 发送意图、展示回执，不下载未作答题的正确答案。JSON 保持 `snake_case`，本地 state 和 props 用 `camelCase`。文字使用已有国际化目录和设计变量。
- 复用原权限与失效检查。个人跨词表记忆仅更新现有合格拼写路径，私有练习、班级专属材料不得流入公共题源。不得新增无权限的跨表检索、音频签名或外部评审。

### 五个必须覆盖的风险

1. 同一词义多种题型、多选关联多个词义或补练多次，完成、金币和打卡仍只按原规则结算。见 3.1、5.3。
2. 旧版 Web 已声明全部旧能力，可能绕过 `Q/learning.rs` 的快速放行分支。列表、首页、直接访问、旧客户端继续旧题均须验证。见 3.2。
3. 其他真实含义被等级或教师范围过滤后，可能被误当成错项。见 1.2、6.1。
4. 第 10 题答错、跨日重试和两端同时提交不能改变主练分母，也不能重复推进能力。见 4.2、5.1、5.2。
5. 发布资格撤回、迟到录音或评审、教师移除成员后，旧请求不得覆盖新题、暴露答案或扣分。见 4.3、6.3、7.2、8.2。

## 三、执行与验收约定

下文每项的第一条是要新增的回归用例和核心断言，均为设计中的测试，尚未运行。纯规则测试放在对应 Rust 模块，集成用例名称加 `skill_` 前缀。每项依次执行下列步骤。

- [ ] 写测试，在对应目标中定向运行，先观察缺少能力或业务断言失败。数据库连接、依赖和缓存错误先排除，不能当作预期失败。
- [ ] 实现该项接口与最小改动，重复同一命令至用例通过。已有能力先保留通过用例作为兼容基线。
- [ ] 执行所在阶段的退出检查，记录测试数量、失败或未验证项。若触及契约，同步本阶段两端再联调。获准提交时每项形成可独立审阅的变更，使用原生 hooks。

以下缩写用于下方任务。Rust 命令在 `tsz-rust` 根目录执行，前端在 `tsz` 根目录执行。先根据两仓 `.agents/skills/dev-env/SKILL.md` 核实独占 PostgreSQL、Redis、端口、凭据和服务版本，禁止以启动服务探测未知库。

| 检查 | 命令和通过判据                                                                                                                            |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| R    | `cargo test --lib learning_tasks::skills`。纯规则预期全部通过，每个目标断言实际执行                                                       |
| I    | `cargo test --test learning_runs_handler skill_`。新增 `T/learning_plans/skills.rs` 从 `T/learning_plans/mod.rs` 引入。兼容回归去掉过滤器 |
| Q    | `cargo test --test question_bank_handler skill_`。新增 `T/question_bank_handler/skills.rs` 从 `T/question_bank_handler.rs` 引入           |
| W    | `pnpm --filter @tsz/web test LearningPlanCreator LearningTasks SkillPractice`，按阶段追加下文文件名。单个文件也可直接传给同一命令         |
| K    | `pnpm --filter @tsz/api-client test`、`pnpm typecheck`。检查新旧响应、错误体、序列化和运行时校验                                          |
| 验收 | 命令退出成功、目标用例数大于零且无目标被过滤。涉及存储的用例重开事务断言，页面操作刷新回读。纯文档阶段只做引用、格式和逻辑检查            |

## 四、阶段任务

以下保留规划时的接口名和样例。勾选表示已按原项核对。标注「按本轮范围实施」的条目存在文件拆分、样例、技术路径或题型范围调整，以前文实施记录和实际代码为准。阶段 7.1 的个人听写进展见文末，其余工作留待后续。

### 阶段 0 · 冻结现状和验证数据前提

#### 0.1 建一组能同时证明新旧行为的样本

- **按前述调整实施** 在 `T/learning_plans/skills.rs` 和 `T/question_bank_handler/skills.rs` 引用 `T/wordlists_support/next.rs`、`T/wordlists_support/classroom.rs`。样本含多义 bank、center 的两个同形变化、look after、自定义 riverbank、三种干扰项不足情形、被撤回词条、不同口音音频和 A2/B1/B2 等级组合。所有 ID 由独占 fixture 分配。
- [x] 保留旧行为用例 `skill_legacy_modes_unchanged`，断言 `assert_eq!(legacy_modes, ["mastery_v1", "adaptive_v1"])`，覆盖完整旧客户端请求头。保存旧预览、练习、答题和班级响应的最小脱敏样本到 `A/learning-plans.contract.test.ts`、`A/teacher-classes.test.ts`。先跑 I、Q、K。
- [x] 记录同一批样本在两种个人模式及班级模式下的词数、可用词义、题型缺口、查询数、预览和首题耗时。分别测小词表、200 词、当前允许的大词表、冷缓存与热缓存，保留相同数据生成参数。

#### 0.2 定词频和音频的可用边界

- [x] 沿 Rust `src/lexicon_next/{model,assessment_document,sentence_model}.rs`、`src/lexicon/published.rs`、`src/follow_along/source.rs`、`L/audio.rs` 核对语种、词义等级、频率含义、词形标记、结构片段偏移与正式音频引用。复核后台 `apps/admin/src/features/lexicon-next/{MeaningsStep,DefinitionRows,FormsStep}.tsx` 的实际保存与发布。
- [x] 在此记录补一张数据表，列每种字段的来源、版本、单位、排序方向、缺失率和可用条件。当前已确认词义频率为可选字符串，格式校验不能证明跨词可比。若单词频率、词义占比或语料版本无法核实，采用中性档并明确列为未启用。不要将百分比直接当跨词排名。
- [x] 核对 `docs/frontend-integration.md`、`docs/openapi.json`、Web 快照和 Admin 锁文件。确认是否真需额外字段。缺少词频不阻塞练习主流程，缺少可定位片段或合格示范音只阻塞对应题型。涉及新语料导入或大批配音时另列成本和授权。

**退出条件**　旧模式有稳定样本，缺题能够区分数据缺失和算法排除，已确定阶段 1 的可用输入与阶段 7 的音频范围。

### 阶段 1 · 统一考点和题源资格

#### 1.1 生成完整考点清单

- **按前述调整实施** R 用例 `same_spelling_does_not_erase_distinct_forms`，断言 `assert_eq!((form_goals, identical_audio_prompts), (2, 1))`。`unselected_sense_remains_a_conflict` 断言 `assert!(!wrong_options.contains(&other_true_sense))`。
- **按前述调整实施** 新增 `S/{mod,model,inventory}.rs`。定义 `GoalKey` 的词形、词义、指定结构、自定义四类身份。平台键含词条、词性和对应稳定 ID，显式指定的搭配关联词义和结构。自定义键含词表、条目、内容版本。定义 `Skill` 为发音、辨义、听写、主动拼写、运用。`SkillKind` 包含六种题型，单选与多选共享辨义能力。
- **按前述调整实施** 实现 `inventory(sources: &[LearningSource], custom: &[Candidate], ctx: &LearningContext, scope: &Scope) -> Result<Inventory, AppError>`。`Scope` 记录允许题型、教师所选释义和版本。`Inventory` 分开存可练目标、完整的真实含义集合、排除原因。引用准确的发布 ID 和材料 ID。已有 `Candidate` 用作可复用题面材料，不能先调用 `P/adaptive_pool.rs` 每词选一义而提前丢失考点。
- **按前述调整实施** 实现 `frequency(input: &FrequencyInput) -> FrequencyBand`，在 `S/frequency.rs` 按可比来源分层，排序方向归一，缺数据保留中性档。单词频率乘已确认的词义占比时，构造输入 A（1000、20%）和 B（100、90%），对应 200 与 90，测试 `assert!(frequency(&a) > frequency(&b))`。未知单位不得参加乘法。

#### 1.2 所有入口共用同一道资格检查

- **按前述调整实施** R、Q 用例 `skill_level_gate_applies_to_all_kinds`，B1 学生遇到 B2 词义配 A2 释义时，`assert_eq!(eligible_kinds.len(), 0)`。`skill_scope_empty_is_not_all` 覆盖未指定、显式空选和指定单义。自定义免平台 CEFR，但拒绝反向语言、泄露和越权。
- **按前述调整实施** 新增 `S/eligibility.rs`，实现 `eligible(goal: &Goal, kind: SkillKind, ctx: &LearningContext) -> Result<(), Exclusion>`。先校验发布、成员、词形开关与档位，再逐层限制等级与语境。依赖语境的词义仅允许合格例句辨义、翻译及有明确目标的结构跟读。词形独立资格必须有允许的关联词义。
- **按前述调整实施** 读取 `Q/list_choices.rs` 的指定释义并让所有新题型遵守范围。预览提供 `missing_level`、`missing_audio`、`ambiguous_answer`、`insufficient_distractors`、`missing_example`、`missing_target_span` 等原因。不可见来源只返回可公开的汇总，不能泄露被撤回内容。

**退出条件**　同一输入多次得到相同考点和原因，词形不因拼写相同被吞掉，换材料不增加考点。旧模式同一测试输入结果保持不变。

### 阶段 2 · 实现可独立测试的调度器

#### 2.1 分配新学和复习名额

- [x] 在 `S/schedule.rs` 添加表驱动测试，输入为目标数、可用复习数、可用新学数，返回复习数和新学数。`assert_eq!(allocate(20, 6, 40, true), (6, 14))`、`assert_eq!(allocate(20, 20, 20, true), (12, 8))`、`assert_eq!(allocate(20, 0, 16, true), (0, 16))`。当目标为 1 且两侧都有内容时连续两批为 `(1, 0)` 和 `(0, 1)`。
- [x] 实现 `allocate(n: usize, due: usize, fresh: usize, due_first: bool) -> (usize, usize)`、`select_batch(input: &BatchInput) -> BatchPlan`。`BatchInput` 包含考点、各能力记录、可用材料、上批题型、目标数、业务日和固定种子。`BatchPlan` 返回题位、目标关联、复习或新学、顺序、组号、题型和缺口。
- [x] 先按到期日、上次未独立完成、词频排序复习。新学优先未覆盖词条，保留一个等待最久的合格位，余下按词频、原词表位置和稳定 ID。每批先覆盖不同词，再补同词其他考点。硬限制优先，配额不足双向回填，再考虑未测能力。全部提前加练要明确标记，不推进间隔。

#### 2.2 分组和防止提前给出答案

- **按前述调整实施** R 用例 `group_boundaries_and_no_leak`，单选专项 `assert_eq!(group_sizes, [10, 1])`，并覆盖 1、9、10、20 题。`duplicate_word_cap` 验证同词最多 2 个主练题位，单词条翻译专项最多 3 个不同句子。`rare_kind_is_not_starved` 验证上批未练的稀缺题型可被选中。
- **按前述调整实施** 新增 `S/grouping.rs`，实现 `order_slots(plan: BatchPlan, input: &BatchInput) -> BatchPlan`。复习先测待验证能力，拼写、翻译、听写靠前，跟读靠后。新学按跟读、单选、听写、多选、拼写、翻译轮转，结构跟读早于变形。借用 `P/mixed_questions.rs` 保留稀缺题位的匹配思想，按当前已选题型和能力缺口分配，教师最低配额优先。
- [x] 对同词和答案暴露关系标注冲突。优先移动独立回忆题，其次换词或延期。新学允许先示范后练习，但标为已见答案。组内同词尽量隔 3 道其他词，跳过空组，相邻同类合并不超过 10。只选一种时绝不偷偷切换题型。R、I 对照产品稿 6+14 样本，验证主练题位不重复、同一计划恢复不重排。

**退出条件**　调度无数据库、系统时钟或随机全局状态依赖。给定相同输入与种子，预览、开练和恢复顺序可解释。候选耗尽时返回实际数量，零题不可开始。

### 阶段 3 · 建立隔离的新版本、存储和契约

#### 3.1 数据模型与安全迁移

- [x] 在 `T/learning_tasks_schema.rs` 新增 `skill_schema_preserves_legacy_and_guards_down`。空库与含旧四种模式、非空历史答案的隔离库分别执行 up → down → up，断言 `assert_eq!(legacy_after, legacy_before)`。有新策略数据时 down 拒绝，确认无部分删除。
- **按前述调整实施** Rust 新增成对迁移 `migrations/<新时间戳>_skill_practice.up.sql` 和对应 `.down.sql`。以生成时主线最新迁移之后的唯一编号命名。核对 `20261018130000_learning_coverage`、`20261030050000_mastery_practice`、`20261206150000_structured_practice`、`20261218090000_adaptive_wordlist`。新增 `skill_v1` 的 generation_policy、practice_mode 和计划级 `skill_mixed_v1` 类型，更新任务、轮次、完成、日期与策略组合约束、`check_learning_run_policy`、`check_learning_practice_answer`。新主练 target_count 为 1～20，旧限制不变。
- **按前述调整实施** 新增 `S/store.rs` 与 `S/snapshot.rs`，实现 `freeze_batch(tx: &mut Tx<'_>, cycle: Uuid, plan: &BatchPlan) -> Result<Uuid, AppError>`。复用 `learning_tasks → learning_cycles → learning_cycle_units → learning_runs → learning_questions → learning_answers`。以主练题位关联一个主要单元，多义映射用关联记录。禁止为跨题型复用而去掉现有唯一索引。

| 计划新增结构                                          | 身份与字段                                                                                        | 必须维持的关系                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `learning_skill_plans`                                | 每任务一行，入口、允许题型、策略参数版本、直练续练键                                              | 新计划独有，入口和版本纳入去重                                                   |
| `learning_skill_goals`                                | `(cycle_id, goal_key)` 唯一，记录发布与材料引用、词表成员身份、可练能力、首次等待时间、覆盖与失效 | 一轮范围冻结。考点能力状态和题面版本分开保存                                     |
| `learning_skill_slots` 与 `learning_skill_slot_goals` | 题目 ID、组号、主练位置、题型、能力、材料指纹、是否已见答案、原奖励键，以及多义关联               | 一个题位一个主练计数，可对应多个考点。每题最多一个原奖励键                       |
| `learning_skill_evidence` 与 `learning_skill_states`  | 证据按作答、目标和能力去重。状态按用户、范围、稳定考点、能力和语言档位唯一                        | 记录是否可判、是否独立、连续成功、上次成功日、到期日和版本。换发布后校验内容签名 |
| `learning_skill_remedies`                             | 归属主练题、序号 1～2、题面、回执、状态、请求键、可用时间                                         | 补练另存，不在已完成的主练追加问题。班级在阶段 8 增加受约束的独立父关系          |

- **按前述调整实施** 为个人模式新增单一的 `SkillKind` 题型枚举，并转换到已有 `PracticeQuestionType` 可以支持的五类，听写以独立分支处理。避免给旧模式所有穷举匹配增加隐式拼写回退。新策略的 `unit_key` 只承担周期内单元身份，按考点和能力区分，每题绑定一个现有 `cycle_unit_id`。同一单元重复作答遵守 `is_repeat` 和 `practice_kind` 约束。额外关联词义的覆盖由目标表维护。奖励和词表展示均使用保存的原始业务身份，不能直接把扩展键送入旧奖励 SQL。
- **按前述调整实施** 给待复习查询建立用户、范围、到期日索引，批次位置、重复提交、补练序号和证据使用唯一约束。检查删除账号、任务归档、私有批次清理及外键级联。迁移新增结构保持可空或独立，旧行无需回填。`cargo test --test learning_tasks_schema` 后核查 SQLx 离线元数据。

#### 3.2 先兼容，再开放新能力

- [x] 在 `T/learning_runs_handler.rs`、`A/learning-plans.contract.test.ts` 和 `A/learning-tasks.contract.test.ts` 覆盖缺头、旧头全开、未知能力、灰度外账号、新旧列表混合。`expect(oldResponse).not.toHaveProperty("skill_progress")`。旧端直接打开有权但不支持的新练习返回 409，越权不能借此判断资源存在。
- **按前述调整实施** 在 `Q/{handler,learning}.rs` 和 `A/learning-capabilities.ts` 扩展 `X-TSZ-Learning-Capabilities`，新 token 为 `skill-practice-v1`。加入 `supports_skills(headers: &HeaderMap) -> bool`。先检查新策略访问，再允许现有快速返回。响应保持 `Vary`，缓存按用户和能力隔离。后端分开控制读存量与建新单，默认关闭新建。确认 `P/queries.rs` 与 `P/queries/batch.rs` 的批量查询在分页前过滤不支持的版本。旧 `/me/learning-tasks` 路由同样隔离，禁止通过旧入口绕过建单开关。
- [x] 修改 `P/{dto,handler,mod}.rs`、`L/{dto,handler}.rs`、`src/openapi.rs`、`Y/{learning-plans,learning-tasks}.ts`、`A/{learning-plans,learning-tasks}.ts`。新字段按能力与实际版本返回，未使用时省略。`LearningPlanMode`、请求联合、回执和运行时根类型同步。旧列表、featured、汇总不输出旧校验器无法解析的新模式。新 Web 遇旧 API 则维持旧入口，不在写请求失败后自动改模式重发。
- [x] 阶段 3 只验证协商与序列化，未连通的能力不在生产宣告。按第六节同步并跑 I、K。新增字段和端点在其实现阶段才导出，禁止先上线空端点。

**退出条件**　四种旧模式回归通过。空数据可回退，已写入新记录后的有损回退被拒绝。旧客户端不接收未知响应，新客户端仍能接旧 API。

### 阶段 4 · 先走通词表直练的单选与原形拼写

#### 4.1 从预览到开练使用同一批考点

- **按前述调整实施** I 用例 `skill_preview_matches_started_batch`，20 题只有 16 个有效目标时，`assert_eq!((preview_count, run_count), (16, 16))`。覆盖重复创建、两设备同时开始、缓存过期、来源修订、等级改变与无合格题。
- **按前述调整实施** 在 `S/batch.rs` 实现 `prepare_batch(tx: &mut Tx<'_>, auth: &AuthUser, input: &PreviewLearningPlan) -> Result<BatchPlan, AppError>`。复用 `L/service.rs` 的 `plan_sources`、选择题 `Q/learning.rs` 的 `build_pool` 和 `L/question/structured.rs` 的 `configured_pool`。只接入非语境有效单选和原形拼写。候选构造必须保留阶段 1 的考点身份，预览只证明可成题。
- **按前述调整实施** 修改 `P/{mod,runs,preview_cache,queries,source_refresh}.rs`。候选摘要包含用户、入口、题型、策略版本、词表与发布、班级授权或私有批次、学生设置、证据版本、业务日与到期状态。固定候选顺序，开练重验依赖并冻结实际题面和选项。相同请求键重放同一批，依赖变化返回冲突并重新预览。复用 `preview_fingerprint`，不把客户端数量当可信输入。

#### 4.2 答题、恢复和成绩

- **按前述调整实施** I 用例 `skill_answer_is_atomic_across_devices`，同题并发后 `assert_eq!((answers, completions, accepted_events), (1, 1, 1))`，用单题批次验证。同请求键不同答案冲突。`skill_resume_keeps_frozen_options` 断言刷新后题目 ID、选项 ID 与次序相同。
- **按前述调整实施** 在 `S/answers.rs` 实现 `apply_answer(tx: &mut Tx<'_>, input: &SkillAnswer) -> Result<SkillReceipt, AppError>`。接入 `L/service/answers.rs` 的事务与请求去重，使用现有按 ID 和精确拼写判分。新模式走专属状态分支，禁用旧 `mastery::retry` 和 `adaptive::record`。保存首答、提示和是否可判，按实际主练数量一次结算。
- **按前述调整实施** `L/repository.rs`、`L/presentation.rs` 仅返回本题所需字段。`P/queries/batch.rs` 与 `L/progress.rs` 区分主练覆盖、可判定分母、独立成功、补练和待确认，分母为 0 显示暂无可判结果。不得把未评测落成普通错题。现有 `learning_answers.is_correct` 不能表示未知，新增证据区分 `graded` 和 `independent`，所有新模式聚合以证据为准。打卡和金币对新模式的写入在 5.3 通过前保持关闭，新建只向隔离测试账号开放。

#### 4.3 Web 最小链路

- **按前述调整实施** 新增 `W/SkillPractice.test.tsx`，扩充 `W/{LearningPlanCreator,LearningTasks}.test.tsx`。验证 `expect(progress).toHaveTextContent("16/16")`、预览过期重取、双击只提交一次、断线恢复和旧任务不切模式。
- **按前述调整实施** 修改 `W/{LearningPlanCreator,PracticeReadinessPreview,LearningTasks,LearningProgressBar}.tsx`、`F/useOpenPracticeRun.ts`。新增 `W/SkillPractice.tsx` 中 `SkillPractice({ run, onRefresh }: SkillPracticeProps): ReactElement`。复用 `W/SingleChoiceQuestion.tsx`、`W/SpellingFeedback.tsx` 与既有拼写输入、软键盘和手写能力。主练预览展示本次题数、考点数量、各题型实际供给和排除原因，短组自动过渡。
- **按前述调整实施** 词表续练按入口、用户、词表成员、设置和版本匹配，直练不挤入人工计划列表。失效时重新鉴权，只在未答题上等量换题，不能接续时保留已答和“部分完成”。同一考点新发布改动答案，按内容签名重验。撤权立刻停止内容、讲解及音频访问。

**退出条件**　I、Q、W、K 通过。内置浏览器连接真实 API，测试选词表 → 预览 → 开练 → 一对一错 → 刷新 → 换端续练 → 查看首答结果。回读数据库确认仅一份批次和完成记录。这是内部验收样板，暂不切换用户默认模式。

### 阶段 5 · 补练、分能力掌握和个人任务

#### 5.1 将补练移出主练计数

- **按前述调整实施** R、I 用例 `skill_retry_budget_and_spacing`，`assert_eq!(budget(1), 1)`、`assert_eq!(budget(9), 5)`、`assert_eq!(budget(20), 10)`。第 10 题答错时本组仍为 10，主练结束后才补。全错时先覆盖不同错题，原题最多两次。没有可穿插材料时第 599 秒不可重试，第 600 秒可重试。
- **按前述调整实施** 新增 `S/remedies.rs`，实现 `budget(main: usize) -> usize` 与 `next_remedy(queue: &[Remedy], now: DateTime<Utc>) -> Option<RemedyId>`。预算为实际主练量一半向上取整且不超过 10。错误优先于提示、未纠正优先、补对即停。距离上一次该目标练习至少 3 道其他词，或距离上次反馈至少 10 分钟。计时用服务端时间。无法立即补练时允许直接结束，转入到期复习。
- **按前述调整实施** 使用 `S/store.rs` 的独立补练行，按原题同能力、同难度换等价材料。校验原资源和当前权限。请求绑定用户、原批次和尝试序号，唯一键阻止双端重复发题。补练不能重开已完成主练或增加 `target_count`。新接口见第五节。新增 `W/RemedyPractice.tsx` 和同名测试，显示剩余补练与稍后再练入口。

#### 5.2 记录跨天独立成功

- **按前述调整实施** R 用例 `skill_interval_evidence_is_independent`，覆盖上海 03:59 与 04:00、同日重做、借助提示、已看答案、目标换版本、明确失败和无结论。`assert_eq!(intervals, [1, 3, 7, 14, 30])`。选择题换序指纹相同，两条有效证据不能判掌握，3 个不同题面、覆盖至少 2 个业务日才可通过。
- [x] 新增 `S/mastery.rs`，实现 `advance(previous: &SkillState, event: &Evidence, day: NaiveDate) -> SkillState`。首次成功隔 1 天，到期且跨天再次独立成功后确认，后续间隔 3、7、14、30 天，30 天封顶。明确失败只重置对应能力，次日验证。提示正确只安排验证，提前答对、补练、技术未确认不升级。
- **按前述调整实施** 选择题按标准化题干、上下文、实际正误释义集合计算材料指纹，忽略位置和随机 ID。未满 3 次且仍有新材料时隔 1 天复查，无合格新材料则显示验证缺口。跟读、听写、辨义、拼写、运用五类状态互不代替。多选更新策略由 6.1 接入。
- **按前述调整实施** `P/{queries,source_refresh,mod}.rs` 存本轮清单与分母。新增内容下轮生效，题型取消、降级和失效项需要明确显示。允许恢复原设置或显式结束未完成轮次再新建。`L/progress.rs` 配合 `apps/web/src/features/wordlist/components/{WordProgress,WordProgressPage}.tsx` 显示词条、考点、能力三个维度，不能自动把另一个任务标为已答。

#### 5.3 接入每日、长期、打卡与奖励

- [x] I 增加 `skill_task_all_wrong_does_not_grow` 与 `skill_partial_and_waiting_are_not_completed`。20 题中独立正确 16、错误 3、提示正确 1，补练 4 次后断言 `assert_eq!((main, graded, right, independent, remedies), (20, 20, 17, 16, 4))`。16 道短批实际做完按 16 完成，零题不建批，开练后失效无法补齐不得补发完成。
- [x] `L/rewards.rs` 当前统计 `DISTINCT q.unit_key`，新模式改用保存的原奖励键。按模式显式分支，旧记录仍按原键去重，新槽位缺奖励身份时不能回退到扩展键。按原词条、词性、词义或自定义身份去重，同一词义多个题位不多奖，多义题只取主要目标的一份资格。不能确证归属的题位不合并出虚假身份。补练、翻译改写和私有测试不创设奖励资格。在 `P/check_in.rs` 与新的 `migrations/<新时间戳>_skill_check_ins.{up,down}.sql` 中覆盖 `20261218100000_student_check_ins` 里 `check_in_personal` 对 `mastery_v1` 和完整批次的特判。新模式从冻结主练题位计算当日进度，验证插入、过期、归档、撤回及既有邀请结算。
- [x] `L/service/answers.rs` 与 `src/learning_memory/{mod,scheduler,review}.rs` 保留旧数据和适用范围。仅现有允许的无提示原形拼写有效首答可更新个人拼写记忆，同一答案最多一次。补练、变形、结构填空、技术失败和直练不应意外写入。个人记忆的 10 分钟冷却与最长 90 天原规则保持独立，合并重复推荐。
- [x] 接入 `W/LearningPlanCreator.tsx`、`W/LearningTasks.tsx`、`apps/web/src/features/student-home/StudentHome.tsx`、`apps/web/src/features/check-ins/CheckIns.tsx`。每日按配置且最多 20，长期按批，下一批继续未覆盖目标，薄弱重练限定原词表有效身份。提示借助、无法判定和未提交均独立可见。

**退出条件**　运行 R、I、W、K，以及 `cargo test --test learning_rewards_handler --test learning_memory_handler --test learning_tasks_handler`。定向运行 `pnpm --filter @tsz/web test RemedyPractice CheckIns`。通过隔离数据构造次日到期状态，不改共享系统时间。真实回读每日、长期、直练三条链路，检查跨日进度、首次有效答案、打卡与奖励各自唯一。此后可对授权试用范围开放个人两题型。

### 阶段 6 · 补齐文字题与翻译

#### 6.1 语境单选和两种多选

- [x] Q 用例 `skill_bank_sentence_has_one_answer`、`skill_four_true_senses_do_not_truncate`、`skill_list_does_not_turn_other_senses_into_wrong`，分别断言 `assert_eq!(correct_count, 1)`、`assert!(all_meanings_question.is_none())`、`assert!(wrong_ids.is_disjoint(&true_ids))`。覆盖例句缺失、同词合法干扰项、超纲真义、3 个错项不足和近义重复。
- [x] 新增 `S/choices.rs`，实现 `resolve_prompt(frame: &FrameEvidence, scope: &Scope) -> Result<ChoiceRoute, Exclusion>`。从 `L/question/structured.rs` 的回放逻辑提取可复用判定，沿 `L/question/structured/selection.rs`、`L/translation/source.rs` 绑定真实例句、词形、词义和高亮范围。正式预览、开练、冻结、恢复、答后讲解均接入，禁止把回放入口当学生接口。
- [x] 中性结构只有 2～3 个互相独立的正解且全部合格时出多选，配 2 个安全错项。不要求各释义标签相同。真义更多、部分超纲或未选时，不能用 `visible_correct_options` 截断制造错误答案，改用唯一语境或排除。指定释义题显式区分 `list_scoped`，只更新该词表的辨义记录。
- [x] 正常单选 1 正 3 错。`Q/{algorithm,list_choices,semantics}.rs` 保留既有冲突和加权抽样，只在例句能排除本词的其他词义时局部放行。依次找同词明确不成立的含义、同表同细分词性、同表同基本词性、授权公共补充。安全性先于数量。`W/SingleChoiceQuestion.tsx` 与多选题面区分结构、例句和指定范围。
- [x] R 用例 `multiselect_tracks_missing_sense_only`。正解 A、B，选 A 时 `assert_eq!((a_delta, b_delta), (Keep, Reset))`。多选了 C 时，A、B 保持原状，C 所属词不降级，记录混淆关系。全对时每个正解各记一次，任务与补练仍各最多一个题位。

#### 6.2 自定义词和词形、结构拼写

- [x] Q、I 覆盖只有 2 个安全错项、同词不同表、条目被编辑或删除、用户中文泄露英文答案、英美变体、同形不同用法。`assert_eq!(custom_sources, [current_list])`。`center` 的过去式应接受 `centered`，不接受原形或未允许的拼写。
- [x] 新增 `S/{custom,spelling}.rs`，实现 `custom_choice(target: &CustomItem, peers: &[CustomItem], seed: Uuid) -> Result<CustomChoice, Exclusion>`、`spelling_prompt(goal: &Goal, ctx: &LearningContext) -> Result<MaskedPrompt, Exclusion>`。自定义选项使用词表条目、成员和内容版本独立校验，禁止伪造平台词条、发布 ID 或公开导出。其他条目变化时也要验证干扰项。仅选单选时不足就少出，混练允许拼写补位。
- [x] 复用 `L/question.rs` 的规范化，分别保存原形、指定变形和结构目标的允许答案。短语判完整边界。答前不返回含正确词形的结构、替代文本或解析。`W/LearningAnswerAudio.tsx` 与现有输入组件区分主动取提示和题干必需音频。题后展示原结构，模拟答案已暴露时不能算独立答对。

#### 6.3 翻译分维度结算

- [x] 扩充 `T/learning_runs_handler/translation.rs` 与 `W/TranslationQuestion.test.tsx`。`assert_eq!((meaning_correct, independent_use, assisted_use), (1, 0, 1))` 验证译意正确、改写后使用目标词。覆盖评审超时、迟到、重复提交及 4 句只能进 3 句。
- [x] 在 `L/translation/{source,mod,steps,review}.rs` 中为新模式区分候选轮换和主练句数。按词条每批最多 3 个不同句子，同时服从普通同词上限。A1/A2 优先直译，B1/B2 通顺，C1/C2 自然意译。仅发一道中文题干，结束后展示可靠英文与全部授权中文译文。`W/TranslationQuestion.tsx` 复用草稿、改写和键盘适配。
- [x] 可靠精确匹配优先，AI 只走已有评审配置、限额及超时。译意与目标用法分列，最多一次提示改写，技术无结论不按错答计。迟到事件必须校验评审身份、当前步骤和是否已结算。

**退出条件**　R、I、Q、W、K 与 `pnpm --filter @tsz/web test TranslationQuestion` 通过。真实页面验证三类词汇、两种多选、例句高亮和翻译恢复。没有可用 AI 时，只能确认精确命中及无结论分支，真实评审列为未验证。

### 阶段 7 · 正式音频、听写和跟读

#### 7.1 音频资格与听写

- [ ] 扩充 `T/learning_runs_handler.rs` 和 `W/LearningAnswerAudio.test.tsx`。`skill_dictation_replay_is_not_a_hint` 断言 `assert!(!hint_seen)`。检查无音频、错误口音、同音异义、结构文本泄露、签名过期、资源替换、付费内容未授权。答前网络响应与页面均不得出现目标答案或可解码的答案文件名。
- [ ] 新增 `S/audio.rs`，定义 `audio_target(goal: &Goal, ctx: &LearningContext, kind: SkillKind) -> Result<AudioTarget, Exclusion>`。`AudioTarget` 独立记录发布、资产、口音、播放内容、作答范围及参考文本。沿 `L/audio.rs` 复用普通授权签名或取流。现有 `practice_audio` 需要专用测试授权，只留给私有批次。正式听写使用独立的题音用途，不能放宽测试接口。校验音频对应具体词形或结构，不能用原形录音冒充变形。听写的正确音频属于题干，不触发拼写提示写入。
- [ ] 新增 `F/components/DictationQuestion.tsx` 和同名测试，接口 `DictationQuestion({ question, onSubmit, onReplay }: DictationProps): ReactElement`。覆盖原形、变形、完整短语、结构挖空。按规范化答案集合判分。提供重播、加载失败恢复和必要消歧提示。无唯一答案或无正式音频则换题。`W/LearningTasks.tsx` 复用输入、IME、提交保护与结果显示。

#### 7.2 结构和变化形式跟读

- [ ] `T/learning_tasks_handler/follow_along.rs` 用例 `skill_follow_grades_only_highlighted_span` 断言 `assert_eq!((playback, expected_reading), ("to center something", "center"))`。短语必须完整且顺序正确，旧题继续按原快照。取消后迟到的旧结果不覆盖当前录音，不重复结算、扣次或发奖。
- [ ] 修改 `src/follow_along/{source,service,dto}.rs`、`L/follow_along.rs`。从只取 base、按 entry 查示范音，扩展为按目标和口音查已发布音源。播放文本与评测范围分离，校验字符偏移、重复出现、跨词边界及口音变体。缺少可靠片段时只允许有独立资格的整词或整短语。保留双路识别、权限、取消、限额及幂等。
- [ ] 扩展 `F/components/{FollowAlongQuestion,FollowAlongRecap}.tsx`、`F/useFollowAlongAttempt.ts` 和 `F/follow-along-recording.ts`，逐题反馈、组末汇总。未确认可重录或转待确认，不按失败降级。拒绝麦克风权限时提供恢复入口，不能让纯跟读悄悄改成其他题型。补练音频与评审走独立父关系，按原授权验证。在本阶段单独增加 `migrations/<新时间戳>_skill_remedy_audio.{up,down}.sql`，补齐 `follow_along_questions` 到补练的可空外键与互斥父约束，已有独立跟读、个人题及班级题分支不变。

**退出条件**　`cargo test --test learning_tasks_handler --test learning_runs_handler`、`pnpm --filter @tsz/web test DictationQuestion WordFollowAlong LearningAnswerAudio follow-along-recording` 和 K 通过。真实后端验证资源归属、授权、恢复及六题型同批切换。无需生成新的 Azure/OSS 样本。未实际验证的录音识别、外部评审或设备环境单列。

### 阶段 8 · 班级作业与教师报告

教师创建每日和长期任务的产品规则、对象范围、预览与分发、前后端接口和验收场景见[教师创建任务方案](../teacher-classes/assignment-design.md)。已确认八项产品规则。另发任务锁定发布时名单，后入班只自动加入班级常规学习。

**2026-12-19 本地实施**　Web 基线 `9ec54bee`，Rust 基线 `4f308983`，均叠加本次工作区改动。Rust OpenAPI 与 Web 运行时快照源 SHA-256 均为 `360b287b4b3729c7c637f08f07f9a2821d4b0b5801bba56ae0eecd82ccc2beab`。v1 与 v2 分开协商，迁移 `20261220110001` 至 `20261220110004` 先于 Web 上线。已有新版分发、首答或补练后保留能读取这些记录的 API 和迁移。对应提交和检查见两仓配套 PR。发布前须核验实际后端版本。

- **组卷及授权**　`C/publish/assignment.rs` 复核成员关系、私密确认、预览版本和幂等键，`C/assignment_pool.rs` 按设置组处理选义、题型最低数量和跨表去重。拼写排除歧义，跟读独立校验本级选义和示范音。未分配的定向任务在列表、总数与详情均不可见。
- **真实联调**　生产构建通过同源代理接本地 Rust、独立 PostgreSQL 16 和 Redis，未启用请求 mock。内置浏览器实测两班 5 条关系、去重 4 人、1 人缺设置，逐班确认私密授权后 3 人接收。单选与拼写共 5 题，每天 3 题，最早结束日为次日。首日完成后刷新仍为今日 3/3、总计 3/5，老师结束后学生保留 60% 且不能继续。
- **点名与反馈**　同一学生跨班两次勾选只收到一份长期作业。同班另一名学生在任务列表、班级数量和班级页均只见整班作业。目标学生 2 题中 1 题答错，先显示间隔提醒，实际等待超过 10 分钟后订正，教师回读仍为完成率 100%、正确率 50%。5 题设最低 6 题被阻止，改 5 题后可定向授权并发布。390 px 表单、班级弹窗和 768 px 报告无横向溢出。
- **验证边界**　页面使用隔离自定义词，六题型同卷、听写授权、跟读最低数、翻译跨日、旧端过滤、失效与补练、迁移和打卡通过后端或契约测试验证。音频为内存测试材料，语音与翻译采用测试回执或本地评审服务，未调用真实 Azure、OSS 或外部翻译服务。未做线上发布、新旧部署二进制切换或真实跨天等待。

**本地验证结果**　Web 全仓 193 个文件、3,197 项通过，8 个类型检查任务和生产构建通过。Rust 执行 `--locked --all-features`，分批合计 1,133 项通过，6 项既有性能或离线回放用例忽略。范围为库测试 701、学习迁移 5、教师接口 67、学习轮次 99、学习任务 45、题库 143、词表 73。Clippy 全目标、Rust 格式、受影响 Web 代码 ESLint、Prettier 与两仓差异检查通过。核对 30 条师生班级和任务路径，Web 严格运行时源哈希与 Rust OpenAPI 一致。

**提交前回归**　再次检查旧预览跨 04:00、学习设置在发布期间变化、同一词多个词义的跟读名额、被替换的干扰词和迟到评审。退班学生的历史贡献保留，个人明细按当前关系裁剪。Web 确认页按本次预览列出实际词表，教师身份重查后可重试原键，班级听写重播每次重新取授权。该轮补充用例通过组件、契约和处理器验证，浏览器记录来自此前的本地联调。

**验收环境与清理**　本机 Web 58434 同源代理指向 Rust 58433。独立 PostgreSQL 58431 与 Redis 58432，批次 `tsz8-261219-f8a3`。最后一次后端构建复查教师预览、三个学生的接收范围和历史数据，未分配学生读取定向详情返回 404。已退出测试浏览器会话，向三个测试来源发送存储与缓存清理响应。5 个测试账号、2 个班、2 份词表、3 项任务、5 份学生执行、5 条首答、1 条补练随独立实例销毁，专属目录和四个监听端口已复查。没有向 OSS 写对象。

#### 8.1 发布前按每种学生设置预检

- [x] 在 `T/teacher_certification_handler/classes.rs`、`A/teacher-classes.test.ts`、`B/Assignment.test.tsx` 覆盖同班 A2/BrE 和 B1/AmE、某组无示范音、只选听写、六种全选、指定每类最低数量不足。`assert_eq!(published_works, 0)` 验证无法满足必要配额时事务整体拒绝。
- [x] 修改 `C/{handler,model,sources,publish}.rs` 与 `P/mixed_questions.rs` 的班级适配。`C/assignment_pool.rs` 复用资格、题型保留和分组规则。按 CEFR 与口音分别预览、核实所有必选项、发布时冻结题目和选项。后入班不自动补发。学生历史不能减少作业量。
- [x] 增加班级专用成对迁移 `20261220110001` 到 `20261220110004`。`20261217131100_class_task_question_types` 当前限制 1～5 种，只为协商后的新配置允许 1～6 种，校验去重、合法值与最低数量之和。保留旧固定作业及原每日最高 999 的约束。检查 `class_goals` 按任务、profile 和单元唯一。为补练增加班级所有权及主答关联，禁止同时或缺少两种父记录。
- [x] 在 `B/{Assignment,TeacherTasks}.tsx`、`B/assignment-question-types.ts` 显示各学生组可用题型、题量与短缺原因。能明确指出哪个等级或口音缺题，不列出学生私有内容。预览之后来源变更时拒绝旧版本发布。

#### 8.2 学生作答、报告与补练分离

- [x] `skill_class_remedy_never_changes_grade` 验证补练后 `assert_eq!(before.class_score, after.class_score)`。另测 21 题分批 20+1、每日上限、已移除成员、任务过期、未评测与可见来源变化、教师跨班访问和旧版作业。
- [x] 修改 `C/{practice,translation,reports,student}.rs`、`B/{StudentClasses,StudentTasks,ClassAdvancedExercise,TeacherTasks}.tsx`，复用共享题面和原作业提交路径。新题型在报告中分列首答、可判、独立正确和未评测。沿用 `class_answers.graded` 与 `class_coverage`。补练、改写不得插入第二份主答。班级专属证据不能写入公开词表。权限和截止时间按每次请求重验。
- [x] `A/teacher-classes.ts` 现有 `x-tsz-class-task-types: v1` 是独立协商。保留 v1，并为新能力增加兼容的 v2 分支。教师和学生的列表、详情、预览、创建、作答及音频请求使用一致协商。旧 UI 不出现无法解析的六题型作业。

**退出条件**　`cargo test --test teacher_certification_handler --test question_bank_handler --test learning_runs_handler --test learning_tasks_handler`、`pnpm --filter @tsz/web test Assignment Classroom StudentRoom SkillPractice` 和 K 通过。内置浏览器以独立教师和学生账号完成预检失败、修正、发布、两档学生作答、补练、教师刷新报告及撤权后拒绝访问。

### 阶段 9 · 联调、试用与回退

#### 9.1 基准对比与兼容性演练

- [ ] 复跑阶段 0 样本，列对照表。覆盖可用考点数、不同词义数、每种排除原因、冷/热预览和首题 p50/p95、每批 SQL 次数、请求体量、内存及重算次数。对同一目标只批量载入所需来源与语义证据，不提前生成全表全部题目。建议性能预警值为相同样本 p95 超过基线 20%，定位慢查询和缓存失效后再扩量。
- [ ] 完成第五、六节的契约、存储和真实用户链路验收。以测试数据重放确认新旧写入互不干扰，审查脱敏指标，按顺序关闭新建入口、保留已有任务可读可完成，演练再次开启。

#### 9.2 按入口灰度和观察学习效果

- [ ] 经授权依次开启内部样本、少量个人新建任务、个人全部新题型和指定班级，最后扩大范围。开关独立控制新策略建单、文字扩展、音频、班级。不能把已有用户进行中的直练自动换成新算法。灰度按稳定账号或班级归组，比较相同等级、任务类型与规模。
- [ ] 先看错误判分、越权、重复计奖、进度丢失、主练无法结束。任一可复现即停对应新增流量。再观察完成率、练习时长、未评测率、题型覆盖、低频等待、错题纠正率和次日、第 7 天换题后的独立正确率。记录分母与样本量。证据不足时继续收集，不凭当日正确率全量放开。

**退出条件**　发布候选与测试版本一致，过渡组合有实测证据，数据处理有回退边界，真实链路未决项可逐项定位。若只获准开发，交付停在本地改动与验证记录。后续外部动作按单独授权执行。

## 五、跨仓接口清单

下表路径均相对 `/api/v1`。标为新增的是建议契约。字段归属以 Rust DTO 和导出结果为准，保留既有成功码。能力协商不替代资源授权。新增界面文字集中更新 `apps/web/src/i18n/messages/{task,class}.ts` 和 `apps/web/src/i18n/messages/wordlist/follow-along.ts`。

| 阶段 | 方法和路径                                                                                                                                                                                                                       | 变化与验收                                                                                                                                                                                                                                                                                                                                        |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3    | `GET /me/learning-capabilities`                                                                                                                                                                                                  | 在双方支持时返回 `practice_modes` 中的 `skill_v1`，`practice_features` 逐阶段宣告可用能力。未声明的题型不能提交                                                                                                                                                                                                                                   |
| 3、4 | `POST /me/learning-plans/preview`、`POST /me/learning-plans`                                                                                                                                                                     | 可选 `practice_mode=skill_v1` 配合 `skill_config`。含入口、`question_types`、单批题量。新模式禁止混传旧组合开关。`CreateLearningPlan::preview` 必须原样带回 `skill_config`，创建和预览指纹相同。预览 `skill_preview` 返回 `goal_count`、`main_count`、`due_count`、`new_count`、`groups`、`exclusions`。创建沿用 `preview_fingerprint` 和原幂等键 |
| 4、5 | `GET /me/learning-plans`、`GET /me/learning-plans/featured`、`GET /me/learning-plans/{id}`、`POST /me/learning-plans/{id}/cycles/preview`、`POST /me/learning-plans/{id}/cycles`                                                 | 模式、待复习、可练量、冻结范围与前轮未覆盖数。显式结束旧轮次后才按新范围重算                                                                                                                                                                                                                                                                      |
| 4、5 | `POST /me/learning-plans/{id}/runs`、`GET /me/learning-runs/{id}`、`GET /me/learning-runs/{id}/questions`、`POST /me/learning-runs/{id}/answers`                                                                                 | 新题有 `skill_kind`、`group_index`、`group_size` 和安全题干。`skill_progress` 分开返回 `main_total`、`main_answered`、`graded_count`、`first_correct`、`independent_correct`、`ungraded_count`、`remedy_count`。跳过保留待完成，明确不会才结算为未会。旧客户端提交不认识的类型返回冲突                                                            |
| 5    | 新增 `POST /me/learning-runs/{id}/remedies/next`、`POST /me/learning-runs/{id}/remedies/{remedy_id}/answers`                                                                                                                     | 前者原子领取或恢复，返回 `ready`、`cooldown` 或 `finished`，有题才带安全题面。后者校验原答与本次尝试，返回纠正结果和剩余额度。两者均 200、需请求键，原批次已完成仍可授权补练                                                                                                                                                                      |
| 5    | `GET /me/wordlists/{id}/learning-progress`                                                                                                                                                                                       | 新能力下附分词条、考点、能力的明细，原有字段语义保持不变，受保护来源不从聚合反推                                                                                                                                                                                                                                                                  |
| 6、7 | 既有个人 `/me/learning-runs/{id}/questions/{question_id}` 下的 `POST translation`、`GET audio`、`GET choice-explanation`、`GET practice-audio/{kind}`、`GET follow-along/audio`、`PUT/DELETE follow-along/attempts/{attempt_id}` | 保留原路由各自的参数名。新模式按题型提交专属字段，例句、重点片段与改写分步披露。必要题音与主动提示分别记录。音频请求不以可猜测 URL 暴露答案                                                                                                                                                                                                       |
| 8    | `GET /teacher/task-question-types`、`POST /teacher/tasks/preview`、`POST /teacher/tasks`、`GET /teacher/tasks/{id}`                                                                                                              | 新模式的题型上限 6，可选 `minimum_counts`，不足按 profile 返回缺口。预览 200，正式创建 201                                                                                                                                                                                                                                                        |
| 8    | `GET /me/class-tasks`、`GET /me/class-tasks/{id}/next`、`POST /me/class-tasks/{id}/answers` 及原翻译和跟读子资源                                                                                                                 | 只返回当前授权目标与冻结题面。新增 `GET /me/class-tasks/{work_id}/questions/{question_id}/dictation/audio` 走班级来源鉴权。补练采用同一套 `remedies` 后缀，父路径为 `/me/class-tasks/{work_id}`                                                                                                                                                   |

- 补练使用独立题目身份。6、7、8 阶段按支持类型给 `remedies/{remedy_id}` 增加 `POST translation`、`GET audio`、`GET follow-along/audio`、`PUT/DELETE follow-along/attempts/{attempt_id}` 子资源。只共享内部判分与签名服务，不能将补练 ID 冒充主练问题外键。已答、旧尝试和越权访问均拒绝。除创建教师任务外，沿用同类主答或音频接口成功码与媒体类型。
- 新响应扩展字段无值时省略，除非 OpenAPI 明确声明 nullable。每种题型使用互斥的题干和答案分支。新增的 `SkillConfig`、`SkillPreview`、`SkillProgress`、`SkillQuestion`、`SkillReceipt` 和补练类型在 `S/dto.rs`、`Y/learning-skills.ts` 中镜像，在 `A/learning-skills.ts` 封装独立请求，接入 `A/endpoints.ts`、`Y/index.ts` 和运行时根 schema。补练路由在新增 `S/handler.rs` 定义，由 `P/handler.rs` 和 `C/handler.rs` 的路由注册，统一登记在 `src/openapi.rs`。
- 沿用 Problem Details。400 表示业务参数非法，401 未登录，403 已知角色无权，404 不存在或需隐藏的资源，409 版本、重复请求内容或当前题状态冲突，422 请求结构不合法。语音和评审按现有接口区分 413、429、503。服务端暂不可用不降级为学生答错。

## 六、每次配对交付的检查和回退

### A. 契约及迁移命令

以下命令供实施阶段在独立 checkout 执行。`tsz_backend_root` 指向该阶段刚核实的 Rust 绝对路径，禁止默认取旧主仓的工作区文件。只读盘点不执行生成器。

```bash
# 在 tsz-rust 根目录，先确认 DATABASE_URL 指向本次独占数据库
cargo sqlx migrate run
cargo sqlx prepare -- --all-targets --all-features
SQLX_OFFLINE=true cargo run --locked --all-features --bin export_openapi
cargo fmt --all -- --check

# 在 tsz 根目录
env -u SYNC_OPENAPI_RUNTIME_ONLY OPENAPI_SOURCE="$tsz_backend_root/docs/openapi.json" pnpm --filter @tsz/api-client sync:openapi
pnpm --filter @tsz/api-client sync:consumer-contract web "$tsz_backend_root/docs/openapi.json"
pnpm --filter @tsz/api-client test
pnpm typecheck
pnpm build
BACKEND_API_URL="http://localhost:8383/api/v1" pnpm --filter @tsz/web start
```

- 仅 SQL 有变化时需要刷新 SQLx，up/down 演练使用另一个可销毁的隔离库，依次用 `cargo sqlx migrate run`、`cargo sqlx migrate revert`、`cargo sqlx migrate run` 核实当前目标迁移。多条按逆序分别核验。禁止对共享环境执行回退演练。仅在已验证该本地端口归属时使用示例代理。
- 核对 Rust `.sqlx`、`docs/openapi.json`、`docs/frontend-integration.md` 与前端 `packages/api-client/scripts/{consumer-operations,consumer-error-codes}.json`。检查 `A/{openapi.snapshot,admin-word-v3.runtime-schema}.json` 的来源、哈希及实际 diff，更新 `A/{runtime-schema,endpoints}.ts`、`A/{runtime-schema,endpoints.contract}.test.ts` 和 `Y/index.ts`。没有遗漏的消费者、误放宽的校验或扩大 PENDING。
- 仅后台实际消费契约变化时，补跑 `pnpm --filter @tsz/api-client sync:consumer-contract admin "$tsz_backend_root/docs/openapi.json"`。按授权发布共享包并升级 Admin 的 package 与 lockfile，核对随包契约、实际编辑、发布与回读，跑受影响 Vitest、`pnpm typecheck` 和 `pnpm check:admin-ui`。本轮无需 Admin 发布。
- 业务测试用已有 target，若新增 target 须按 `docs/ci/integration-sharding.md` 登记并核查 CI 实际执行。改动范围扩大才重跑相应回归。原生 hooks 的检查结果与同一输入的手动结果可以复用。

### B. 真实页面与数据验收

使用 Codex 内置浏览器、生产构建、本次 Rust API 与真实隔离数据库。记录运行 SHA、代理目标、业务日、数据批次、权限、目标链路 mock 已关闭的证据。依赖外部服务但当前不可用的项单独列出，不能由模拟测试替代。

| 链路               | 必须回读的结果                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| 新用户、老任务并存 | 老模式可进入并沿用旧进度。新练习题量与预览一致。断线、刷新、切设备后题面和结果稳定                                          |
| 个人任务           | 20 题中第 10 题答错，主练不扩容。补练前后均显示 20/20。下一业务日进入待复习。正确率、独立率、打卡和奖励各核一次             |
| 题源不足           | 0、1、9、10、11、20 题，含同形多义、错误口音、纯自定义和无合格选项的词表。可解释少出，不能伪造错项                          |
| 媒体与评审         | 拒绝权限、重录、取消、切换口音、重播听写、评审迟到与改写。重载后仍能区分待确认和错误                                        |
| 班级               | 教师发作业后学生作答，教师刷新查报告。学生补练不改首答。撤权后直链、音频与解释都不可用                                      |
| 设备               | 桌面、手机、平板，输入法组合、软键盘遮挡、长例句、细分词性、连续点击、读屏名称，使用现有组件测试和人工验收，不另建 E2E 套件 |

优先本地独占 fixture。若已授权在 tshb-test 创建临时对象，先确定唯一批次并运行 `scripts/cleanup-test-oss.py --run-id <run-id> --check-permissions`。仅写 `tshb-test-assets/temporary-tests/<run-id>/`。成功、失败和中断均按精确归属停止写入、执行同脚本 `--apply`、独立核实所有版本和删除标记，再清理数据库、缓存、专属登记和本地敏感样本。无法确认归属或权限时停止风险删除，报告残留。

### C. 版本组合、发布与回退

| 组合                              | 必须证明                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 旧 Web + 新 API                   | 真实旧运行时可解码列表、首页和旧作业。直接访问新任务被明确阻止。旧端仍能提交旧答案                     |
| 新 Web + 旧 API                   | 缺少新能力时回到旧创建页。新模式参数、听写和补练请求均不会发出                                         |
| 新 Web + 新 API                   | 本节 B 表的核心链路通过，班级与个人独立控制                                                            |
| 回退组件 + 新 schema 和已有新数据 | 单关新建开关后存量可续，旧二进制能否安全读取必须单独演练。未证明时保留兼容 API 和能读新数据的 Web 版本 |

1. 测试组合均通过后，建议先发布关闭新建的兼容 API 与增量迁移，再发布协商版 Web，随后按试用范围开启。若验收结果只支持其他顺序，以已证明安全的组合为准。若涉及 Admin，先验证包和新旧发布内容的可读性。
2. 发生问题先停新增与受影响题型，保留历史和读存量能力。无新数据且已验证可逆才可评估数据库回退。已有新数据时使用兼容版本向前修复，禁止自动 down、清空记录或把答题中任务强切旧策略。
3. Rust 主线合并可能触发自动部署。开 PR 前明确迁移与开关的默认行为。Rust 仅在已授权的发布阶段按仓库控制器与 runbook 执行，Web 使用已绑定成功 CI 的 Linux 制品。提交、推送、合并、共享包发布、各端部署均按实际授权和各仓原生流程处理。

## 七、验收追踪

| 产品稿范围              | 实施任务                        | 交付时记录                       |
| ----------------------- | ------------------------------- | -------------------------------- |
| 入口与学习范围，`1–2`   | 0.1、1.1、1.2、4.1、5.2、8.1    | 各入口预览和范围冻结前后对照     |
| 六题型与选项，`3–4`     | 4.1、6.1–6.3、7.1–7.2           | 题面、正确答案唯一性、权限与反馈 |
| 组卷与调度，`5`         | 0.2、2.1–2.2、4.1               | 相同输入得到同一批次以及少出原因 |
| 主练、补练与掌握，`6`   | 4.2、5.1–5.3、6.1、8.2          | 独立首答、补练、次日与跨天状态   |
| 示例、异常和恢复，`7–8` | 3.1–3.2、4.2–4.3、5.3、7.2、8.2 | 20+4 示例、并发、失效与回退演练  |
| 成效与现有能力，`9–10`  | 0.1–0.2、9                      | 同批基线、分组指标、验证限制     |

每个阶段在此主记录勾选已验证项，并追加对应前后端 SHA 与 PR、CI 状态、真实链路、阻塞和下一步。代码已实现、已联调、已部署及学习成效已验证分别记录。

### 阶段 7.1 · 个人听写最小闭环

本地基线 Web bb8a945e，Rust 580d99e4。范围为个人单独选听写。沿用 skill_v1 的预览、组卷、首答、补练、历史和到期复习。只读使用本轮已核对的 257 条正式例句录音。批量补音入库另行确认。

- [x] Rust 用独立材料表绑定发布、词义、例句、口音和音频，导入时核对来源。对材料越级、失效、未授权和不唯一的答案拒绝出题。
- [x] 启用 dictation-v1 协商。旧端不接收新题。答前仅显示挖空文本，按当前题授权取音，重播不写拼写提示。
- [x] Web 对齐契约，增加独立选项、播放与重试、快捷键、提交和结果。借用拼写输入与空位判定。
- [x] 隔离环境用真实发布内容验证创建、播放、首答、刷新回读、补练、跨日复习。交付前复核生成契约、迁移和行为。

#### 本地联调结果

Web 生产构建通过同源代理连接 Rust 工作区，使用独立 PostgreSQL 16 和 Redis。只读使用测试服已发布材料和 OSS 录音，未写入远端。257 条清单绑定 89 个词条，涵盖 158 个词义。英音 138、美音 119，两个学生的周期合计覆盖全部 257 个材料 ID。导入格式与兼容规则见后端 docs/frontend-integration.md 的个人听写章节。清单 SHA-256 为 8477def720427e265b74eda1a62ddc904c53078ee24b2336599e0e64d25fe4f9。清单与原始音频不打入 Web。

- 真实浏览器从创建任务进入美音听写，播放、快捷键重播、刷新续答、失败后手动恢复、提交与反馈均已验收。主练 1/2，错题订正后仍为 50%，重新打开记录可回放。隔离业务时钟推进一天后两道题均到期，先出上次错题，再次作答 2/2，历史分开保存。
- 通过 Web 代理验证英音 20 道主练与补练、每日任务、直练和恢复。每日任务跨业务日连续独立答对后掌握数变为 1，复习间隔变为 3 天。未签发播放授权不可提交，旧端拒绝读取，重复提交只产生一条首答，未写入拼写提示。服务端只确认签发播放授权，无法证明设备实际发声。
- 迁移空库正逆向、带数据拒绝降级、重复导入及失效来源整批拒绝已验证。Rust OpenAPI SHA-256 为 f83d9ff98b2166987191b4323b7b552b99f87cca540c8facc10a1928b34df74b。无新增端点。未验证真实手写识别、跨设备和自然等待跨天。仅交付本地，未部署。六题型混练、班级作业和批量补音入库不在本次验收范围。

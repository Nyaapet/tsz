# 词典首版隔离候选内容

这是一批为本地开发和真实链路联调编写的原创候选内容，尚未经过教研、译文和权利复核，不可直接视为正式发布材料。`content.tsv` 的每行依次为词头、词性、短义、释义、用法对照、英文例句、中文例句。78 项目标之外还包含 `bank`、`saw`、`better` 和方案中的 9 条短语对照。`forms.tsv` 保存指定词形及地区拼写，`read` 的两种读法和对应例句单独保留。没有音频资产。

加载器按目标义填写候选等级，共 A1 55 项、A2 31 项、B1 7 项、B2 2 项，具体规则见 `load.py` 的 `candidate_level`。这些是未经教研评审的初步建议，不能作为正式分级结论。`can` 的情态用法在隔离模型中按 `verb` 投影，保留例句。对照用法投影到关联的用法结构字段，释义正文只保留中文短义与解释，避免英文词面泄露练习答案。候选用法含中英混排，正式内容须经编辑核校并按正式编辑流程保存。

运行 `python3 verify.py` 可以核对 78 项清单、20 个词形、地区拼写、关键同形词和必填字段。该检查不能证明翻译准确、授权完成或服务投影正确。

## 数据库隔离和加载

加载器只接受 Unix socket，根目录必须为 `/tmp/tsz-dictionary-v1-<小写字母数字和连字符>/`。socket 目录必须是该根目录的直接子目录，数据库名必须为 `tsz_dict_v1_<小写字母数字和下划线>`。同一个根目录需有 `ISOLATED_DICTIONARY_V1` 文件，PostgreSQL 实际 `data_directory` 也必须位于该目录内。连接目标已经通过 Rust migrations 建好表，且 `users`、`admins`、`wordlists`、`lexicon_next.entries` 和 `lexicon_next.publications` 必须为空。导入在一个事务中完成，失败会整体回滚。

例如，单独创建一个临时集群，根目录为 `/tmp/tsz-dictionary-v1-local123/`，其 socket 子目录为 `socket/`，数据目录为 `data/`，并新建空库 `tsz_dict_v1_local123`。完成项目的 Rust 数据库迁移后运行：

```sh
mkdir -p /tmp/tsz-dictionary-v1-local123/socket
chmod 700 /tmp/tsz-dictionary-v1-local123 /tmp/tsz-dictionary-v1-local123/socket
touch /tmp/tsz-dictionary-v1-local123/ISOLATED_DICTIONARY_V1
initdb -D /tmp/tsz-dictionary-v1-local123/data -A trust --no-locale -E UTF8
pg_ctl -D /tmp/tsz-dictionary-v1-local123/data \
  -l /tmp/tsz-dictionary-v1-local123/postgres.log \
  -o '-p 55432 -h 127.0.0.1 -k /tmp/tsz-dictionary-v1-local123/socket' start
createdb -h /tmp/tsz-dictionary-v1-local123/socket -p 55432 -U "$USER" tsz_dict_v1_local123
DATABASE_URL="postgresql://$USER@127.0.0.1:55432/tsz_dict_v1_local123" \
  sqlx migrate run --source /path/to/matching/tsz-rust/migrations
python3 load.py \
  --socket-dir /tmp/tsz-dictionary-v1-local123/socket \
  --database tsz_dict_v1_local123 --user "$USER" --port 55432
```

先确认示例端口未被占用，并将迁移路径换成与将要启动的 Rust 二进制对应的路径。之后以隔离数据库和独立 Redis 启动对应版本的 Rust 服务，让启动过程执行回填，再创建专用学生进行接口验收。`initdb -A trust` 仅适用于本机短期隔离集群，测试结束即销毁。

导入只写 `lexicon_next.entries`、`lexicon_next.draft_revisions`、`lexicon_next.publications` 和专用管理员。快照结构参照 `tests/wordlists_support/next.rs`。词典读取发布快照，服务启动时的 `backfill_learning_publications` 创建学习投影、词表身份和候选。此脚本绕过后台审核，仅用于独立临时数据库，不能用于测试服或任何已有数据库。

首版词形文件含 39 组映射，含过去式和过去分词同形的独立记录。10 个示范词含英美音标草案。音标不代表录音，只有发布后确实可播的正式资产才显示播放操作。

#!/usr/bin/env python3
"""Load candidate content into a dedicated, migrated local PostgreSQL cluster."""
import argparse
import csv
import json
import os
from pathlib import Path
import re
import subprocess
import uuid

ROOT = Path(__file__).resolve().parent

# Original draft transcriptions for the pilot. No recorded or synthesized assets.
IPA = {
    "apple": ("ˈæpəl", "ˈæpəl"), "school": ("skuːl", "skuːl"),
    "teacher": ("ˈtiːtʃə", "ˈtiːtʃər"), "book": ("bʊk", "bʊk"),
    "water": ("ˈwɔːtə", "ˈwɑːtər"), "go": ("ɡəʊ", "ɡoʊ"),
    "run": ("rʌn", "rʌn"), "see": ("siː", "siː"), "eat": ("iːt", "iːt"),
    "read": ("riːd", "riːd"), "went": ("went", "went"),
    "saw": ("sɔː", "sɔː"), "bank": ("bæŋk", "bæŋk"),
}

A2_WORDS = frozenset({
    "different", "difficult", "important", "weather", "borrow", "dangerous",
    "medicine", "practice", "discover", "promise", "holiday", "kitchen",
    "neighbor", "quiet", "repair", "lucky", "organize", "travel", "look up",
    "get up", "take off", "give up", "look after", "a lot of", "in front of",
    "make a mistake", "take a break", "ask for help", "take your time",
})
B1_WORDS = frozenset({"personal space", "pollen grain", "seed coat", "small talk", "reach out"})


def candidate_level(headword, gloss):
    if (headword, gloss) in {("better", "改善"), ("saw", "锯开")}:
        return "B2"
    if (headword, gloss) == ("bank", "河岸，堤岸"):
        return "B1"
    if (headword, gloss) == ("bank", "银行"):
        return "A2"
    if headword in B1_WORDS or (headword == "run" and gloss == "经营"):
        return "B1"
    if headword in A2_WORDS:
        return "A2"
    return "A1"


def uid():
    return str(uuid.uuid4())


def rich(text):
    return {"version": 1, "text": text, "spans": [], "liaisons": []}


def rows(filename):
    with (ROOT / filename).open(encoding="utf-8", newline="") as stream:
        return list(csv.reader(stream, delimiter="\t"))


def sql_literal(value):
    return "'" + value.replace("'", "''") + "'"


def build_snapshot(headword, senses, variants, owner, extra_examples):
    contents, positions, resources, sense_docs, flat_forms, grammars = [], [], [], [], [], []
    by_pos = {}
    for row in senses:
        pos = "verb" if row[1] == "modal" else row[1]
        by_pos.setdefault(pos, []).append(row)
    for pos, pos_senses in by_pos.items():
        pos_id, group_id = uid(), uid()
        forms, members = [], []
        applicable = [(headword, "base", headword, headword)]
        for spelling, base, kind, _ in variants:
            if base != headword:
                continue
            if kind == "regional_spelling":
                applicable[0] = (headword, "base", spelling, headword)
            elif ((kind == "plural" and pos == "noun")
                  or (kind in ("comparative", "superlative") and pos == "adjective")
                  or (kind in ("past_tense", "past_participle", "present_participle",
                               "third_person_singular") and pos == "verb")):
                if headword == "travel" and spelling == "traveling":
                    continue
                uk, us = (("travelling", "traveling") if headword == "travel"
                          and spelling == "travelling" else (spelling, spelling))
                applicable.append((spelling, kind, uk, us))
        for spelling, kind, uk_spelling, us_spelling in applicable:
            content_id, form_id = uid(), uid()
            region_variants, region_bindings = {"mode": "uk_us"}, {"mode": "uk_us"}
            for region, region_spelling in (("uk", uk_spelling), ("us", us_spelling)):
                region_id = uid()
                pronunciations, bindings = [], []
                if spelling in IPA:
                    pronunciation_id = uid()
                    ipa = IPA[spelling][0 if region == "uk" else 1]
                    if headword == "read" and kind != "base":
                        ipa = "red"
                    pronunciations.append({"id": pronunciation_id, "dict_phonetic": ipa,
                                           "actual_pron": ipa, "style": "citation"})
                    bindings.append({"id": uid(), "content_slot_id": pronunciation_id})
                region_variants[region] = {"id": region_id, "spelling": region_spelling,
                                           "origin": "manual", "pronunciations": pronunciations}
                region_bindings[region] = {"id": uid(), "content_slot_id": region_id,
                                           "is_regular": False, "component_usages": [],
                                           "pronunciations": bindings}
            contents.append({"id": content_id,
                             "dialect_rules": {"spelling_mode": "distinguish",
                                               "phonetic_mode": "distinguish"},
                             "regional_variants": region_variants})
            forms.append({"id": form_id, "form_type": kind, "content_id": content_id,
                          "regional_bindings": region_bindings})
            members.append({"id": uid(), "form_id": form_id})
            flat_forms.append({"id": uid(), "locale": "en", "text": spelling})
        positions.append({"pos_id": pos_id, "pos": pos, "forms": forms,
                          "form_groups": [{"id": group_id, "is_regular": False,
                                           "scope": "general", "members": members}]})
        for _, _, gloss, definition, usage, english, chinese in pos_senses:
            sense_id = uid()
            level = candidate_level(headword, gloss)
            examples = [(english, chinese)] + [
                (extra[2], extra[3]) for extra in extra_examples
                if extra[0] == headword and extra[1] == gloss
            ]
            sentence_ids = [uid() for _ in examples]
            grammar_id = uid()
            grammars.append({"id": grammar_id, "part_of_speech": pos,
                             "variants": [{"id": uid(), "locale": "en",
                                           "content": rich(usage)}]})
            sense_docs.append({"id": sense_id, "part_of_speech": pos, "level": level,
                               "definitions": [{"id": uid(), "locale": "zh-Hans",
                                                "level": level, "grammar_structure_id": grammar_id,
                                                "style": "definition",
                                                "text": f"{gloss}。{definition}"}],
                               "equivalents": [{"id": uid(), "locale": "zh-Hans",
                                                "text": gloss}],
                               "sentence_ids": sentence_ids})
            for sentence_id, (example_en, example_zh) in zip(sentence_ids, examples):
                resources.append({"id": sentence_id, "target_language": "en", "owner_id": owner,
                                  "revision": 1, "updated_at": "2026-12-17T00:00:00Z",
                                  "reference_count": 1, "draft": {"schema_version": 1,
                                      "variants": [{"id": uid(), "locale": "en", "level": level,
                                                    "content": rich(example_en),
                                                    "translations": [{"id": uid(), "locale": "zh-Hans",
                                                        "style": "balanced_fluency",
                                                        "content": rich(example_zh)}]}]}})
    draft = {"schema_version": 1, "headword": headword, "forms": flat_forms,
             "form_editor": {"forms_format": "shared_v1", "contents": contents,
                             "pos": positions},
             "grammar_structures": grammars, "sense_groups": [], "senses": sense_docs}
    return {"draft": draft, "sentence_resources": resources, "relation_targets": []}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--socket-dir", required=True,
                        help="专用集群根目录下的 Unix socket 目录")
    parser.add_argument("--database", required=True)
    parser.add_argument("--user", required=True)
    parser.add_argument("--port", required=True, type=int)
    args = parser.parse_args()
    socket = Path(args.socket_dir).resolve(strict=True)
    root = Path("/tmp").resolve()
    if not socket.is_relative_to(root) or not re.fullmatch(
            r"tsz-dictionary-v1-[a-z0-9-]+", socket.parent.name):
        parser.error("socket 必须位于 /tmp/tsz-dictionary-v1-<批次>/ 下")
    cluster = socket.parent
    if not re.fullmatch(r"tsz_dict_v1_[a-z0-9_]+", args.database):
        parser.error("数据库名称必须匹配 tsz_dict_v1_<批次>")
    if not (cluster / "ISOLATED_DICTIONARY_V1").is_file():
        parser.error("缺少专用集群标记")
    env = {"PATH": os.environ.get("PATH", ""), "PGHOST": str(socket),
           "PGPORT": str(args.port), "PGUSER": args.user, "PGDATABASE": args.database}
    command = ["psql", "-X", "-w", "-v", "ON_ERROR_STOP=1", "-q", "-t", "-A"]
    check = subprocess.run(command + ["-c", "SHOW data_directory"], env=env, check=True,
                           text=True, capture_output=True).stdout.strip()
    if not Path(check).resolve().is_relative_to(cluster.resolve()):
        parser.error("服务数据目录不在专用集群根目录内")
    content = rows("content.tsv")
    variants = rows("forms.tsv")
    extra_examples = rows("examples.tsv")
    if any(len(row) != 7 or not all(row) for row in content):
        raise ValueError("内容列不完整")
    grouped = {}
    for row in content:
        grouped.setdefault(row[0], []).append(row)
    if len(grouped) != 90 or any(len(row) != 4 or row[1] not in grouped for row in variants):
        raise ValueError("词条数或词形映射有误")
    if any(len(row) != 4 or not all(row) or
           not any(sense[2] == row[1] for sense in grouped.get(row[0], []))
           for row in extra_examples):
        raise ValueError("补充例句对应的词义不存在")
    owner = uid()
    sql = ["BEGIN;",
           """DO $$ BEGIN
              IF EXISTS (SELECT FROM lexicon_next.entries)
                 OR EXISTS (SELECT FROM lexicon_next.publications)
                 OR EXISTS (SELECT FROM wordlists)
                 OR EXISTS (SELECT FROM users)
                 OR EXISTS (SELECT FROM admins)
              THEN RAISE EXCEPTION '目标库含用户或词典数据，拒绝导入'; END IF;
              END $$;""",
           f"INSERT INTO admins(id,phone,display_name,password_hash,role,must_change_password) "
           f"VALUES({sql_literal(owner)}, {sql_literal('dict-v1-' + owner)}, "
           "'隔离内容候选','disabled','super_admin',false);"]
    for headword, senses in grouped.items():
        entry, publication = uid(), uid()
        snapshot = build_snapshot(headword, senses, variants, owner, extra_examples)
        document = sql_literal(json.dumps(snapshot["draft"], ensure_ascii=False)) + "::jsonb"
        frozen = sql_literal(json.dumps(snapshot, ensure_ascii=False)) + "::jsonb"
        kind = "phrase" if " " in headword else "word"
        sql.extend([
            "INSERT INTO lexicon_next.entries"
            "(id,kind,target_language,medium_locale,headword,owner_id,revision,lifecycle_revision,status)"
            f" VALUES({sql_literal(entry)},{sql_literal(kind)},'en','zh-Hans',"
            f"{sql_literal(headword)},{sql_literal(owner)},1,1,'published');",
            "INSERT INTO lexicon_next.draft_revisions(entry_id,revision,actor_id,document)"
            f" VALUES({sql_literal(entry)},1,{sql_literal(owner)},{document});",
            "INSERT INTO lexicon_next.publications"
            "(id,entry_id,revision,lifecycle_revision,published_by_admin_id,snapshot)"
            f" VALUES({sql_literal(publication)},{sql_literal(entry)},1,1,"
            f"{sql_literal(owner)},{frozen});"])
    sql.append("COMMIT;")
    subprocess.run(command, env=env, input="\n".join(sql), text=True, check=True)
    print(f"已写入 {len(grouped)} 条候选词条，{len(content)} 个候选义项。")
    print("仅供隔离联调。需经服务启动回填投影并实际验证后才能判断可否入表练习。")


if __name__ == "__main__":
    main()

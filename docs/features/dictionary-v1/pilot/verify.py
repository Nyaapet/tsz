#!/usr/bin/env python3
import csv
from load import build_snapshot, uid, candidate_level
from pathlib import Path


root = Path(__file__).resolve().parent
with (root / "content.tsv").open(encoding="utf-8", newline="") as source:
    content = list(csv.reader(source, delimiter="\t"))
with (root / "forms.tsv").open(encoding="utf-8", newline="") as source:
    forms = list(csv.reader(source, delimiter="\t"))
with (root / "examples.tsv").open(encoding="utf-8", newline="") as source:
    extra_examples = list(csv.reader(source, delimiter="\t"))
targets = """book water friend family spring different go run see make get know can good
bad study play work write difficult eat do have take be read apple school teacher
student breakfast lunch dinner homework hospital tomorrow happy beautiful important big
morning red house dog sun weather borrow dangerous medicine practice discover promise
holiday kitchen neighbor quiet repair lucky buy child mouse foot woman color favorite
center organize travel""".split() + [
    "look up", "get up", "take off", "give up", "look after", "a lot of",
    "in front of", "go to school", "thank you", "how are you",
]
required = dict(pair.split(":") for pair in """
went:go gone:go running:run bought:buy children:child mice:mouse better:good
best:good bigger:big studied:study studies:study written:write done:do saw:see
ran:run took:take ate:eat feet:foot women:woman books:book colour:color
favourite:favorite centre:center organise:organize travelling:travel traveling:travel
""".split())
assert len(targets) == 78 and len(set(targets)) == 78
assert all(len(row) == 7 and all(value.strip() for value in row) for row in content)
assert all(len(row) == 4 and all(value.strip() for value in row) for row in forms)
headwords = {row[0] for row in content}
assert set(targets) <= headwords
assert all(row[1] in headwords for row in forms)
assert all(len(row) == 4 and all(value.strip() for value in row)
           and any(sense[0] == row[0] and sense[2] == row[1] for sense in content)
           for row in extra_examples)
assert all(any(row[0] == spelling and row[1] == lemma for row in forms)
           for spelling, lemma in required.items())
for word, meanings in {"bank": {"银行", "河岸，堤岸"}, "book": {"书", "预订"},
                       "can": {"能，会", "罐头盒"}, "run": {"跑", "经营"},
                       "take off": {"起飞", "脱下"}, "read": {"阅读"}}.items():
    assert meanings <= {row[2] for row in content if row[0] == word}
assert {"saw", "better"} <= headwords
assert any("riːd" in row[4] for row in content if row[0] == "read")
assert any("/red/" in row[4] for row in content if row[0] == "read")

assert {candidate_level(row[0], row[2]) for row in content} == {"A1", "A2", "B1", "B2"}
for row in content:
    assert row[0].split()[0] in row[4].lower(), row[0]
for word in ("studied", "bought","read"):
    assert {"past_tense","past_participle"} <= {kind for form,_,kind,_ in forms if form == word}, word

for word in "apple school teacher book water go run see eat read".split():
    data=build_snapshot(word,[r for r in content if r[0]==word],forms,uid(),[])
    for dialect in ("uk","us"):
        assert data["draft"]["form_editor"]["contents"][0]["regional_variants"][dialect]["pronunciations"], word

print(f"通过：{len(targets)} 个试点目标，{len(headwords)} 个候选词条，"
      f"{len(content)} 个词义，{len(forms)} 个词形或地区变体映射。")
print("此检查仅核对清单和非空字段，不等于教学、版权或数据库验证。")

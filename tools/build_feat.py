# 학교 특징 조사(raw/feat-*.json)를 합쳐 feat.js 를 만든다.
# 사용: python tools/build_feat.py
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KEEP = ["line", "strengths", "study", "programs", "campus", "cons", "intl", "sources", "sourced"]


def clean(v):
    if isinstance(v, str):
        v = v.replace("·", ", ").replace(" — ", ", ").replace("—", ", ")
        return re.sub(r"\s+", " ", v).strip()
    if isinstance(v, list):
        return [clean(x) for x in v]
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items()}
    return v


out = {}
for p in sorted((ROOT / "tools" / "raw").glob("feat-*.json")):
    for s in json.loads(p.read_text(encoding="utf-8")):
        assert s["id"] not in out, ("중복", s["id"])
        o = {k: (s.get(k) if k == "sources" else clean(s.get(k))) for k in KEEP if s.get(k)}
        o["sources"] = [u for u in o.get("sources", []) if str(u).startswith("http")]
        out[s["id"]] = o

body = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
(ROOT / "feat.js").write_text("// tools/build_feat.py 가 만듦\nwindow.FEAT = " + body + ";\n", encoding="utf-8", newline="\n")
print(len(out), "곳")

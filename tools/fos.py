# College Scorecard 전공별 자료(Field of Study)에서 학교마다 학사 과정 목록(CIP 4자리)과 졸업생 수를 뽑는다.
# 사용: python -I tools/fos.py <Most-Recent-Cohorts-Field-of-Study_*.zip>
# 원본 zip(약 34MB, csv 약 200MB)은 저장소에 넣지 않는다. 받는 곳: https://collegescorecard.ed.gov/data/
# 결과 raw/fos.json: {"source": zip 이름, "schools": {학교 id: "CIP4.연평균졸업생,..."}}
#   - 학사(CREDLEV 3) 줄만, 학교는 raw/scorecard.json 에 있는 곳만 (UNITID 로 맞춤)
#   - 졸업생 수는 IPEDSCOUNT1, IPEDSCOUNT2(두 해) 중 숫자인 해의 평균을 반올림. 둘 다 NA 면 0
#   - 목록에 없는 CIP 는 그 학교에서 최근 학사 졸업생이 나온 과정이 아니라는 뜻
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "raw"


def main(zp):
    sc = json.loads((RAW / "scorecard.json").read_text(encoding="utf-8"))
    by_unit = {s["u"]: s["id"] for s in sc["schools"] if s.get("u")}
    z = zipfile.ZipFile(zp)
    name = next(n for n in z.namelist() if n.lower().endswith(".csv"))
    rows = {}
    with z.open(name) as fh:
        for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8", newline="")):
            if row.get("CREDLEV") != "3":
                continue
            u = row.get("UNITID") or ""
            if not u.isdigit() or int(u) not in by_unit:
                continue
            cip = (row.get("CIPCODE") or "").strip()
            if not (len(cip) == 4 and cip.isdigit()):
                continue
            nums = []
            for k in ("IPEDSCOUNT1", "IPEDSCOUNT2"):
                try:
                    nums.append(float(row[k]))
                except (TypeError, ValueError, KeyError):
                    pass
            avg = round(sum(nums) / len(nums)) if nums else 0
            sid = by_unit[int(u)]
            rows.setdefault(sid, {})
            rows[sid][cip] = rows[sid].get(cip, 0) + avg
    out = {sid: ",".join(f"{c}.{n}" for c, n in sorted(d.items())) for sid, d in sorted(rows.items())}
    (RAW / "fos.json").write_text(json.dumps({"source": Path(zp).name, "schools": out}, ensure_ascii=False, separators=(",", ":")),
                                  encoding="utf-8")
    print(f"fos.json: {len(out)} schools, {sum(len(d) for d in rows.values())} programs (of {len(by_unit)} schools)")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python -I tools/fos.py <Field-of-Study zip>")
    main(sys.argv[1])

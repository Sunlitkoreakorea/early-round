# 미국 교육부 College Scorecard "Most Recent Institution-Level Data" 에서 학교 목록을 골라 raw/scorecard.json 으로 줄인다.
# 사용: python -I tools/scorecard.py <Most-Recent-Cohorts-Institution_*.zip>
# 원본 zip(약 23MB)은 저장소에 넣지 않는다. 받는 곳: https://collegescorecard.ed.gov/data/
#
# 고르는 기준 (2026-12-10):
#   운영 중, 4년제 학위 위주(PREDDEG 3), 공립 또는 비영리 사립, 원격 전용 아님, 합격률 자료 있음
#   그리고 (학부생 15,000명 이상 공립) 또는 (학부생 800명 이상이면서 합격률 60% 이하 또는 SAT 중간 합계 1250 이상)
#   자세히 조사한 학교(DEEP)는 기준과 상관없이 넣는다. 사관학교, 신학교, 원격 캠퍼스, 미국 영토(푸에르토리코 등)는 뺀다.
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "tools" / "raw" / "scorecard.json"

# 자세히 조사한 학교 id -> UNITID
DEEP = {
    "yale": 130794, "stanford": 243744, "amherst": 164465, "harvard": 166027, "princeton": 186131, "mit": 166683,
    "brown": 217156, "columbia": 190150, "penn": 215062, "uchicago": 144050, "jhu": 162928, "williams": 168342,
    "swarthmore": 216287, "pomona": 121345, "berkeley": 110635, "wesleyan": 130697, "carleton": 173258,
    "bowdoin": 161004, "middlebury": 230959, "grinnell": 153384, "colby": 161086, "conncoll": 128902,
    "rochester": 195030, "macalester": 173902, "oberlin": 204501, "lafayette": 213385, "kenyon": 203535,
    "richmond": 233374, "case-western": 201645, "trinity-ct": 130590, "whitman": 237057, "dickinson": 212009,
    "earlham": 150455, "ucla": 110662, "ucsd": 110680, "ucdavis": 110644, "uci": 110653, "umich": 170976,
    "uva": 234076, "unc": 199120, "uiuc": 145637, "uw": 236948, "utaustin": 228778, "wisc": 240444, "umn": 174066,
    "caltech": 110404, "cornell": 190415, "duke": 198419, "northwestern": 147767, "dartmouth": 182670,
    "rice": 227757, "vanderbilt": 221999, "washu": 179867, "cmu": 211440, "emory": 139658, "georgetown": 131496,
    "nyu": 193900, "usc": 123961, "notre-dame": 152080, "tufts": 168148, "bu": 164988, "bc": 164924,
    "northeastern": 167358, "brandeis": 165015, "gatech": 139755, "purdue": 243780, "wellesley": 168218,
    "barnard": 189097, "hamilton": 191515, "davidson": 198385, "vassar": 197133, "haverford": 212911,
    "cmc": 112260, "harvey-mudd": 115409, "bryn-mawr": 211273, "smith": 167835, "colgate": 190099,
    "bates": 160977, "wlu": 234207, "ucsb": 110705,
}
EXCLUDE = re.compile(r"^United States (Naval|Military|Air Force|Coast Guard|Merchant Marine) Academy$|Seminary|Bible College|-Worldwide$")
# 미국 본토/알래스카/하와이 밖 (지도에도 안 나옴)
TERRITORY = {"PR", "GU", "VI", "AS", "MP", "FM", "MH", "PW"}

# 전공 묶음 -> CIP 2자리 (졸업생 비율 PCIP 합)
# 앞 13개는 학교 화면 막대에 쓰는 겹치지 않는 묶음, 뒤는 관심 전공 검색용 세부 묶음(hum 과 겹침)
PC_KEYS = ["cs", "eng", "math", "phys", "bio", "psych", "soc", "biz", "hum", "arts", "comm", "health", "arch",
           "ag", "env", "area", "edu", "lang", "law", "engl", "multi", "kin", "philo", "crim", "pubadm", "hist"]
PC_CIP = {
    "cs": ["11"], "eng": ["14"], "math": ["27"], "phys": ["40"], "bio": ["26"], "psych": ["42"], "soc": ["45"],
    "biz": ["52"], "hum": ["05", "16", "23", "24", "38", "54"], "arts": ["50"], "comm": ["09"], "health": ["51"], "arch": ["04"],
    "ag": ["01"], "env": ["03"], "area": ["05"], "edu": ["13"], "lang": ["16"], "law": ["22"], "engl": ["23"],
    "multi": ["30"], "kin": ["31"], "philo": ["38"], "crim": ["43"], "pubadm": ["44"], "hist": ["54"],
}


def fl(row, k):
    v = row.get(k)
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def it(row, k):
    v = fl(row, k)
    return int(round(v)) if v is not None else None


def pct(v, nd=1):
    return round(v * 100, nd) if v is not None else None


def url(u):
    u = (u or "").strip()
    if not u or u == "NA":
        return None
    if not re.match(r"^https?://", u, re.I):
        u = "https://" + u
    return u


def slug(name):
    s = name.lower().replace("&", " and ").replace("'", "").replace("’", "")
    s = re.sub(r"-main campus$", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def short(name):
    n = re.sub(r"-Main Campus$", "", name)
    n = re.sub(r"^The ", "", n)
    return n


SETTING = {"1": "city", "2": "suburb", "3": "town", "4": "rural"}


def main():
    zp = sys.argv[1]
    z = zipfile.ZipFile(zp)
    deep_by_unit = {v: k for k, v in DEEP.items()}
    out = []
    seen_ids = set(DEEP)
    found_deep = set()
    with z.open("Most-Recent-Cohorts-Institution.csv") as f:
        for row in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", errors="replace")):
            unit = int(row["UNITID"])
            deep = deep_by_unit.get(unit)
            if not deep:
                if row["CURROPER"] != "1" or row["ICLEVEL"] != "1" or row["CONTROL"] not in ("1", "2"):
                    continue
                if row["DISTANCEONLY"] == "1" or row["PREDDEG"] != "3" or EXCLUDE.search(row["INSTNM"]) or row["STABBR"] in TERRITORY:
                    continue
                a = fl(row, "ADM_RATE")
                if a is None:
                    continue
                u = fl(row, "UGDS") or 0
                sat = None
                parts = [fl(row, k) for k in ("SATVR25", "SATVR75", "SATMT25", "SATMT75")]
                if None not in parts:
                    sat = (parts[0] + parts[1] + parts[2] + parts[3]) / 2
                big_pub = row["CONTROL"] == "1" and u >= 15000
                sel = u >= 800 and (a <= 0.60 or (sat or 0) >= 1250)
                if not (big_pub or sel):
                    continue
            else:
                found_deep.add(deep)
            if deep:
                sid = deep
            else:
                sid = slug(row["INSTNM"])
                if sid in seen_ids:
                    sid = f"{sid}-{row['STABBR'].lower()}"
                seen_ids.add(sid)
            pcs = []
            have = False
            for k in PC_KEYS:
                vals = [fl(row, f"PCIP{c}") for c in PC_CIP[k]]
                if any(v is not None for v in vals):
                    have = True
                pcs.append(round(sum(v for v in vals if v is not None) * 100, 2))  # 졸업생이 아주 적은 전공도 0이 되지 않게 소수 둘째 자리
            loc = row["LOCALE"] or ""
            out.append({
                "u": unit,
                "id": sid,
                "deep": deep,
                "name": short(row["INSTNM"]),
                "full": row["INSTNM"],
                "alias": None if row.get("ALIAS") in (None, "", "NA") else row["ALIAS"],
                "city": row["CITY"],
                "st": row["STABBR"],
                "lat": fl(row, "LATITUDE"),
                "lon": fl(row, "LONGITUDE"),
                "pub": row["CONTROL"] == "1",
                "kind": "lac" if row["CCBASIC"] == "21" else "univ",
                "set": SETTING.get(loc[:1]),
                "size": it(row, "UGDS"),
                "intl": pct(fl(row, "UGDS_NRA")),
                "adm": pct(fl(row, "ADM_RATE")),
                "rw": [it(row, "SATVR25"), it(row, "SATVR75")],
                "m": [it(row, "SATMT25"), it(row, "SATMT75")],
                "act": [it(row, "ACTCM25"), it(row, "ACTCM75")],
                "cost": it(row, "COSTT4_A"),
                "tout": it(row, "TUITIONFEE_OUT"),
                "grad": pct(fl(row, "C150_4"), 0),
                "ret": pct(fl(row, "RET_FT4"), 0),
                "earn": it(row, "MD_EARN_WNE_P10"),
                "url": url(row["INSTURL"]),
                "npc": url(row["NPCURL"]),
                "test": row["ADMCON7"] if row["ADMCON7"] not in ("", "NA") else None,
                "women": row["WOMENONLY"] == "1",
                "pc": pcs if have else None,
            })
    miss = sorted(set(DEEP) - found_deep)
    if miss:
        raise SystemExit(f"Scorecard 에서 못 찾은 학교: {miss}")
    out.sort(key=lambda x: x["name"])
    OUT.write_text(json.dumps({"source": Path(zp).name, "pcKeys": PC_KEYS, "schools": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"scorecard.json: {len(out)}곳 (자세히 {len(found_deep)}곳)")


if __name__ == "__main__":
    main()

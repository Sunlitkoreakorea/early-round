# 대학 지원 플래너

해외 대학(미국, 영국, 캐나다와 아시아) 지원 정리 사이트. 예전 이름은 얼리 플랜. 탭 5개:

- 찾기: 학교 검색(영어, 한글, 도시, 주), 조건(나라, 지역, 종류, 크기, 환경, 합격률, 비용, 재정지원, 얼리, SAT, 내 전공), 정렬(나와 맞는 순 등), 목록과 지도. 학교 화면에 맞는 이유, 가능성, 전공, 일정(한국 시간), 통계, 재정지원, 보충 에세이, 서류.
- 내 목록: 요약, 같이 못 쓰는 얼리 조합 검사, 칸별 카드, 방식 안 정한 곳, 균형과 제안, UCAS, 미국 밖, 12월 시나리오, 비교(2~4곳), 결과와 결정(장학금 비교, 5월 1일), 원서 비용, 내보내기(.ics 달력, 한 장 인쇄, 목록 링크).
- 일정: 지금 할 일, 지원 시즌에 맞춘 로드맵, 학교 마감(한국 시간), 시험 계획, 여름 프로그램.
- 지원서: 커먼앱 활동 10칸, 수상 5칸, 본 에세이(질문 7개), 추가 정보, 보충 에세이 모아보기, 서류 현황표, MIT/UC 형식.
- 나: 학년과 지원 시즌, 국적, 점수(SAT, GPA, TOEFL), 관심 전공(97개에서 검색해서 넣기, 한글 초성도 됨, 고른 순서가 1지망), 재정지원과 예산, 원하는 학교, AP, 내 목록 가능성, 백업.

처음 열면 5단계 설정(학년, 국적, 점수, 전공, 원하는 학교)이 뜨고, 그 값으로 '나와 맞는 순' 정렬과 가능성을 계산한다.
KMLA 자료함(`kmla-profile/v1`)에 이름과 학년이 있으면 가져온다.

기록은 브라우저(localStorage `early-round-v1`)에만 저장. 메뉴에서 JSON 백업/불러오기.
`private/my-profile.json`(저장소 제외)은 개인 정보로 미리 채운 불러오기 파일.

## 지원 시즌

- 자료 날짜는 2026-27 시즌(2027 입학) 것. `core.js` 의 `DATA_YEAR = 2026`.
- 지원 시즌 A = 학년도 시작 해 + (3 - 학년). 민사고는 3월에 학년이 바뀐다. A가 2027이면 날짜를 1년 뒤로 옮겨 예상으로 보여 준다.
- 한국 시간: 커먼앱은 지원자가 있는 곳 시간 기준(그날 밤 11:59), UC는 미국 서부 11:59 PM, UCAS는 영국 18:00. 미국, 영국 서머타임 반영.

## 학교 자료

- `tools/raw/scorecard.json`: 미국 교육부 College Scorecard(`python -I tools/scorecard.py <Most-Recent-Cohorts-Institution zip>`). 4년제, 운영 중, 합격률 있음, 공립은 학부생 1만 5천 이상이거나 학부생 800 이상이면서 합격률 60% 이하 또는 SAT 중간 합계 1250 이상. 자세한 학교는 늘 포함.
- `tools/raw/fos.json`: 같은 곳의 전공별 자료(`python -I tools/fos.py <Most-Recent-Cohorts-Field-of-Study zip>`). 학교마다 학사 과정 CIP 4자리와 연평균 졸업생. 관심 전공이 학교에 있는지는 학교 조사 자료, 이 과정 목록, 넓은 분야 졸업생 비율 순으로 본다(전공별 코드는 core.js `MAJOR_CIP`).
- `tools/raw/deep-*.json`, `schools-*.json`, `stats-*.json`, `req-*.json`, `pub-*.json`, `maj-*.json`: 자세한 학교(얼리 방식과 마감, 규칙, CDS 통계, 재정지원, 보충 에세이 요약, 전공)
- `tools/raw/uk-*.json`, `uk-oxbridge.json`, `uk-tests.json`: 영국 대학, 옥스브리지 과정별 오퍼 비율, 입학시험
- `tools/raw/cand-intl.json`, `intl-2.json`: 캐나다와 아시아
- `tools/raw/ko-names.json`: 한글 이름과 별칭(검색용)
- `tools/raw/verify-*.json`: 다른 에이전트가 출처와 다시 대조한 결과
- `python -I tools/build_data.py` 로 `data.js` 생성. 손으로 고칠 값은 `FIX`, `STATS_FIX`, `STATS_PATCH`, `REQ_FIX`.
- 학교 특징(강점, 수업, 프로그램, 생활, 아쉬운 점): `tools/raw/feat-*.json` (2026-12-18 조사, 119곳) → `python tools/build_feat.py` 로 `feat.js`. 나머지 학교는 `v-feat.js`가 통계로 한 줄만 만든다.
- 2027년 8월 커먼앱이 열리면 새 시즌으로 다시 확인할 것.

## 테스트

```
node test/core.test.js
```

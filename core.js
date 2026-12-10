// 날짜 계산과 얼리 조합 검사 (화면과 분리해서 node 테스트 가능)
(function (root) {
  'use strict';

  const EARLY = ['ED', 'EA', 'REA', 'SCEA'];
  const RESTRICT = ['REA', 'SCEA'];
  const BINDING = ['ED', 'ED2'];
  const ORDER = { ED: 0, REA: 1, SCEA: 1, EA: 2, ED2: 3, RD: 4 };
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july',
    'august', 'september', 'october', 'november', 'december'];

  function parse(iso) {
    if (!iso) return null;
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  // 학교 자료는 2026-27 시즌(2026년 가을에 원서를 내는 시즌) 날짜다.
  // 지원할 시즌이 그보다 n년 뒤면 날짜를 n년 옮겨서 보여준다. 직접 넣은 날짜(own)는 그대로.
  const DATA_YEAR = 2026;
  let SHIFT = 0;
  function setShift(n) { SHIFT = Number(n) || 0; }
  function getShift() { return SHIFT; }
  function shifted(iso, own) {
    const d = parse(iso);
    if (d && !own && SHIFT) d.setFullYear(d.getFullYear() + SHIFT);
    return d;
  }

  // 지원 시즌: 원서를 내는 해(가을). 민사고는 3월에 학년이 바뀌고 3학년 가을에 원서를 낸다.
  // profile.season 이 있으면 그 해, 학년이 있으면 학년으로, 둘 다 없으면 다음 시즌.
  function seasonOf(profile, today) {
    if (profile && profile.season) return Number(profile.season);
    const y = today.getMonth() >= 2 ? today.getFullYear() : today.getFullYear() - 1;
    const g = profile && Number(profile.grade);
    if (g >= 1 && g <= 3) return y + (3 - g);
    return y + 1; // 학년을 모르면 다음 시즌(2학년 기준)
  }

  function dday(date, today) {
    if (!date) return null;
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((date - t) / 86400000);
  }

  function md(date) {
    return date ? `${date.getMonth() + 1}/${date.getDate()}` : '';
  }

  // "mid-December" 같은 발표 시기를 "12월 중순"으로
  function notifyKo(p) {
    const txt = (p.notify || '').toLowerCase();
    // 글에서 가장 먼저 나오는 달 이름과, 그 바로 앞의 초/중순/말
    let first = -1;
    let at = Infinity;
    MONTHS.forEach((name, i) => {
      const k = txt.indexOf(name);
      if (k >= 0 && k < at) { at = k; first = i; }
    });
    if (first >= 0) {
      const m = first + 1;
      const before = txt.slice(Math.max(0, at - 20), at).split(/[,(;]/).pop();
      const q = (before.match(/early|mid|late|end/g) || []).map(w => (w === 'early' ? '초' : w === 'mid' ? '중순' : '말'));
      if (q.length) return `${m}월 ${q.length > 1 ? `${q[0]}~${q[q.length - 1]}` : q[0]}`;
      const day = txt.slice(at).match(new RegExp('^' + MONTHS[first] + '\\s+(\\d{1,2})'));
      if (day) return `${m}/${Number(day[1])}`;
      return `${m}월`;
    }
    if (p.notifyDate) {
      const d = parse(p.notifyDate);
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return p.notify || '';
  }

  function plan(s, type) {
    return (s.plans || []).find(p => p.type === type) || null;
  }

  function sortPlans(plans) {
    return plans.slice().sort((a, b) => (ORDER[a.type] ?? 9) - (ORDER[b.type] ?? 9));
  }

  // picks: { schoolId: 'ED' | 'EA' | 'REA' | 'SCEA' | 'ED2' | 'RD' | 'X' }
  // 결과 issues: { level: 'bad' | 'warn', ids: [...], msg }
  function check(schools, picks) {
    const chosen = [];
    for (const s of schools) {
      const t = picks[s.id];
      if (t && t !== 'X' && plan(s, t)) chosen.push({ s, t });
    }
    const issues = [];
    const names = list => list.map(c => c.s.name).join(', ');
    const ids = list => list.map(c => c.s.id);

    const eds = chosen.filter(c => c.t === 'ED');
    if (eds.length > 1) {
      issues.push({ level: 'bad', ids: ids(eds), msg: `ED는 한 곳만 쓸 수 있어요 (${names(eds)})` });
    }

    const res = chosen.filter(c => RESTRICT.includes(c.t));
    if (res.length > 1) {
      issues.push({ level: 'bad', ids: ids(res), msg: `REA와 SCEA는 한 곳만 쓸 수 있어요 (${names(res)})` });
    }

    const ed2s = chosen.filter(c => c.t === 'ED2');
    for (const r of res) {
      const others = chosen.filter(c => {
        if (c === r || !EARLY.includes(c.t) || RESTRICT.includes(c.t)) return false;
        if (c.s.public && c.t === 'EA' && r.s.publicEA !== false) return false;
        return true;
      });
      if (others.length) {
        issues.push({
          level: 'bad',
          ids: [r.s.id, ...ids(others)],
          msg: `${r.s.name} ${r.t}를 쓰면 다른 사립대 얼리는 못 써요 (${names(others)})`,
        });
      }
      if (ed2s.length && r.s.ed2Elsewhere === false) {
        issues.push({
          level: 'bad',
          ids: [r.s.id, ...ids(ed2s)],
          msg: `${r.s.name} ${r.t}는 다른 학교 ED2도 막아요 (${names(ed2s)})`,
        });
      }
    }

    if (ed2s.length > 1) {
      issues.push({ level: 'bad', ids: ids(ed2s), msg: `ED2도 구속이라 한 곳만 쓸 수 있어요 (${names(ed2s)})` });
    }

    for (const c of chosen) {
      if (!BINDING.includes(c.t)) continue;
      const tag = `${c.s.name} ${c.t}`;
      if (c.s.intlAid === 'need-aware') {
        issues.push({ level: 'warn', ids: [c.s.id], msg: `${tag}: 국제학생 need-aware라 재정지원 신청이 합격에 영향을 줄 수 있어요` });
      } else if (c.s.intlAid === 'limited' || c.s.intlAid === 'none') {
        issues.push({ level: 'warn', ids: [c.s.id], msg: `${tag}: 국제학생 재정지원이 거의 없어요` });
      } else if (c.s.meetsNeed === false) {
        issues.push({ level: 'warn', ids: [c.s.id], msg: `${tag}: 필요한 금액을 다 채워 주지 않을 수 있어요` });
      }
    }

    return { chosen, issues };
  }

  // 슬롯: 전략판의 칸과 그 칸에 들어갈 수 있는 방식
  const SLOTS = [
    { key: 'early', title: '11월 얼리', sub: 'ED, REA, SCEA 중 한 곳', types: ['ED', 'REA', 'SCEA'] },
    { key: 'ea', title: '11월 EA', sub: '여러 곳 가능', types: ['EA'] },
    { key: 'ed2', title: '1월 ED2', sub: '얼리 결과 보고, 한 곳', types: ['ED2'] },
    { key: 'rd', title: '정시', sub: '', types: ['RD'] },
  ];

  function slotOf(type) {
    return SLOTS.find(s => s.types.includes(type)) || null;
  }

  // 이 학교를 이 방식으로 넣으면 새로 생기는 'bad' 충돌이 있는지
  function wouldConflict(schools, picks, id, type) {
    const before = check(schools, picks).issues.filter(i => i.level === 'bad' && i.ids.includes(id)).length;
    const next = Object.assign({}, picks, { [id]: type });
    const after = check(schools, next).issues.filter(i => i.level === 'bad' && i.ids.includes(id)).length;
    return after > before || (after > 0 && picks[id] !== type);
  }

  /* ───── 가능성 판정 (규칙 기반, 퍼센트 없음) ───── */

  const TIERS = ['매우 어려움', '어려움', '도전', '적정', '안정'];
  // 관심 전공: [키, 한국어, 영어, 검색어(|로 나눔), 연방 자료 묶음(빈칸으로 나눔), 'x' = 묶음이 곧 그 전공, 영국 과정 키]
  // 앞 16개는 예전부터 있던 키(저장된 기록이 씀)이고 검색어가 비었을 때 바로 누르는 칩으로도 보임
  const MAJOR_ROWS = [
    ['cs', '컴퓨터과학/AI', 'Computer Science', '컴공|컴퓨터|소프트웨어|코딩|프로그래밍|software|ai', 'cs', 'x'],
    ['eng', '공학', 'Engineering', '엔지니어링|공대', 'eng', 'x'],
    ['math', '수학/통계', 'Mathematics, Statistics', '수학|통계|math|stats', 'math', 'x'],
    ['phys', '물리/화학', 'Physics, Chemistry', '물리|화학|자연과학|physical science', 'phys', 'x'],
    ['bio', '생명과학/의예', 'Biology, Pre-med', '생물|생명|의대|의예|premed|바이오', 'bio', 'x'],
    ['neuro', '신경과학', 'Neuroscience', '뇌과학|뇌|신경', 'bio psych multi', ''],
    ['cogsci', '인지과학', 'Cognitive Science', '인지|cogsci', 'psych multi', ''],
    ['psych', '심리학', 'Psychology', '심리', 'psych', 'x'],
    ['econ', '경제학', 'Economics', '경제|econ', 'soc', ''],
    ['poli', '정치/국제관계', 'Political Science, International Relations', '정치|정외|국제관계|외교|government|ir', 'soc multi', ''],
    ['biz', '경영', 'Business', '경영|비즈니스|business', 'biz', 'x'],
    ['hum', '인문학', 'Humanities', '인문', 'hum', 'x'],
    ['arts', '예술/디자인', 'Art, Design', '미술|디자인|예술', 'arts', 'x'],
    ['comm', '미디어', 'Communication, Media', '미디어|언론|커뮤니케이션|신방|신문방송', 'comm', 'x'],
    ['health', '보건/간호', 'Health, Nursing', '보건|간호', 'health', 'x'],
    ['arch', '건축', 'Architecture', '건축', 'arch', 'x'],
    // 컴퓨터, 수학
    ['ai', '인공지능', 'Artificial Intelligence', '머신러닝|machine learning|딥러닝|ai', 'cs', '', 'cs'],
    ['ds', '데이터과학', 'Data Science', '데이터|빅데이터|analytics|데이터사이언스', 'cs math multi', '', 'cs'],
    ['infosci', '정보과학', 'Information Science', '정보학|informatics|information systems|정보시스템', 'cs', '', 'cs'],
    ['cyber', '사이버보안', 'Cybersecurity', '보안|security|해킹|정보보호', 'cs crim', '', 'cs'],
    ['stats', '통계학', 'Statistics', '통계|stats', 'math', '', 'math'],
    ['applmath', '응용수학', 'Applied Mathematics', '응수|applied math', 'math', '', 'math'],
    ['actuarial', '보험계리', 'Actuarial Science', '계리|보험', 'math biz', '', 'math'],
    // 자연과학
    ['physics', '물리학', 'Physics', '물리', 'phys', '', 'phys'],
    ['chem', '화학', 'Chemistry', '화학', 'phys', '', 'phys'],
    ['astro', '천문학/천체물리', 'Astronomy, Astrophysics', '천문|우주|천체', 'phys', '', 'phys'],
    ['earth', '지구과학/지질학', 'Earth Science, Geology', '지질|지구|geology|geoscience', 'phys', '', 'phys'],
    ['ocean', '해양학', 'Oceanography, Marine Science', '해양|marine science', 'phys bio', ''],
    ['envsci', '환경과학', 'Environmental Science', '환경|기후|climate|sustainability|지속가능', 'env bio phys multi', ''],
    // 공학
    ['ee', '전기전자공학', 'Electrical Engineering', '전자|전기|전전|ece|ee', 'eng', '', 'eng'],
    ['ce', '컴퓨터공학', 'Computer Engineering', '하드웨어|반도체|computer engineering', 'eng cs', '', 'eng'],
    ['me', '기계공학', 'Mechanical Engineering', '기계|기공', 'eng', '', 'eng'],
    ['cheme', '화학공학', 'Chemical Engineering', '화공|화생공', 'eng', '', 'eng'],
    ['civil', '토목/환경공학', 'Civil, Environmental Engineering', '토목|건설|환경공학|civil', 'eng', '', 'eng'],
    ['bme', '의공학/생명공학', 'Biomedical Engineering, Bioengineering', '의공학|바이오메디컬|생체공학|bioengineering|bme', 'eng bio', '', 'eng'],
    ['aero', '항공우주공학', 'Aerospace Engineering', '항공|우주공학|aeronautics', 'eng', '', 'eng'],
    ['mse', '재료공학', 'Materials Science and Engineering', '재료|신소재|materials', 'eng', '', 'eng'],
    ['ie', '산업공학', 'Industrial Engineering, Operations Research', '산공|operations research|오퍼레이션', 'eng', '', 'eng'],
    ['robot', '로봇공학', 'Robotics', '로봇|메카트로닉스|mechatronics', 'eng', '', 'eng'],
    ['nuclear', '원자력공학', 'Nuclear Engineering', '원자력|핵공학', 'eng', '', 'eng'],
    // 생명, 의학, 보건
    ['molbio', '분자생물/생화학', 'Molecular Biology, Biochemistry', '생화학|분자|biochem|유전|genetics|미생물|microbiology', 'bio', '', 'bio'],
    ['premed', '의대 준비', 'Pre-medicine', '의예|프리메드|premed|의사', 'bio phys', '', 'bio'],
    ['predent', '치대 준비', 'Pre-dental', '치의예|치과', 'bio health', '', 'bio'],
    ['ecol', '생태/진화생물학', 'Ecology, Evolutionary Biology', '생태|진화|해양생물|marine biology', 'bio env', '', 'bio'],
    ['pubhealth', '공중보건', 'Public Health', '역학|epidemiology|global health|보건학', 'health', '', 'health'],
    ['nursing', '간호학', 'Nursing', '간호', 'health', '', 'health'],
    ['pharm', '약학', 'Pharmacy, Pharmacology', '약대|약리|pharmaceutical', 'health bio', '', 'health'],
    ['nutri', '영양/식품학', 'Nutrition, Food Science', '식품영양|영양|dietetics|식품', 'health ag', ''],
    ['kines', '운동/스포츠과학', 'Kinesiology, Exercise Science', '체육|스포츠|운동|sports science', 'kin health', ''],
    ['pt', '물리치료 준비', 'Pre-physical therapy', '물리치료|재활', 'health kin', ''],
    ['speech', '언어치료', 'Speech-Language Pathology', '언어치료|청각|audiology', 'health', ''],
    ['vet', '수의학 준비/동물학', 'Animal Science, Pre-vet', '수의|동물|animal science', 'ag bio', ''],
    ['agri', '농학', 'Agriculture', '농업|농학|원예', 'ag', ''],
    // 사회과학
    ['polsci', '정치학', 'Political Science', '정치|정외|government', 'soc', '', 'poli'],
    ['ir', '국제관계/국제학', 'International Relations, Global Studies', '국제학|외교|global studies|국제개발|development', 'soc multi', '', 'poli'],
    ['pubpol', '공공정책/행정', 'Public Policy, Public Administration', '정책|행정|행정학|public administration', 'pubadm soc multi', '', 'poli'],
    ['ppe', '철학/정치/경제(PPE)', 'Philosophy, Politics and Economics', 'ppe', 'philo soc multi', '', 'econ'],
    ['finance', '금융/재무', 'Finance', '금융|재무|투자', 'biz', '', 'biz'],
    ['acct', '회계', 'Accounting', '회계|세무', 'biz', '', 'biz'],
    ['marketing', '마케팅/광고', 'Marketing, Advertising', '마케팅|광고|advertising', 'biz comm', '', 'biz'],
    ['entre', '창업', 'Entrepreneurship', '창업|스타트업|startup', 'biz', '', 'biz'],
    ['hospitality', '호텔/관광경영', 'Hospitality, Tourism', '호텔|관광|tourism', 'biz kin', '', 'biz'],
    ['sportmgmt', '스포츠경영', 'Sport Management', '스포츠마케팅', 'biz kin', '', 'biz'],
    ['soc', '사회학', 'Sociology', '사회', 'soc', ''],
    ['anthro', '인류학/고고학', 'Anthropology, Archaeology', '인류|고고학|archaeology', 'soc', ''],
    ['geog', '지리학', 'Geography', '지리|gis', 'soc', ''],
    ['urban', '도시학/도시계획', 'Urban Studies, Urban Planning', '도시|도시공학|urban planning', 'arch soc multi', ''],
    ['law', '법학 준비', 'Pre-law, Legal Studies', '법대|로스쿨|법|legal studies|prelaw', 'law soc philo hist', ''],
    ['crim', '범죄학', 'Criminology, Criminal Justice', '범죄|경찰|형사|criminal justice', 'crim soc', ''],
    ['socwork', '사회복지학', 'Social Work', '사회복지|복지', 'pubadm', ''],
    ['edu', '교육학', 'Education', '교육|교사|사범', 'edu', 'x'],
    ['ling', '언어학', 'Linguistics', '언어', 'lang', ''],
    // 인문학
    ['english', '영문학', 'English Literature', '영어영문|영문|문학|literature', 'engl', ''],
    ['cwrite', '문예창작', 'Creative Writing', '글쓰기|창작|writing', 'engl arts', ''],
    ['history', '역사학', 'History', '역사|사학', 'hist', 'x'],
    ['philo', '철학', 'Philosophy', '철학|윤리', 'philo', ''],
    ['religion', '종교학', 'Religious Studies', '종교', 'philo', ''],
    ['classics', '고전학', 'Classics', '고전|라틴어|그리스', 'lang', ''],
    ['lang', '외국어/문학', 'Foreign Languages and Literatures', '외국어|어문|스페인어|프랑스어|독일어', 'lang', 'x'],
    ['complit', '비교문학', 'Comparative Literature', '비교문학', 'lang engl', ''],
    ['eastasian', '동아시아학', 'East Asian Studies', '동아시아|아시아학|중국학|일본학|한국학', 'area lang', ''],
    ['area', '지역/문화 연구', 'Area and Ethnic Studies', '지역학|미국학|american studies|아프리카|라틴아메리카', 'area', ''],
    ['gender', '젠더학', "Gender and Women's Studies", '여성학|젠더', 'area', ''],
    ['libarts', '자유전공/학제간', 'Liberal Arts, Interdisciplinary Studies', '자유전공|학제간|교양|자기설계|interdisciplinary', 'hum multi', ''],
    // 예술, 미디어
    ['music', '음악', 'Music', '음악|작곡|실용음악|music', 'arts', ''],
    ['film', '영화/영상', 'Film, Media Production', '영화|영상|필름|cinema', 'arts comm', ''],
    ['theater', '연극/공연', 'Theater, Performance', '연극|공연|뮤지컬|acting|theatre', 'arts', ''],
    ['dance', '무용', 'Dance', '무용|춤', 'arts', ''],
    ['design', '디자인', 'Design', '시각디자인|산업디자인|ux|그래픽|graphic', 'arts', '', 'arts'],
    ['fineart', '미술/순수미술', 'Studio Art, Fine Arts', '회화|조소|studio art', 'arts', '', 'arts'],
    ['arthist', '미술사', 'Art History', '미술사', 'arts', ''],
    ['game', '게임 디자인', 'Game Design', '게임', 'arts cs', ''],
    ['anim', '애니메이션', 'Animation', '애니|만화', 'arts', ''],
    ['fashion', '패션', 'Fashion Design', '패션|의상', 'arts', ''],
    ['journalism', '저널리즘', 'Journalism', '기자|언론', 'comm', '', 'comm'],
    ['landscape', '조경', 'Landscape Architecture', '조경', 'arch', ''],
  ];
  // 전공 -> 연방 전공별 자료(Field of Study)의 CIP 코드. '바로|관련' 순, 2자리는 그 분야 전체, 4자리는 그 과정
  // 바로 맞는 과정이 있으면 '있음', 관련 과정만 있으면 '관련 분야 있음', 둘 다 없으면 '없음'(최근 학사 졸업생 없음)
  const MAJOR_CIP = {
    cs: '1101 1107|11', eng: '14|', math: '27|', phys: '40|', bio: '26|', neuro: '2615|4227 2601', cogsci: '3025|4227 3017',
    psych: '42|', econ: '4506|5206 3039', poli: '4510 4509|3020', biz: '52|', hum: '05 16 23 24 38 54|', arts: '50|', comm: '09|',
    health: '51|', arch: '0402|04',
    ai: '|1101 1107', ds: '3070|1101 1107 2705 2706', infosci: '1104|1101 5212', cyber: '|1110 4304 1101 1107', stats: '2705 2706|2703',
    applmath: '2703|2701', actuarial: '|5213 2703 2705', physics: '4008|4002', chem: '4005|', astro: '4002|4008', earth: '4006|4004',
    ocean: '3032|4006 2613', envsci: '0301 3033|03 2613', ee: '1410 1447|', ce: '1409|1447 1101 1107', me: '1419|', cheme: '1407|',
    civil: '1408 1414|', bme: '1405 1445|2612', aero: '1402|', mse: '1418 4010|', ie: '1435 1437|', robot: '1442|1419 1410',
    nuclear: '1423|', molbio: '2602 2604 2605 2608|26', premed: '|26 40', predent: '|26 40', ecol: '2613|0301', pubhealth: '5122|51',
    nursing: '5138|', pharm: '5120 2610|', nutri: '5131 1905 0110 3019|', kines: '3105|', pt: '|3105 5123', speech: '5102|',
    vet: '0109|2607', agri: '01|', polsci: '4510|', ir: '4509 3020|', pubpol: '4404 4405|4510', ppe: '|3801 4510 4506',
    finance: '5208|', acct: '5203|', marketing: '5214 0909|', entre: '5207|', hospitality: '5209|', sportmgmt: '|3105 5202',
    soc: '4511|', anthro: '4502 4503|', geog: '4507|', urban: '0403 4512|', law: '2200|22 4510 3801 5401', crim: '4301 4504|',
    socwork: '4407|', edu: '13|', ling: '1601|', english: '2301 2314|23', cwrite: '2313|2301', history: '54|', philo: '3801|38',
    religion: '3802|39', classics: '1612|', lang: '16|', complit: '|1601 2314', eastasian: '1603|0501', area: '05|', gender: '|0502',
    libarts: '2401 3000|24', music: '5009|', film: '5006|0907', theater: '5005|', dance: '5003|', design: '5004|', fineart: '5007|',
    arthist: '|5007', game: '|5004 1108 5001', anim: '|5004 1108', fashion: '|5004 1909', journalism: '0904|09', landscape: '0406|',
  };
  const CIP_OF = Object.fromEntries(Object.entries(MAJOR_CIP).map(([k, v]) => {
    const [a, b] = v.split('|');
    return [k, { exact: a ? a.split(' ') : [], near: b ? b.split(' ') : [] }];
  }));
  // 학교의 "CIP4.졸업생,..." 문자열을 한 번만 풀어 둠
  function cipMap(s) {
    if (!s.cip) return null;
    if (!s._cip) s._cip = s.cip.split(',').map(x => { const [c, n] = x.split('.'); return [c, Number(n) || 0]; });
    return s._cip;
  }
  // 코드 묶음에 맞는 과정: { n: 연평균 졸업생 합, hit: 맞은 과정 수 }
  function cipHits(list, pats) {
    let n = 0, hit = 0;
    for (const [c, v] of list) if (pats.some(p => c.startsWith(p))) { n += v; hit++; }
    return { n, hit };
  }
  const MAJOR_INFO = Object.fromEntries(MAJOR_ROWS.map(([k, ko, en, alias, pc, ex, uk], i) =>
    [k, { k, ko, en, alias: alias ? alias.split('|') : [], pc: pc ? pc.split(' ') : [], exact: ex === 'x', uk: uk || k, pop: i < 16 }]));
  const MAJORS = MAJOR_ROWS.map(r => [r[0], r[1]]);
  const MAJOR_KO = Object.fromEntries(MAJORS);
  const MAJOR_POP = MAJOR_ROWS.slice(0, 16).map(r => r[0]);
  const HAS = ['major', 'track'];
  // College Scorecard 졸업생 전공 비율 묶음 (tools/scorecard.py PC_KEYS 와 같은 순서, data.js 가 같이 줌)
  // 앞 13개는 서로 겹치지 않아 학교 화면 막대에 쓰고, 뒤는 검색한 세부 전공용(인문학과 겹침)
  const PC_KEYS = (typeof window !== 'undefined' && Array.isArray(window.PC_KEYS) && window.PC_KEYS.length) ? window.PC_KEYS
    : ['cs', 'eng', 'math', 'phys', 'bio', 'psych', 'soc', 'biz', 'hum', 'arts', 'comm', 'health', 'arch'];
  const PC_SHOW = PC_KEYS.slice(0, 13);
  const PC_OF = Object.fromEntries(MAJOR_ROWS.map(r => [r[0], MAJOR_INFO[r[0]].pc.filter(k => PC_KEYS.includes(k))]));
  const PC_KO = {
    cs: '컴퓨터과학', eng: '공학', math: '수학/통계', phys: '물리/화학', bio: '생명과학', psych: '심리학', soc: '사회과학', biz: '경영',
    hum: '인문학', arts: '예술', comm: '미디어', health: '보건/간호', arch: '건축', ag: '농학', env: '환경/자원', area: '지역/문화 연구',
    edu: '교육', lang: '외국어/문학', law: '법학', engl: '영문학', multi: '학제간 전공', kin: '운동/여가', philo: '철학/종교', crim: '범죄/보안',
    pubadm: '행정/사회복지', hist: '역사',
  };

  // 전공 검색: 한국어, 영어, 검색어, 한글 초성(ㄱㅅ → 경제 같은)으로 찾음
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const choOf = t => Array.from(t).map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
  const mnorm = t => String(t || '').toLowerCase().replace(/[\s/().,'\-]/g, '');
  function searchMajors(q, limit) {
    const n = mnorm(q);
    if (!n) return [];
    const onlyCho = /^[ㄱ-ㅎ]+$/.test(n);
    const out = [];
    MAJOR_ROWS.forEach((r, i) => {
      const m = MAJOR_INFO[r[0]];
      const words = [m.ko, m.en, ...m.alias].map(mnorm);
      let score = -1;
      if (onlyCho) {
        const c = choOf(mnorm(m.ko));
        if (c.startsWith(n)) score = 3; else if (c.includes(n)) score = 1;
      } else {
        for (const w of words) {
          if (w === n) { score = Math.max(score, 5); }
          else if (w.startsWith(n)) score = Math.max(score, 4);
          else if (w.includes(n)) score = Math.max(score, 2);
        }
      }
      if (score >= 0) out.push({ k: r[0], score, i });
    });
    out.sort((a, b) => b.score - a.score || a.i - b.i);
    return out.slice(0, limit || 12).map(x => x.k);
  }

  // 한 전공이 이 학교에 있는지: { has: true|false|null, src: 'school'|'sc', share }
  // 학교 조사 자료(majors)가 먼저, 없으면 졸업생 전공 비율(0%면 없음으로 봄)
  function majorState(s, k) {
    const m = s.majors && s.majors[k];
    if (m && m.offered) return { has: HAS.includes(m.offered), src: 'school', m };
    // 연방 전공별 자료: 학교의 학사 과정 목록에서 찾음
    const list = cipMap(s);
    const cp = CIP_OF[k];
    if (list && cp && (cp.exact.length || cp.near.length)) {
      const a = cp.exact.length ? cipHits(list, cp.exact) : { hit: 0, n: 0 };
      if (a.hit) return { has: true, src: 'fos', exact: true, n: a.n };
      const b = cp.near.length ? cipHits(list, cp.near) : { hit: 0, n: 0 };
      if (b.hit) return { has: true, src: 'fos', exact: false, n: b.n };
      return { has: false, src: 'fos' };
    }
    const pks = PC_OF[k] || [];
    if (pks.length && Array.isArray(s.pc)) {
      const vals = pks.map(pk => s.pc[PC_KEYS.indexOf(pk)]).filter(v => v != null);
      if (vals.length) {
        const share = Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100;
        const info = MAJOR_INFO[k] || {};
        return { has: share > 0, src: 'sc', share, group: pks[0], groups: pks, exact: !!info.exact };
      }
    }
    return { has: null };
  }
  // 고른 전공 중 하나라도 있으면 true, 아는 것이 모두 없으면 false, 모르면 null
  function majorHas(s, keys) {
    if (!keys || !keys.length) return null;
    let known = false;
    for (const k of keys) {
      const r = majorState(s, k);
      if (r.has === true) return true;
      if (r.has === false) known = true;
    }
    return known ? false : null;
  }
  // 고른 전공 순서대로 처음 나오는, 학교가 공개한 전공별 합격률
  function majorRate(s, keys) {
    if (!keys || !s.majors) return null;
    for (const k of keys) {
      const m = s.majors[k];
      if (m && m.admitRate != null) return { key: k, rate: m.admitRate, note: m.admitNote || '' };
    }
    return null;
  }
  const MUST_TEST = ['required', 'flexible'];

  // 지금 점수 또는 목표 점수
  function satOf(profile) {
    if (!profile) return null;
    const s = profile.useTarget ? profile.target : profile.sat;
    return s && s.rw && s.math ? { rw: s.rw, math: s.math, total: s.rw + s.math } : null;
  }

  function mid(arr) {
    if (!arr) return null;
    if (arr[1] != null) return arr[1];
    if (arr[0] != null && arr[2] != null) return Math.round((arr[0] + arr[2]) / 2);
    return null;
  }

  // 점수를 낼지 말지: key = required | blind | submit | maybe | skip | nodata | noscore
  function submitAdvice(s, st, sat) {
    if (s.testing === 'blind') return { key: 'blind', label: '안 봄' };
    const must = MUST_TEST.includes(s.testing);
    if (!sat) return { key: must ? 'required' : 'noscore', label: must ? '필수' : '점수 없음' };
    const e = st && st.satEBRW;
    const m = st && st.satMath;
    if (!e || !m || e[0] == null || m[0] == null) return { key: must ? 'required' : 'nodata', label: must ? '필수' : '자료 없음' };
    const p25 = e[0] + m[0];
    const p50 = (mid(e) ?? 0) + (mid(m) ?? 0);
    if (must) return { key: 'required', label: '필수', p25, p50 };
    if (sat.total >= p50) return { key: 'submit', label: '내기', p25, p50 };
    if (sat.total >= p25) return { key: 'maybe', label: '애매', p25, p50 };
    return { key: 'skip', label: '안 내기', p25, p50 };
  }

  // 영역별 위치: below | mid | above
  function sectionPos(score, arr) {
    if (!arr || arr[0] == null || arr[2] == null) return null;
    if (score < arr[0]) return 'below';
    if (score >= arr[2]) return 'above';
    return 'mid';
  }

  // 반환: { tier: 0~4 | null, label, reasons: [..] }
  function chance(s, st, profile, planType) {
    const reasons = [];
    if (!st || st.admitRate == null) return { tier: null, label: '자료 없음', reasons: ['합격률 자료 없음'] };
    // 미국 시민권자/영주권자는 국내 지원자: 전체 합격률, 국제학생 재정지원 규칙은 해당 없음
    const domestic = !!(profile && (profile.citizen === 'us' || profile.citizen === 'pr'));
    // 국제학생 합격률(CDS C1 국제학생 줄)이 있으면 그걸 기준으로
    const useIntl = !domestic && !!(st.intl && st.intl.rate != null);
    let r = useIntl ? st.intl.rate : st.admitRate;
    const fed = st.src === 'sc' ? ' (연방 자료)' : '';
    reasons.push(useIntl ? `국제학생 합격률 ${r}% (전체 ${st.admitRate}%)` : `전체 합격률 ${r}%${fed}`);
    if (domestic) reasons.push('미국 시민권/영주권: 국내 지원자 기준');
    // 전공(단과대)별 합격률을 학교가 공개했으면, 더 낮은 쪽을 기준으로
    const keys = profile && profile.majors;
    const mr = majorRate(s, keys);
    if (mr) {
      reasons.push(`${MAJOR_KO[mr.key]} 쪽 합격률 ${mr.rate}%${mr.rate < r ? ' (이걸 기준으로)' : ''}`);
      if (mr.rate < r) r = mr.rate;
    }
    if (majorHas(s, keys) === false) reasons.push('고른 전공이 이 학교엔 없어요');
    const base = r >= 50 ? 4 : r >= 30 ? 3 : r >= 15 ? 2 : r >= 8 ? 1 : 0;
    let adj = 0;

    const sat = satOf(profile);
    const adv = submitAdvice(s, st, sat);
    const counts = sat && (adv.key === 'required' || adv.key === 'submit');
    if (adv.key === 'blind') {
      reasons.push('SAT는 안 봐요');
    } else if (!sat) {
      reasons.push(MUST_TEST.includes(s.testing) ? 'SAT 필수인데 점수가 아직 없어요' : 'SAT 점수 없이 판단');
    } else if (counts && st.satEBRW && st.satMath) {
      const pe = sectionPos(sat.rw, st.satEBRW);
      const pm = sectionPos(sat.math, st.satMath);
      if (pe === 'below' || pm === 'below') {
        adj -= 1;
        const which = [pe === 'below' ? `RW ${sat.rw} < ${st.satEBRW[0]}` : null, pm === 'below' ? `Math ${sat.math} < ${st.satMath[0]}` : null].filter(Boolean).join(', ');
        reasons.push(`SAT 하위 25%선 아래 (${which})`);
      } else if (pe === 'above' && pm === 'above') {
        adj += 1;
        reasons.push('SAT 두 영역 모두 상위 25%선 이상');
      } else if (pe && pm) {
        reasons.push('SAT 중간 50% 안');
      }
    } else if (adv.key === 'nodata') {
      reasons.push('SAT 통계 자료가 없어 점수는 판단에서 빠져요');
    } else if (sat && !counts) {
      reasons.push('점수를 안 내면 SAT는 판단에서 빠져요');
    }

    if (profile && profile.needAid && !domestic) {
      if (s.intlAid === 'need-aware') { adj -= 1; reasons.push('국제학생 need-aware인데 재정지원 신청'); }
      else if (s.intlAid === 'limited' && !s.public) { adj -= 1; reasons.push('국제학생 재정지원이 적어 신청자 합격이 더 어려움'); }
      else if (s.intlAid === 'none' || (s.intlAid === 'limited' && s.public)) reasons.push('합격해도 국제학생 필요 기반 재정지원은 거의 없음 (장학금은 따로)');
      else if (s.intlAid === 'need-blind') reasons.push('need-blind라 재정지원 신청이 합격에 영향 없음');
    }

    if (planType === 'ED' || planType === 'ED2') {
      if (st.ed && st.ed.rate != null) {
        if (st.ed.rate >= st.admitRate * 1.5) { adj += 1; reasons.push(`ED 합격률 ${st.ed.rate}% (실제 이점은 이보다 작음)`); }
        else reasons.push(`ED 합격률 ${st.ed.rate}%`);
      }
    } else if (['EA', 'REA', 'SCEA'].includes(planType) && st.ea && st.ea.rate != null) {
      reasons.push(`${planType} 합격률 ${st.ea.rate}%`);
    }

    if (!useIntl && !domestic) reasons.push(s.public ? '국제학생 합격률 자료가 없어요. 공립대는 보통 주 밖 지원자에게 더 어려워요' : '국제학생 합격률 자료가 없어요. 사립대는 보통 전체보다 낮아요');
    if (profile && profile.needAid && !domestic && s.intlAid == null && s.tier === 'broad') reasons.push('국제학생 재정지원 자료 없음 (학교 확인)');

    let tier = Math.max(0, Math.min(4, base + adj));
    if (r < 15) tier = Math.min(tier, 2);
    return { tier, label: TIERS[tier], reasons };
  }

  // 리스트 균형: 단계별 개수
  function balance(items) {
    const n = [0, 0, 0, 0, 0];
    let unknown = 0;
    for (const it of items) { if (it.tier == null) unknown++; else n[it.tier]++; }
    return { n, unknown, safe: n[3] + n[4] };
  }

  // 12월 시나리오: 얼리로 고른 학교마다 결과별 다음 수
  function scenarios(schools, picks) {
    const chosen = schools.filter(s => ['ED', 'EA', 'REA', 'SCEA'].includes(picks[s.id]) && plan(s, picks[s.id]));
    const restr = chosen.find(s => RESTRICT.includes(picks[s.id]));
    const ed2Blocked = restr && restr.ed2Elsewhere === false;
    const ed2 = schools.filter(s => picks[s.id] !== 'X' && plan(s, 'ED2'));
    return chosen.map(s => {
      const t = picks[s.id];
      const opts = ed2Blocked ? [] : ed2.filter(x => x.id !== s.id);
      return { school: s, type: t, binding: t === 'ED', ed2: opts, ed2Blocked: !!ed2Blocked };
    });
  }

  /* ───── 시험 정책: 이 SAT 날짜가 얼리에 들어가는지 ───── */
  const MONTH_NUM = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
  function monthOf(name) {
    if (!name) return null;
    return MONTH_NUM[String(name).toLowerCase().trim()] ?? null;
  }
  // 지원하는 해 가을 시험 기준. 정책이 없으면 null
  function satCountsForEarly(policy, date) {
    const m = monthOf(policy && policy.lastSatEarly);
    if (!m || !date) return null;
    return date.getMonth() + 1 <= m;
  }

  /* ───── 원서 비용 (College Board 2026-27 요금) ───── */
  const FEES = { cssFirst: 25, cssMore: 16, satReport: 15, satFree: 4 };

  function usesCSS(s) {
    const r = s.req || {};
    if (r.cssCode) return true;
    const f = (s.aidForms || []).join(' ');
    if (!/CSS Profile/i.test(f)) return false;
    return !/neither required nor accepted|not (use|accept|require)|no CSS/i.test(f);
  }

  // 고른 학교들의 원서비, CSS Profile, SAT 점수 보내기 비용
  function appCost(schools, picks, profile) {
    const sat = satOf(profile);
    const rows = [];
    let cssNow = 0;
    let cssAfter = 0;
    let satNow = 0;
    for (const s of schools) {
      const p = picks[s.id];
      if (!p || p === 'X' || s.own) continue;
      const fee = s.req && typeof s.req.fee === 'number' ? s.req.fee : null;
      let css = null;
      if (profile && profile.needAid && usesCSS(s)) {
        css = s.aidAfter ? 'after' : 'now';
        if (css === 'now') cssNow++; else cssAfter++;
      }
      const adv = submitAdvice(s, s.stats, sat);
      const sends = adv.key === 'required' || adv.key === 'submit';
      let satSend = null;
      if (sends) {
        satSend = s.policy && s.policy.selfReport === true ? 'after' : 'now';
        if (satSend === 'now') satNow++;
      }
      rows.push({ s, fee, css, satSend });
    }
    const cssCost = cssNow ? FEES.cssFirst + FEES.cssMore * (cssNow - 1) : 0;
    const satCost = Math.max(0, satNow - FEES.satFree) * FEES.satReport;
    const feeKnown = rows.reduce((a, r) => a + (r.fee || 0), 0);
    const feeUnknown = rows.filter(r => r.fee == null).length;
    return { rows, cssNow, cssAfter, cssCost, satNow, satCost, feeKnown, feeUnknown, total: feeKnown + cssCost + satCost };
  }

  /* ───── 세계 순위 ───── */
  // "=16" → 16, "201-250" → 201, "unranked"/null → null
  function rankNum(r) {
    if (r == null) return null;
    const m = String(r).match(/\d+/);
    return m ? Number(m[0]) : null;
  }
  // 서울대와 비교: above | below | same | null (구간 순위는 아래 끝으로 비교)
  function vsRef(r, ref) {
    const a = rankNum(r);
    const b = rankNum(ref);
    if (a == null || b == null) return null;
    const hi = String(r).includes('-') ? Number(String(r).split('-').pop()) : a;
    if (hi < b) return 'above';
    if (a > b) return 'below';
    if (a === b && hi === b) return 'same';
    return null;
  }

  /* ───── 영국 (UCAS) ───── */
  // list: [{ school: 'uk-oxford', course: 'psych' }, ...]
  function ucasCheck(list) {
    const issues = [];
    if (list.length > 5) issues.push({ level: 'bad', msg: `UCAS는 최대 5개까지예요 (지금 ${list.length}개)` });
    const ox = list.filter(x => x.school === 'uk-oxford');
    const cam = list.filter(x => x.school === 'uk-cambridge');
    if (ox.length && cam.length) issues.push({ level: 'bad', msg: 'Oxford와 Cambridge는 같은 해에 하나만 지원할 수 있어요' });
    if (ox.length > 1) issues.push({ level: 'bad', msg: 'Oxford는 과정 하나만 지원할 수 있어요' });
    if (cam.length > 1) issues.push({ level: 'bad', msg: 'Cambridge는 과정 하나만 지원할 수 있어요' });
    if (ox.length || cam.length) issues.push({ level: 'warn', msg: 'Oxford나 Cambridge를 넣으면 UCAS 지원서를 10월 15일까지 내야 해요' });
    return issues;
  }

  // 영국 과정 가능성: 과정 오퍼 비율(공식 통계) 기준 + SAT 최소 기준
  function ukChance(school, course, profile) {
    const reasons = [];
    if (!course) return { tier: null, label: '자료 없음', reasons: ['과정 자료 없음'] };
    const sat = satOf(profile);
    const min = course.satMin != null ? course.satMin : school.satMin;
    let adj = 0;
    if (sat && min) {
      if (sat.total < min) { adj -= 1; reasons.push(`SAT ${sat.total}, 학교 기준 ${min}에 못 미침`); }
      else reasons.push(`SAT ${sat.total}, 학교 기준 ${min} 넘음`);
    } else if (min) reasons.push(`SAT 기준 ${min}`);
    if (profile && profile.needAid) reasons.push('국제학생 장학금이 거의 없어요');
    if (course.offerRate == null) {
      reasons.unshift('과정 경쟁률 자료 없음');
      return { tier: null, label: '자료 없음', reasons };
    }
    const r = course.offerRate;
    reasons.unshift(`과정 오퍼 비율 ${r}% (국제학생은 보통 더 낮아요)`);
    const base = r >= 50 ? 4 : r >= 30 ? 3 : r >= 15 ? 2 : r >= 8 ? 1 : 0;
    let tier = Math.max(0, Math.min(4, base + adj));
    if (r < 15) tier = Math.min(tier, 2);
    return { tier, label: TIERS[tier], reasons };
  }

  /* ───── 나와 맞는 정도 (추천순) ───── */
  // 점수는 정렬용. reasons: [{ t: 문장, v: +1 | -1 }]
  const SIZE_OF = n => (n == null ? null : n < 5000 ? 'small' : n < 15000 ? 'mid' : 'large');
  function fit(s, profile, ch) {
    const p = profile || {};
    const reasons = [];
    let score = 50;
    const add = (v, t, pts) => { score += pts; if (t) reasons.push({ t, v }); };
    const keys = p.majors || [];
    if (keys.length) {
      const states = keys.map(k => [k, majorState(s, k)]);
      const sure = states.find(([, r]) => r.has === true && (r.src === 'school' || r.exact));
      // 학교 자료나 과정 목록에서 없다고 나온 건 확실한 편, 넓은 분야 비율로만 없다고 나온 건 덜 확실
      const near = states.find(([, r]) => r.has === true);
      if (sure) add(1, `${MAJOR_KO[sure[0]]} 있음`, 20);
      else if (near) add(1, `${MAJOR_KO[near[0]]} 관련 분야 있음`, 10);
      else if (states.some(([, r]) => r.has === false && (r.src === 'school' || r.src === 'fos'))) add(-1, '고른 전공이 없음', -45);
      else if (states.some(([, r]) => r.has === false)) add(-1, '고른 전공 쪽 졸업생 없음', -30);
    }
    const loc = s.loc || {};
    if (p.regions && p.regions.length && loc.region) {
      if (p.regions.includes(loc.region)) add(1, REGION_KO[loc.region], 8); else add(-1, `${REGION_KO[loc.region]} (원하는 지역 아님)`, -10);
    }
    if (p.kind && s.kind) {
      if (p.kind === s.kind) add(1, s.kind === 'lac' ? '리버럴 아츠' : '종합대', 8); else add(-1, s.kind === 'lac' ? '리버럴 아츠' : '종합대', -8);
    }
    const sz = SIZE_OF(s.size);
    if (p.size && sz) {
      if (p.size === sz) add(1, SIZE_KO[sz], 5); else add(-1, SIZE_KO[sz], -5);
    }
    if (p.setting && s.set) {
      const want = p.setting === 'rural' ? ['town', 'rural'] : [p.setting];
      if (want.includes(s.set)) add(1, SET_KO[s.set], 5); else add(-1, SET_KO[s.set], -5);
    }
    const domestic = p.citizen === 'us' || p.citizen === 'pr';
    if (p.needAid && !domestic) {
      if (s.intlAid === 'need-blind' && s.meetsNeed !== false) add(1, '국제학생 need-blind', 18);
      else if (s.meetsNeed === true) add(1, '필요 금액 전액 충족', 12);
      else if (s.intlAid === 'need-aware') add(0, null, 4);
      else if (s.intlAid === 'limited') add(-1, '국제학생 재정지원 적음', -15);
      else if (s.intlAid === 'none') add(-1, '국제학생 재정지원 없음', -30);
      else add(0, null, -8);
    }
    const cost = s.stats && s.stats.coa && (s.stats.coa.direct || s.stats.coa.total);
    if (p.budget && cost && !(p.needAid && !domestic && (s.intlAid === 'need-blind' || s.meetsNeed === true))) {
      if (cost <= p.budget) add(1, '예산 안', 10);
      else if (cost > p.budget * 1.25) add(-1, '예산보다 비쌈', -18);
    }
    if (ch && ch.tier != null) add(0, null, [-6, -2, 3, 6, 4][ch.tier]);
    if (s.tier === 'deep') add(0, null, 4);
    return { score, reasons };
  }
  const REGION_KO = { ne: '동북부', mw: '중서부', s: '남부', w: '서부' };
  const SIZE_KO = { small: '작은 학교', mid: '중간 규모', large: '큰 학교' };
  const SET_KO = { city: '도시', suburb: '교외', town: '소도시', rural: '시골' };

  /* ───── 마감 시각을 한국 시간으로 ───── */
  // 미국 서머타임: 3월 둘째 일요일 ~ 11월 첫째 일요일, 영국: 3월 마지막 일요일 ~ 10월 마지막 일요일
  function nthSunday(y, m, n) { const d = new Date(Date.UTC(y, m, 1)); const first = (7 - d.getUTCDay()) % 7; return 1 + first + (n - 1) * 7; }
  function lastSunday(y, m) { const d = new Date(Date.UTC(y, m + 1, 0)); return d.getUTCDate() - d.getUTCDay(); }
  function usDst(y, m, day) {
    const a = nthSunday(y, 2, 2);
    const b = nthSunday(y, 10, 1);
    const v = m * 100 + day;
    return v >= 200 + a && v < 1000 + b;
  }
  function ukDst(y, m, day) {
    const v = m * 100 + day;
    return v >= 200 + lastSunday(y, 2) && v < 900 + lastSunday(y, 9);
  }
  // date(그 학교 마감일), 기준 시각 → 한국 시각 Date (UTC+9). zone: 'kst' | 'pt' | 'et' | 'uk'
  function toKst(date, zone, hh, mm) {
    if (!date) return null;
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    let off;
    if (zone === 'kst') off = 9;
    else if (zone === 'pt') off = usDst(y, m, d) ? -7 : -8;
    else if (zone === 'et') off = usDst(y, m, d) ? -4 : -5;
    else if (zone === 'uk') off = ukDst(y, m, d) ? 1 : 0;
    else return null;
    const utc = Date.UTC(y, m, d, hh, mm) - off * 3600000;
    const k = new Date(utc + 9 * 3600000);
    return new Date(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate(), k.getUTCHours(), k.getUTCMinutes());
  }
  // 학교 마감 규칙: 커먼앱은 지원자 시간 밤 11:59, UC 원서는 태평양 시간, UCAS 는 영국 시간 18:00
  function deadlineRule(s) {
    const app = String((s.req && s.req.application) || '');
    if (/UC Application/i.test(app) || (s.commonApp === false && /^(ucla|ucsd|ucdavis|uci|ucsb|berkeley)$/.test(s.id))) return { zone: 'pt', hh: 23, mm: 59, basis: '태평양 시간 밤 11:59' };
    if (s.ucasInst || String(s.id).startsWith('uk-')) return { zone: 'uk', hh: 18, mm: 0, basis: '영국 시간 오후 6시' };
    if (s.commonApp === true) return { zone: 'kst', hh: 23, mm: 59, basis: '커먼앱은 지원자 시간 기준' };
    return null;
  }
  function kstLabel(k) {
    if (!k) return '';
    const h = k.getHours();
    const ap = h < 12 ? '오전' : h >= 18 ? '밤' : '오후';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${k.getMonth() + 1}/${k.getDate()} ${ap} ${h12}:${String(k.getMinutes()).padStart(2, '0')}`;
  }

  /* ───── 달력 파일 (.ics) ───── */
  function icsEsc(t) { return String(t || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\n/g, '\\n'); }
  function ymd(d) { return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }
  // 한국 시각(필드값) -> UTC "YYYYMMDDTHHMMSSZ" (한국은 서머타임이 없어 늘 UTC+9)
  function utcOfKst(k, addMin) {
    const t = new Date(Date.UTC(k.getFullYear(), k.getMonth(), k.getDate(), k.getHours(), k.getMinutes() + (addMin || 0)) - 9 * 3600000);
    const p2 = n => String(n).padStart(2, '0');
    return `${t.getUTCFullYear()}${p2(t.getUTCMonth() + 1)}${p2(t.getUTCDate())}T${p2(t.getUTCHours())}${p2(t.getUTCMinutes())}00Z`;
  }
  // events: [{ uid, title, date: Date, time: Date(한국 시각 필드) | null, desc }], stamp: 지금(한국 시각)
  function ics(events, stamp) {
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//early-round//college-planner//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:대학 지원 마감'];
    const ds = utcOfKst(stamp);
    for (const e of events) {
      L.push('BEGIN:VEVENT', `UID:${e.uid}@early-round`, `DTSTAMP:${ds}`);
      if (e.time) {
        L.push(`DTSTART:${utcOfKst(e.time)}`, `DTEND:${utcOfKst(e.time, 30)}`);
      } else {
        const n = new Date(e.date.getFullYear(), e.date.getMonth(), e.date.getDate() + 1);
        L.push(`DTSTART;VALUE=DATE:${ymd(e.date)}`, `DTEND;VALUE=DATE:${ymd(n)}`);
      }
      L.push(`SUMMARY:${icsEsc(e.title)}`);
      if (e.desc) L.push(`DESCRIPTION:${icsEsc(e.desc)}`);
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, 'TRIGGER:-P7D', 'END:VALARM');
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(e.title)}`, 'TRIGGER:-P1D', 'END:VALARM');
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }

  /* ───── 글자 수 ───── */
  function chars(str) { return [...String(str || '')].length; }
  function words(str) { const t = String(str || '').trim(); return t ? t.split(/\s+/).length : 0; }

  const api = {
    EARLY, RESTRICT, BINDING, ORDER, SLOTS, TIERS, parse, shifted, dday, md, notifyKo, plan, sortPlans, check, slotOf,
    wouldConflict, satOf, submitAdvice, sectionPos, chance, balance, scenarios, chars, words,
    monthOf, satCountsForEarly, FEES, usesCSS, appCost, MAJORS, MAJOR_KO, MAJOR_INFO, MAJOR_POP, MAJOR_CIP, searchMajors, majorHas, majorRate, rankNum, vsRef, ucasCheck, ukChance,
    DATA_YEAR, setShift, getShift, seasonOf, PC_KEYS, PC_SHOW, PC_OF, PC_KO, majorState, fit, REGION_KO, SIZE_KO, SET_KO, SIZE_OF,
    toKst, deadlineRule, kstLabel, ics,
  };
  root.Core = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

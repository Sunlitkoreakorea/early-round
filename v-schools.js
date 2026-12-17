// 찾기 탭: 검색, 조건, 정렬, 목록 + 학교 화면
(() => {
  'use strict';
  const E = window.EP;
  const { C, st, $, esc, chip, tierChip, ddTxt } = E;

  const DOCS = [
    ['supp', '보충 에세이'],
    ['rec', '추천서'],
    ['eng', '영어 시험'],
    ['test', '점수 보내기'],
    ['aid', '재정 서류'],
    ['intv', '인터뷰 신청'],
    ['fee', '원서비'],
  ];
  const SUPP_TYPE = { why: 'Why 학교/전공', community: '공동체', intellectual: '지적 호기심', background: '배경/정체성', activity: '활동 설명', short: '짧은 답', other: '기타' };
  const SUPP_STATUS = [['', '아직'], ['draft', '초안'], ['done', '완성']];
  const FIELD = {
    plans: '일정', aidDeadlines: '재정 서류 마감', meetsNeed: '전액 충족', intlAid: '재정지원 방식', supplements: '보충 에세이',
    cogsci: '인지과학', interview: '인터뷰', english: '영어 시험', testing: '시험', testingNote: '시험', ed2Elsewhere: '다른 학교 ED2',
    publicEA: '공립 EA', commonApp: '커먼앱', aidForms: '재정 서류', notifyDate: '발표일', earlyRule: '얼리 규칙', rank: '세계 순위',
  };
  const PC_NAME = C.PC_KO;
  const SET_TXT = { city: '도시', suburb: '교외', town: '소도시', rural: '시골' };

  // 확인 못 한 칸 이름을 한국어로
  function fieldKo(k) {
    if (FIELD[k]) return FIELD[k];
    const rules = [
      [/notif/i, '발표일'], [/netprice/i, '순비용 계산기'], [/\bcoa\b|tuition|housing|\bcost\b/i, '1년 비용'], [/^(majors\.)?(cs|neuro|psych|bio|eng|econ|cogsci)(\.|$)|major/i, '전공'], [/fee/i, '원서비'], [/interview/i, '인터뷰'],
      [/supplement|short take|essay|prompt|member question/i, '보충 에세이'], [/english|toefl|ielts|duolingo/i, '영어 시험'],
      [/cogsci|cognitive/i, '인지과학'], [/aid|css|need|finaid|meets/i, '재정지원'], [/rec/i, '추천서'],
      [/sat|act|test/i, '시험 통계'], [/plans|deadline|ed2|date/i, '일정'], [/rank|qs|the\b/i, '세계 순위'],
      [/firstyear|intl|applied|admit|\bed\b|\bea\b|c2[12]|h6|b2|cds/i, '통계'], [/application|platform|coalition|questbridge/i, '지원서'],
      [/midyear/i, '중간 성적표'], [/counselor/i, '추천서'], [/portfolio/i, '추가 자료'], [/lat|lon|location/i, '위치'],
    ];
    for (const [re, ko] of rules) if (re.test(k)) return ko;
    return k;
  }

  // 인터뷰가 있는 학교인지 (문장에 "no ... interview", "does not conduct interviews" 등이 있으면 없음)
  function hasInterview(text) {
    if (!text) return false;
    if (/^\s*none\b/i.test(text)) return false;
    if (/\b(no|not|does not|doesn't)\b[^.;]*\binterviews?\b/i.test(text)) return false;
    return /interview/i.test(text);
  }

  // 학교별로 실제 해당하는 서류만
  function docsFor(s) {
    if (s.own || s.tier === 'broad') return DOCS.filter(([k]) => ['supp', 'rec', 'eng', 'test', 'aid', 'fee'].includes(k));
    const r = s.req || {};
    const out = [];
    const supp = r.supplements || [];
    if (supp.length) out.push(['supp', `보충 에세이 ${supp.reduce((a, x) => a + (x.count || 1), 0)}개`]);
    const tr = r.teacherRecs;
    if (tr && tr.required) out.push(['rec', `추천서: 선생님 ${tr.required}${tr.otherRequired ? ` + 기타 ${tr.otherRequired}` : ''}${r.counselorRec ? ' + 카운슬러' : ''}`]);
    else if (!(tr && tr.required === 0)) out.push(['rec', '추천서']);
    if (s.english && !/not required|no english|not mandatory/i.test(s.english)) out.push(['eng', '영어 시험']);
    const adv = C.submitAdvice(s, s.stats, C.satOf(st.profile));
    if (adv.key === 'required' || adv.key === 'submit' || adv.key === 'maybe') out.push(['test', '점수 보내기']);
    if (st.profile.needAid || (s.aidForms && s.aidForms.length)) out.push(['aid', s.aidAfter ? '재정 서류 (합격 후)' : '재정 서류']);
    if (hasInterview(r.interview || s.interview)) out.push(['intv', '인터뷰']);
    out.push(['fee', r.fee ? `원서비 $${r.fee}` : '원서비']);
    return out;
  }

  /* ───── 찾기: 항목, 조건, 정렬 ───── */
  const FILTERS = [
    ['ctry', '나라', [['us', '미국'], ['uk', '영국'], ['in', '캐나다와 아시아']]],
    ['rg', '미국 지역', [['ne', '동북부'], ['mw', '중서부'], ['s', '남부'], ['w', '서부']]],
    ['kind', '종류', [['univ', '종합대'], ['lac', '리버럴 아츠']]],
    ['ctrl', '설립', [['priv', '사립'], ['pub', '공립']]],
    ['size', '학부생 수', [['small', '5천 명 아래'], ['mid', '5천~1만 5천'], ['large', '1만 5천 넘음']]],
    ['set', '환경', [['city', '도시'], ['suburb', '교외'], ['rural', '소도시와 시골']]],
    ['adm', '합격률', [['a10', '10% 아래'], ['a25', '10~25%'], ['a50', '25~50%'], ['a100', '50% 넘음']]],
    ['cost', '1년 비용', [['c60', '6만 달러 이하'], ['c80', '8만 달러 이하']]],
    ['aid', '국제학생 재정지원', [['blind', 'need-blind'], ['full', '전액 충족'], ['known', '자료 있는 곳']]],
    ['early', '얼리', [['ED', 'ED 있음'], ['EA', 'EA 있음'], ['REA', 'REA/SCEA 있음'], ['ED2', 'ED2 있음']]],
    ['test', 'SAT', [['required', '필수'], ['optional', '선택'], ['blind', '안 봄']]],
    ['more', '그 밖', [['maj', '내 전공 있음'], ['deep', '자세한 정보 있음'], ['mine', '내 목록만'], ['nowomen', '여대 빼기']]],
  ];
  const US_ONLY = ['rg', 'kind', 'ctrl', 'size', 'set', 'adm', 'cost', 'aid', 'early', 'test'];
  const SORTS = [['fit', '나와 맞는 순'], ['adm', '합격률 낮은 순'], ['admUp', '합격률 높은 순'], ['cost', '1년 비용 낮은 순'], ['rank', '세계 순위 순'], ['due', '마감 빠른 순'], ['name', '이름 순']];
  const PAGE = 60;
  let shown = PAGE;

  const norm = t => String(t || '').toLowerCase().normalize('NFC').replace(/[\s.,\-&'’()]/g, '');
  function hay(it) {
    const s = it.s;
    if (!s._hay) {
      const loc = s.loc || {};
      s._hay = norm([s.name, s.full, s.ko, s.alias, loc.city, loc.state, s.city, s.country, s.id].filter(Boolean).join('|'));
    }
    return s._hay;
  }

  function items() {
    return E.all().map(s => ({ t: 'us', s }))
      .concat((window.UK || []).map(s => ({ t: 'uk', s })))
      .concat((window.INTL_OPTS || []).map(s => ({ t: 'in', s })));
  }
  const fOn = (k, v) => (st.find.f[k] || []).includes(v);
  const fAny = k => (st.find.f[k] || []).length > 0;

  function inMine(it) {
    if (it.t === 'us') return E.inList(it.s);
    if (it.t === 'uk') return (st.ucas || []).some(x => x.school === it.s.id) || !!st.saved[it.s.id];
    return !!st.saved[it.s.id];
  }

  function passUs(s) {
    const f = st.find.f;
    const has = (k, fn) => !fAny(k) || f[k].some(fn);
    const loc = s.loc || {};
    if (!has('rg', v => loc.region === v)) return false;
    if (!has('kind', v => s.kind === v)) return false;
    if (!has('ctrl', v => (v === 'pub' ? !!s.public : s.public === false))) return false;
    if (!has('size', v => C.SIZE_OF(s.size) === v)) return false;
    if (!has('set', v => (v === 'rural' ? ['town', 'rural'].includes(s.set) : s.set === v))) return false;
    const r = s.stats && s.stats.admitRate;
    if (!has('adm', v => r != null && (v === 'a10' ? r < 10 : v === 'a25' ? r >= 10 && r < 25 : v === 'a50' ? r >= 25 && r < 50 : r >= 50))) return false;
    const cost = s.stats && s.stats.coa && (s.stats.coa.direct || s.stats.coa.total);
    if (!has('cost', v => cost && cost <= (v === 'c60' ? 60000 : 80000))) return false;
    if (!has('aid', v => (v === 'blind' ? s.intlAid === 'need-blind' : v === 'full' ? s.meetsNeed === true : !!s.intlAid))) return false;
    const types = (s.plans || []).map(p => p.type);
    if (!has('early', v => (v === 'REA' ? types.includes('REA') || types.includes('SCEA') : types.includes(v)))) return false;
    if (!has('test', v => (v === 'required' ? ['required', 'flexible'].includes(s.testing) : s.testing === v))) return false;
    return true;
  }

  function pass(it) {
    const f = st.find.f;
    if (fAny('ctry') && !f.ctry.includes(it.t)) return false;
    const usOnly = US_ONLY.some(fAny);
    if (it.t !== 'us' && usOnly) return false;
    if (it.t === 'us' && !passUs(it.s)) return false;
    if (fOn('more', 'mine') && !inMine(it)) return false;
    if (it.t === 'us' && fOn('more', 'maj') && C.majorHas(it.s, st.profile.majors) === false) return false;
    if (it.t === 'us' && fOn('more', 'deep') && it.s.tier === 'broad') return false;
    if (it.t === 'us' && fOn('more', 'nowomen') && it.s.women) return false;
    const q = norm(st.find.q);
    if (q && !hay(it).includes(q)) return false;
    return true;
  }

  const rankOf = s => C.rankNum(s.rank && s.rank.qs);
  function costOf(it) { const s = it.s; return it.t === 'us' && s.stats && s.stats.coa ? (s.stats.coa.direct || s.stats.coa.total || null) : null; }
  function admOf(it) { return it.t === 'us' && it.s.stats ? it.s.stats.admitRate : null; }
  function dueOf(it) {
    if (it.t === 'us') { const kp = E.keyPlan(it.s); return kp ? E.due(it.s, kp) : null; }
    if (it.t === 'uk') return it.s.deadline ? C.shifted(it.s.deadline) : null;
    return null;
  }
  function fitOf(it) {
    if (it.t !== 'us') return { score: 46 + (inMine(it) ? 6 : 0), reasons: [] };
    if (it.s.own) return { score: 60, reasons: [] };
    if (!it.s._fit || it.s._fitKey !== fitKey) { it.s._fit = C.fit(it.s, st.profile, E.chanceOf(it.s)); it.s._fitKey = fitKey; }
    return it.s._fit;
  }
  let fitKey = '';
  function sorted(list) {
    fitKey = JSON.stringify([st.profile, st.picks]);
    const by = st.find.sort || 'fit';
    const last = v => (v == null ? Infinity : v);
    const cmp = {
      fit: (a, b) => fitOf(b).score - fitOf(a).score || last(rankOf(a.s)) - last(rankOf(b.s)),
      adm: (a, b) => last(admOf(a)) - last(admOf(b)),
      admUp: (a, b) => (admOf(b) ?? -1) - (admOf(a) ?? -1),
      cost: (a, b) => last(costOf(a)) - last(costOf(b)),
      rank: (a, b) => last(rankOf(a.s)) - last(rankOf(b.s)),
      due: (a, b) => last(dueOf(a) && +dueOf(a)) - last(dueOf(b) && +dueOf(b)),
      name: (a, b) => a.s.name.localeCompare(b.s.name),
    }[by] || (() => 0);
    return list.slice().sort((a, b) => cmp(a, b) || a.s.name.localeCompare(b.s.name));
  }
  function filtered() { return sorted(items().filter(pass)); }

  /* ───── 목록 ───── */
  function rowHtml(it, on, bad) {
    const s = it.s;
    if (it.t === 'uk') {
      const d = s.deadline ? C.shifted(s.deadline) : null;
      const cnt = (st.ucas || []).filter(x => x.school === s.id).length;
      return `<a class="row${on ? ' on' : ''}" href="#s/${encodeURIComponent(s.id)}">
        <span class="star">${st.saved[s.id] ? '♥' : ''}</span>
        <span class="nm">${esc(s.name)}<small>${esc(s.city || '')}, 영국</small></span>
        <span class="chips"><span class="chip ${cnt ? 't-ED' : 'ghost'}">UCAS${cnt > 1 ? ` ${cnt}` : ''}</span></span>
        <span class="tb"></span>
        <span class="dd">${d ? ddTxt(C.dday(d, E.today())) : ''}</span></a>`;
    }
    if (it.t === 'in') {
      return `<a class="row${on ? ' on' : ''}" href="#s/${encodeURIComponent(s.id)}">
        <span class="star">${st.saved[s.id] ? '♥' : ''}</span>
        <span class="nm">${esc(s.name)}<small>${esc(s.city || '')}${s.country && s.country !== s.city ? `, ${esc(s.country)}` : ''}</small></span>
        <span class="chips"></span><span class="tb"></span><span class="dd"></span></a>`;
    }
    const p = E.pickOf(s);
    const chips = p && p !== 'X'
      ? chip(p)
      : C.sortPlans(s.plans || []).filter(x => x.type !== 'RD').map(x => chip(x.type, 'ghost')).join('');
    const kp = E.keyPlan(s);
    const n = kp && p !== 'X' ? C.dday(E.due(s, kp), E.today()) : null;
    const ch = s.own ? null : E.chanceOf(s);
    const noMaj = C.majorHas(s, st.profile.majors) === false;
    const loc = s.loc ? `${s.loc.city}, ${s.loc.state}` : '';
    const r = s.stats && s.stats.admitRate != null ? `합격 ${s.stats.admitRate}%` : '';
    const sub = [loc, r].filter(Boolean).join(', ');
    return `<a class="row${on ? ' on' : ''}${p === 'X' ? ' x' : ''}${noMaj ? ' nomaj' : ''}" href="#s/${encodeURIComponent(s.id)}">
      <span class="star">${E.isStar(s) ? '★' : E.inList(s) ? '♥' : ''}</span>
      <span class="nm">${esc(s.name)}${bad ? '<span class="bad" title="충돌"></span>' : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      <span class="chips">${chips}</span>
      <span class="tb">${ch && ch.tier != null ? `<i class="tdot t${ch.tier}" title="${ch.label}"></i>` : ''}</span>
      <span class="dd">${ddTxt(n)}</span>
    </a>`;
  }

  function nFilters() { return Object.values(st.find.f).reduce((a, v) => a + (Array.isArray(v) ? v.length : 0), 0); }
  function chipsHtml() {
    const out = [];
    for (const [k, , opts] of FILTERS) for (const [v, l] of opts) if (fOn(k, v)) out.push(`<button type="button" class="fchip" data-frm="${k}|${v}">${esc(l)} ×</button>`);
    return out.join('');
  }

  let lastRes = null;
  let lastSel = null;
  function rowsHtml(list, selId) {
    const bad = new Set((lastRes ? lastRes.issues : []).filter(i => i.level === 'bad').flatMap(i => i.ids));
    let html = list.slice(0, shown).map(it => rowHtml(it, it.s.id === selId, bad.has(it.s.id))).join('');
    if (!list.length) html = `<p class="empty">${st.find.q ? '맞는 학교가 없어요' : '조건에 맞는 학교가 없어요'}</p>`;
    if (list.length > shown) html += `<button type="button" class="ghostBtn moreRows" data-more>${list.length - shown}곳 더 보기</button>`;
    return html;
  }

  function renderList(selId, res) {
    lastRes = res;
    lastSel = selId;
    const list = filtered();
    const total = items().length;
    const n = nFilters();
    const prof = st.profile.majors.length || st.profile.regions.length || st.profile.kind || st.profile.needAid || C.satOf(st.profile);
    const top = `<div class="findTop">
      <div class="qWrap"><input type="search" class="q" id="findQ" value="${esc(st.find.q)}" placeholder="학교 이름, 한글, 도시, 주" autocomplete="off" aria-label="학교 찾기"></div>
      <div class="fbar">
        <button type="button" class="fbtn${n ? ' on' : ''}" data-fsheet>조건${n ? ` ${n}` : ''}</button>
        <label class="sortSel"><span class="sr">정렬</span><select data-sort aria-label="정렬">${SORTS.map(([k, l]) => `<option value="${k}"${(st.find.sort || 'fit') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="mini sm" role="group" aria-label="보기"><button type="button" class="on">목록</button><button type="button" data-fview="map">지도</button></div>
      </div>
      ${n ? `<div class="fchips">${chipsHtml()}<button type="button" class="fchip clr" data-fclear>모두 지우기</button></div>` : ''}
      <div class="fcount"><span id="fCount">${list.length === total ? `${total}곳` : `${total}곳 중 ${list.length}곳`}</span>${st.find.sort === 'fit' && !prof ? '<a class="lnk" href="#me">내 조건 넣기</a>' : ''}</div>
    </div>`;
    $('#list').innerHTML = `${top}<div id="rows">${rowsHtml(list, selId)}</div>`;
    return list;
  }

  function refreshRows() {
    const list = filtered();
    const total = items().length;
    $('#rows').innerHTML = rowsHtml(list, lastSel);
    const c = $('#fCount');
    if (c) c.textContent = list.length === total ? `${total}곳` : `${total}곳 중 ${list.length}곳`;
  }

  function openFilters() {
    const draw = () => {
      const body = FILTERS.map(([k, label, opts]) => `<div class="fgrp"><span class="lbl">${label}</span><div class="fopts">${opts.map(([v, l]) => {
        const disabled = v === 'maj' && !st.profile.majors.length;
        return `<button type="button" class="mchip${fOn(k, v) ? ' on' : ''}" data-fk="${k}" data-fv="${v}" ${disabled ? 'disabled title="나 탭에서 전공을 고르면 쓸 수 있어요"' : ''}>${esc(l)}</button>`;
      }).join('')}</div></div>`).join('');
      const cnt = items().filter(pass).length;
      E.openSheet('조건', `<div class="body">${body}<div class="fsum"><b>${cnt}곳</b><button type="button" class="ghostBtn" data-freset>초기화</button></div></div>`, sh => {
        sh.querySelectorAll('[data-fk]').forEach(b => b.addEventListener('click', () => {
          const k = b.dataset.fk;
          const v = b.dataset.fv;
          const cur = st.find.f[k] || [];
          st.find.f[k] = cur.includes(v) ? cur.filter(x => x !== v) : cur.concat(v);
          if (!st.find.f[k].length) delete st.find.f[k];
          shown = PAGE;
          E.save(); draw(); E.render();
        }));
        sh.querySelector('[data-freset]').addEventListener('click', () => { st.find.f = {}; shown = PAGE; E.save(); draw(); E.render(); });
      });
    };
    draw();
  }

  /* ───── 상세 ───── */
  function renderDetail(id, res) {
    const el = $('#detail');
    if (id && E.ukById(id) && E.ukDetailHtml) { el.innerHTML = E.ukDetailHtml(id); return; }
    if (id && E.intlById(id) && E.intlDetailHtml) { el.innerHTML = E.intlDetailHtml(id); return; }
    const s = id && E.byId(id);
    if (!s) { el.innerHTML = ''; return; }
    const p = E.pickOf(s);
    const plans = C.sortPlans(s.plans || []);
    const broad = s.tier === 'broad';
    const segs = plans.map(x => `<button type="button" data-pick="${x.type}" class="${p === x.type ? 'on' : ''}" aria-pressed="${p === x.type}">${chip(x.type)}<span>${C.md(E.due(s, x))}</span></button>`).join('')
      + `<button type="button" class="x${p === 'X' ? ' on' : ''}" data-pick="X" aria-pressed="${p === 'X'}">제외</button>`
      + (s._noPlans ? `<button type="button" class="addPl" data-ownplans>${plans.length ? '방식 고치기' : '+ 지원 방식, 마감 넣기'}</button>` : '');
    const iss = res.issues.filter(i => i.ids.includes(s.id));
    const loc = s.loc ? `${esc(s.loc.city)}, ${esc(s.loc.state)}` : '';
    const saved = E.inList(s);
    const inCmp = st.compare.ids.includes(s.id);
    const shiftN = C.getShift();
    const schedNote = s.own ? '' : s._noPlans ? '<span class="fine">직접 넣은 날짜</span>' : `<span class="fine">${shiftN ? `2026-27 날짜를 ${shiftN}년 뒤로 옮긴 예상` : '2026-27 시즌'}</span>`;

    el.innerHTML = `
      <div class="dhead">
        <div class="backWrap"><a class="back" href="#">‹ 목록</a></div>
        <div class="title">
          <h2>${esc(s.name)} <button type="button" class="starBtn${E.isStar(s) ? ' on' : ''}" data-star aria-label="드림 표시" title="드림 표시">${E.isStar(s) ? '★' : '☆'}</button></h2>
          <p class="full">${esc(s.full || '')}${loc ? `<span class="loc">${loc}</span>` : ''}</p>
        </div>
        ${s.url ? `<a class="ext" href="${esc(s.url)}" target="_blank" rel="noopener">${broad ? '학교 사이트' : '입학처'} ↗</a>` : ''}
      </div>
      <div class="acts">
        <button type="button" class="saveBtn${saved ? ' on' : ''}" data-save aria-pressed="${saved}">${saved ? '♥ 내 목록에 있음' : '♡ 내 목록에 넣기'}</button>
        ${s.own ? '' : `<button type="button" class="ghostBtn${inCmp ? ' onBtn' : ''}" data-cmp>${inCmp ? '비교에서 빼기' : '비교에 넣기'}</button>`}
      </div>
      <div class="seg" role="group" aria-label="지원 방식">${segs}</div>
      ${iss.length ? `<ul class="issues">${iss.map(i => `<li class="${i.level}">${esc(i.msg)}</li>`).join('')}</ul>` : ''}
      ${s.own ? '' : fitHtml(s)}
      ${s.own ? '' : E.featHtml(s)}
      ${s.own ? '' : chanceHtml(s)}
      ${s.own ? '' : majorHtml(s)}
      ${plans.length ? `<section class="sec">
        <h3>일정 ${schedNote}</h3>
        <table class="sched">${plans.map(x => {
          const d = E.due(s, x);
          const k = E.kstOf(s, x);
          return `<tr class="${p === x.type ? 'mine' : ''}"><td>${chip(x.type)}</td>
            <td><div class="big">${d ? `${d.getFullYear() !== E.today().getFullYear() ? `${d.getFullYear()}년 ` : ''}${d.getMonth() + 1}월 ${d.getDate()}일` : '미확인'}</div>
              ${k && k.at ? `<div class="sub kst">한국 시간 ${C.kstLabel(k.at)}까지 <span class="fine">${esc(k.basis)}</span></div>` : ''}
              <div class="sub">${x.notify || x.notifyDate ? `발표 ${esc(C.notifyKo(x))}` : ''}</div></td>
            <td class="dd">${ddTxt(C.dday(d, E.today()))}</td></tr>`;
        }).join('')}</table>
      </section>` : s._noPlans ? '<section class="sec"><h3>일정</h3><p class="orig">얼리 방식과 마감은 학교 입학처에서 확인하고 위 버튼으로 넣어요. 넣으면 마감 달력과 일정 탭에 들어가요.</p></section>' : ''}
      ${s.own || broad ? '' : rulesHtml(s)}
      ${s.own ? '' : statsHtml(s)}
      ${s.own ? '' : aidHtml(s)}
      ${s.own || broad ? '' : suppHtml(s)}
      <section class="sec">
        <h3>서류</h3>
        <div class="todos">${docsFor(s).map(([k, label]) => {
          const on = !!(st.todo[s.id] && st.todo[s.id][k]);
          return `<button type="button" class="sw${on ? ' on' : ''}" data-todo="${k}" role="switch" aria-checked="${on}"><span>${esc(label)}</span><span class="knob"></span></button>`;
        }).join('')}</div>
      </section>
      ${s.own || broad ? '' : factsHtml(s)}
      <section class="sec">
        <h3>메모</h3>
        <textarea class="memo" data-memo>${esc(st.memo[s.id] || '')}</textarea>
      </section>
      ${s.own ? '<button type="button" class="del" data-del>이 학교 지우기</button>' : srcHtml(s)}
    `;
  }

  function fitHtml(s) {
    const p = st.profile;
    const any = p.majors.length || p.regions.length || p.kind || p.size || p.setting || p.needAid || p.budget;
    if (!any) return '';
    const f = C.fit(s, p, E.chanceOf(s));
    if (!f.reasons.length) return '';
    return `<div class="fitR">${f.reasons.map(r => `<span class="fr ${r.v > 0 ? 'p' : r.v < 0 ? 'n' : ''}">${r.v > 0 ? '○' : r.v < 0 ? '✕' : ''} ${esc(r.t)}</span>`).join('')}</div>`;
  }

  function chanceHtml(s) {
    const p = E.pickOf(s);
    const sat = C.satOf(st.profile);
    const ch = E.chanceOf(s);
    const hasTarget = st.profile.target && st.profile.target.rw && st.profile.target.math;
    const toggle = hasTarget && st.profile.sat.rw
      ? `<div class="mini sm" role="group"><button type="button" data-view-score="now" class="${st.profile.useTarget ? '' : 'on'}">지금 ${st.profile.sat.rw + st.profile.sat.math}</button><button type="button" data-view-score="target" class="${st.profile.useTarget ? 'on' : ''}">목표 ${st.profile.target.rw + st.profile.target.math}</button></div>`
      : '';
    const noProfile = !sat && !st.profile.needAid ? '<a class="hint" href="#me">나 탭에서 점수를 넣으면 더 정확해져요</a>' : '';
    return `<section class="sec chance">
      <div class="chHead"><h3>가능성 ${p && p !== 'X' && p !== 'RD' ? `<span class="fine">${p} 기준</span>` : ''}</h3>${toggle}</div>
      <div class="chBody">${tierChip(ch.tier, ch.label)}<ul class="why">${ch.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>
      ${noProfile}
    </section>`;
  }

  // 전공: 고른 전공이 이 학교에 어떻게 있는지. 학교 조사 자료가 먼저, 없으면 졸업생 전공 비율
  const OFFER = { major: '전공', track: '트랙', minor: '부전공만', none: '없음' };
  const RESTR = { open: '자유롭게 선택', capped: '정원 제한', 'apply-later': '입학 후 따로 지원', 'direct-admit': '입학할 때 바로 배정' };
  function majorHtml(s) {
    const keys = st.profile.majors || [];
    if (!keys.length) {
      if (!Array.isArray(s.pc)) return '';
      const top = C.PC_SHOW.map((k, i) => [k, s.pc[i]]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
      if (!top.length) return '';
      return `<section class="sec"><h3>졸업생이 많은 분야 <a class="fine lnk" href="#me">관심 전공 고르기</a></h3>
        <div class="pcBars">${top.map(([k, v]) => `<div class="pcb"><span>${PC_NAME[k]}</span><i style="width:${Math.min(100, v * 2.5)}%"></i><b>${v}%</b></div>`).join('')}</div></section>`;
    }
    const rows = keys.map(k => {
      const r = C.majorState(s, k);
      if (r.src === 'school') {
        const m = r.m;
        const off = `<span class="off off-${m.offered}">${OFFER[m.offered] || m.offered}</span>`;
        const bits = [
          m.college ? `지원 단과대: ${esc(m.college)}` : '',
          m.restricted ? RESTR[m.restricted] || m.restricted : '',
          m.admitRate != null ? `합격률 ${m.admitRate}%${m.admitNote ? ` (${esc(m.admitNote)})` : ''}` : '',
        ].filter(Boolean).join(', ');
        return `<tr><td class="mk">${C.MAJOR_KO[k]}</td><td>${off}${m.name && m.offered !== 'none' ? ` <span class="mname">${esc(m.name)}</span>` : ''}${bits ? `<div class="sub">${bits}</div>` : ''}${m.note ? `<div class="sub fine">${esc(m.note)}</div>` : ''}</td></tr>`;
      }
      if (r.src === 'fos') {
        // 연방 전공별 자료: 학사 과정 목록에 그 과정이 있는지와 연평균 졸업생
        const lbl = !r.has ? '없음' : r.exact ? '있음' : '관련 분야 있음';
        const sub = !r.has ? '최근 학사 졸업생 없음' : `${r.exact ? '' : '관련 과정 '}졸업생 연 ${E.num(r.n)}명`;
        return `<tr><td class="mk">${C.MAJOR_KO[k]}</td><td><span class="off off-${r.has ? (r.exact ? 'major' : 'track') : 'none'}">${lbl}</span> <span class="fine">${sub}</span></td></tr>`;
      }
      if (r.src === 'sc') {
        // 묶음이 곧 그 전공이면 '있음', 넓은 묶음(사회과학 안의 경제학 등)이면 '관련 분야 있음'
        const names = (r.groups || [r.group]).map(g => C.PC_KO[g]).filter(Boolean).join(', ');
        const lbl = !r.has ? '졸업생 없음' : r.exact ? '있음' : '관련 분야 있음';
        return `<tr><td class="mk">${C.MAJOR_KO[k]}</td><td><span class="off off-${r.has ? (r.exact ? 'major' : 'track') : 'none'}">${lbl}</span> <span class="fine">졸업생 중 ${r.exact ? '' : `${esc(names)} `}${r.share}%</span></td></tr>`;
      }
      return `<tr><td class="mk">${C.MAJOR_KO[k]}</td><td><span class="fine">자료 없음 (학교 전공 목록 확인)</span></td></tr>`;
    }).join('');
    return `<section class="sec"><h3>전공 <span class="fine">내가 고른 전공</span></h3><table class="majT">${rows}</table></section>`;
  }

  function rulesHtml(s) {
    const types = (s.plans || []).map(x => x.type);
    const f = [];
    const yn = (ok, txt) => f.push(`<span class="fact ${ok ? 'yes' : 'no'}">${ok ? '○' : '✕'} ${txt}</span>`);
    if (types.includes('REA') || types.includes('SCEA')) {
      f.push('<span class="fact no">✕ 다른 사립대 얼리</span>');
      if (s.publicEA != null) yn(s.publicEA, '공립대 EA');
      if (s.ed2Elsewhere != null) yn(s.ed2Elsewhere, '다른 학교 ED2');
    }
    if (types.includes('ED')) f.push('<span class="fact"><b>ED</b> 붙으면 꼭 등록</span>');
    if (types.includes('ED2')) f.push('<span class="fact"><b>ED2</b> 1월, 붙으면 꼭 등록</span>');
    if (types.includes('EA')) f.push('<span class="fact"><b>EA</b> 구속 없음</span>');
    if (!types.some(t => t !== 'RD')) f.push('<span class="fact">얼리 없음</span>');
    if (s.commonApp === false) f.push('<span class="fact no">커먼앱 아님</span>');
    return `<section class="sec"><h3>얼리 규칙</h3><div class="facts">${f.join('')}</div>${s.earlyRule ? `<p class="orig">${esc(s.earlyRule)}</p>` : ''}</section>`;
  }

  // SAT 범위 막대: 25~75 띠, 50 눈금, 내 점수 점
  function rangeBar(label, arr, mine) {
    if (!arr || arr[0] == null || arr[2] == null) return `<div class="rb"><span class="rbL">${label}</span><span class="rbNa">자료 없음</span></div>`;
    const lo = 400;
    const hi = 800;
    const pct = v => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
    const pos = mine != null ? C.sectionPos(mine, arr) : null;
    return `<div class="rb">
      <span class="rbL">${label}</span>
      <span class="rbT">
        <i class="band" style="left:${pct(arr[0])};width:calc(${pct(arr[2])} - ${pct(arr[0])})"></i>
        ${arr[1] != null ? `<i class="med" style="left:${pct(arr[1])}"></i>` : ''}
        ${mine != null ? `<i class="you ${pos}" style="left:${pct(mine)}" title="내 점수 ${mine}"></i>` : ''}
      </span>
      <span class="rbV">${arr[0]}–${arr[2]}${mine != null ? ` <b class="${pos}">${mine}</b>` : ''}</span>
    </div>`;
  }

  function statsHtml(s) {
    const t = s.stats;
    if (!t) return '';
    const broad = s.tier === 'broad';
    const sat = C.satOf(st.profile);
    const adv = C.submitAdvice(s, t, sat);
    const tiles = [];
    const tile = (k, v, sub) => tiles.push(`<div class="tile"><div class="tk">${k}</div><div class="tv">${v}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`);
    const fromSc = k => broad || (t.statsSc || []).includes(k);
    if (t.admitRate != null) tile('전체 합격률', `${t.admitRate}%`, fromSc('admitRate') ? '연방 자료' : t.admitted != null && t.applied ? `${E.num(t.admitted)} / ${E.num(t.applied)}` : esc(t.rateNote || ''));
    if (t.ed && t.ed.rate != null) tile('ED 합격률', `${t.ed.rate}%`, `${E.num(t.ed.admitted)} / ${E.num(t.ed.applied)}`);
    if (t.ea && t.ea.rate != null) {
      const et = (s.plans || []).find(x => ['EA', 'REA', 'SCEA'].includes(x.type));
      tile(`${et ? et.type : 'EA'} 합격률`, `${t.ea.rate}%`, `${E.num(t.ea.admitted)} / ${E.num(t.ea.applied)}`);
    }
    if (t.intl && t.intl.rate != null) tile('국제학생 합격률', `${t.intl.rate}%`, `${E.num(t.intl.admitted)} / ${E.num(t.intl.applied)}`);
    const rk = s.rank;
    const ref = window.RANK_REF || {};
    if (rk && rk.qs == null && rk.the == null) tile('세계 순위', '자료 없음', '리버럴 아츠 칼리지는 보통 세계 순위에 안 나와요');
    if (rk) {
      const vs = { above: '서울대보다 위', below: '서울대보다 아래', same: '서울대와 같음' };
      for (const [k, label] of [['qs', 'QS 2027'], ['the', 'THE 2027']]) {
        const v = rk[k];
        if (v == null) continue;
        const cmp = C.vsRef(v, ref[k]);
        if (v === 'unranked') tile(`${label} 세계 순위`, '순위 없음', '연구 규모 기준이라 리버럴 아츠 칼리지는 대부분 빠져요');
        else tile(`${label} 세계 순위`, `${esc(String(v).replace(/^=/, '공동 '))}위`, `${cmp ? vs[cmp] : ''}${ref[k] ? ` (서울대 ${esc(ref[k])}위)` : ''}`);
      }
    }
    if (t.coa && (t.coa.direct || t.coa.total)) tile('1년 비용', `$${E.num(t.coa.direct || t.coa.total)}`, broad || t.coa.year === 'Scorecard' ? '연방 자료, 학비와 생활비 평균' : `${esc(t.coa.year || '')} 학비, 수수료, 기숙사/식비`);
    if (t.intlFirstYear != null && t.firstYearTotal) tile('신입생 중 국제학생', `${((t.intlFirstYear / t.firstYearTotal) * 100).toFixed(1)}%`, `${E.num(t.intlFirstYear)}명`);
    else if (s.intlPct != null) tile('학부생 중 국제학생', `${s.intlPct}%`, '연방 자료');
    if (t.intlAidCount != null) tile('재정지원 받는 국제학생', `${E.num(t.intlAidCount)}명`, t.intlAidAvg ? `평균 $${E.num(t.intlAidAvg)}` : '');
    const sc = s.sc || {};
    if (s.size) tile('학부생', `${E.num(s.size)}명`, [s.kind === 'lac' ? '리버럴 아츠' : '종합대', SET_TXT[s.set], s.public ? '공립' : '사립'].filter(Boolean).join(', '));
    if (sc.grad != null) tile('6년 안 졸업', `${sc.grad}%`, sc.ret != null ? `1학년 뒤 남는 비율 ${sc.ret}%` : '');
    if (sc.earn) tile('10년 뒤 소득 중앙값', `$${E.num(sc.earn)}`, '연방 학자금 받은 졸업생 기준');
    const advTxt = { required: '필수', blind: '안 봄', submit: '내기', maybe: '애매 (안 내는 쪽)', skip: '안 내기', nodata: '자료 없음', noscore: '점수 없음' }[adv.key];
    const bars = s.testing === 'blind' ? '' : `<div class="bars">
        ${rangeBar('RW', t.satEBRW, sat ? sat.rw : null)}
        ${rangeBar('Math', t.satMath, sat ? sat.math : null)}
        ${broad ? '' : `<div class="advice"><span>점수 내기</span><b class="adv-${adv.key}">${advTxt}</b>${adv.p50 && adv.key !== 'required' ? `<span class="fine">중간값 합계 ${adv.p50}</span>` : ''}${t.satSubmitPct != null ? `<span class="fine">신입생 ${t.satSubmitPct}%가 SAT 제출</span>` : ''}</div>`}
      </div>`;
    const head = broad
      ? '<span class="fine">미국 교육부 College Scorecard, 합격률과 SAT는 보통 2년 전 신입생 기준</span>'
      : `<span class="fine">${t.cdsYear ? (/^\d{4}-\d{4}$/.test(t.cdsYear) ? `CDS ${esc(t.cdsYear)}` : esc(t.cdsYear)) : ''}${t.scoreBasis ? `, 점수는 ${esc(t.scoreBasis)} 기준` : ''}</span>`;
    return `<section class="sec">
      <h3>${broad ? '학교 통계' : '합격 통계'} ${head}</h3>
      ${tiles.length ? `<div class="tiles">${tiles.join('')}</div>` : ''}
      ${t.intlNote ? `<p class="orig">${esc(t.intlNote)}</p>` : ''}
      ${bars}
    </section>`;
  }

  function aidHtml(s) {
    if (s.tier === 'broad') {
      const npc = s.sc && s.sc.npc;
      return `<section class="sec"><h3>재정지원 <span class="fine">국제학생</span></h3>
        <div class="facts"><span class="fact">국제학생 재정지원 자료 없음</span>${s.public ? '<span class="fact no">공립대는 보통 국제학생 필요 기반 지원이 거의 없어요</span>' : ''}</div>
        ${npc ? `<p class="orig"><a class="lnk" href="${esc(npc)}" target="_blank" rel="noopener">순비용 계산기 ↗</a> 국제학생에게 맞는지는 학교마다 달라요</p>` : ''}</section>`;
    }
    const f = [];
    if (s.intlAid) f.push(`<span class="fact ${s.intlAid === 'need-blind' ? 'yes' : s.intlAid === 'need-aware' ? '' : 'no'}"><b>${esc(E.AID[s.intlAid] || s.intlAid)}</b></span>`);
    if (s.meetsNeed === true) f.push('<span class="fact yes">필요 금액 전액 충족</span>');
    if (s.meetsNeed === false) f.push('<span class="fact no">전액 충족 아님</span>');
    if (s.aidAfter) f.push('<span class="fact">서류는 합격 후 제출</span>');
    const ad = s.aidDeadlines || {};
    for (const [k, label] of [['early', '얼리'], ['ed2', 'ED2'], ['rd', '정시']]) if (ad[k]) f.push(`<span class="fact">${label} 서류 <b>${C.md(C.shifted(ad[k]))}</b></span>`);
    const r = s.req || {};
    if (r.cssCode) f.push(`<span class="fact">CSS 코드 <b>${esc(r.cssCode)}</b></span>`);
    const forms = s.aidForms && s.aidForms.length ? `<p class="orig">${esc(s.aidForms.join(' / '))}</p>` : '';
    const url = r.netPriceUrl || (s.sc && s.sc.npc);
    const npc = url ? `<p class="orig"><a class="lnk" href="${esc(url)}" target="_blank" rel="noopener">순비용 계산기 ↗</a>${r.netPriceIntl === false ? ' 국제학생 가정엔 안 맞는다고 학교가 밝힘' : ''}</p>` : '';
    const dom = st.profile.citizen === 'us' || st.profile.citizen === 'pr' ? '<p class="orig fine">미국 시민권/영주권이면 국내 학생 기준(FAFSA, CSS Profile)으로 지원받아요. 위 내용은 국제학생 기준이에요.</p>' : '';
    return `<section class="sec"><h3>재정지원 <span class="fine">국제학생</span></h3><div class="facts">${f.join('')}</div>${forms}${npc}${dom}</section>`;
  }

  function suppHtml(s) {
    const r = s.req;
    if (!r) return '';
    const list = r.supplements || [];
    const mine = st.apply.supp[s.id] || {};
    const rows = list.map((x, i) => {
      const lim = x.words ? `${x.words}단어` : x.chars ? `${x.chars}자` : '';
      const cnt = x.count > 1 ? ` ×${x.count}` : '';
      const status = mine[i] || '';
      return `<li class="sp">
        <div class="spTop"><span class="stype">${SUPP_TYPE[x.type] || x.type}</span><span class="slim">${lim}${cnt}${x.choose ? `, ${esc(x.choose)}` : ''}${x.required === false ? ', 선택' : ''}</span></div>
        <div class="ssum">${esc(x.summary || '')}</div>
        <div class="mini sm" role="group">${SUPP_STATUS.map(([k, l]) => `<button type="button" data-supp="${i}" data-sv="${k}" class="${status === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      </li>`;
    }).join('');
    const empty = !list.length ? `<p class="orig">${/none|no (additional )?(writing )?supplement/i.test(s.supplements || '') ? '보충 에세이 없음' : '질문 목록 확인 못 함'}</p>` : '';
    return `<section class="sec"><h3>보충 에세이 <span class="fine">2026-27 기준</span>${r.supplementsUrl ? `<a class="lnk fine" href="${esc(r.supplementsUrl)}" target="_blank" rel="noopener">질문 원문 ↗</a>` : ''}</h3>${rows ? `<ul class="supps">${rows}</ul>` : ''}${empty}</section>`;
  }

  function factsHtml(s) {
    const r = s.req || {};
    const rows = [];
    const add = (k, lead, v) => { if (lead || v) rows.push(`<dt>${k}</dt><dd>${lead ? `<span class="lead">${esc(lead)}</span>` : ''}${esc(v || '')}</dd>`); };
    add('지원서', '', r.application);
    if (r.appFormat) add('형식', '', r.appFormat);
    add('시험', E.TEST[s.testing] || s.testing, s.testingNote);
    add('영어', '', s.english);
    if (r.teacherRecs) {
      const tr = r.teacherRecs;
      const lead = tr.required == null ? '' : tr.required === 0 ? '안 받음' : `선생님 ${tr.required}${tr.otherRequired ? ` + 기타 ${tr.otherRequired}` : ''}${tr.optionalExtra ? ` + 선택 ${tr.optionalExtra}` : ''}`;
      add('추천서', lead, tr.note);
    }
    add('인터뷰', r.interviewDeadline ? `신청 ${C.md(C.shifted(r.interviewDeadline))}` : '', r.interview || s.interview);
    add('원서비', r.fee ? `$${r.fee}` : '', r.feeWaiver);
    const pol = s.policy;
    if (pol) {
      const mo = x => { const m = C.monthOf(x); return m ? `${m}월` : null; };
      const parts = [
        pol.superscore === true ? '최고점 합산' : pol.superscore === false ? '최고점 합산 안 함' : null,
        pol.selfReport === true ? '자기 보고 가능' : pol.selfReport === false ? '공식 점수 필요' : null,
        mo(pol.lastSatEarly) ? `얼리 SAT ${mo(pol.lastSatEarly)}까지` : null,
        mo(pol.lastSatRD) ? `정시 SAT ${mo(pol.lastSatRD)}까지` : null,
      ].filter(Boolean);
      if (parts.length || pol.note) add('점수 정책', parts.join(', '), `${pol.note || ''}${mo(pol.lastSatEarly) || mo(pol.lastSatRD) ? ' (시험 달은 학교 안내 기준, 권장일 수 있음)' : ''}`);
    }
    add('심리/인지/신경', '', s.cogsci);
    if (s.meritIntl) add('장학금', '', s.meritIntl);
    if (r.portfolio) add('추가 자료', '', r.portfolio);
    if (s.nextCycle) add('내년 변경', '', s.nextCycle);
    return rows.length ? `<section class="sec"><dl class="dl">${rows.join('')}</dl></section>` : '';
  }

  function srcHtml(s) {
    const scUrl = s.sc && s.sc.u ? `https://collegescorecard.ed.gov/school/?${s.sc.u}` : null;
    if (s.tier === 'broad') {
      return `<div class="src"><span>College Scorecard (미국 교육부) ${esc(s.checked || '')} 받음</span>${scUrl ? `<a href="${esc(scUrl)}" target="_blank" rel="noopener">출처</a>` : ''}<span class="unsure">얼리 방식, 마감, 재정지원, 에세이는 학교 사이트에서 확인하세요</span></div>`;
    }
    const urls = [...new Set([...(s.sources || []), ...((s.req && s.req.sources) || []), ...(s.stats && s.stats.source ? [s.stats.source] : []), ...(s.stats && s.stats.intlSource ? [s.stats.intlSource] : []), ...(s.rank ? [s.rank.qsSource, s.rank.theSource].filter(Boolean) : []), ...(scUrl ? [scUrl] : [])])];
    const links = urls.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">출처 ${i + 1}</a>`).join('');
    const uns = [...new Set([...(s.uncertain || []), ...((s.req && s.req.uncertain) || []), ...((s.stats && s.stats.uncertain) || [])]
      .map(u => fieldKo(String(u).split(':')[0].trim())))];
    const vf = s.verified || {};
    const vs = k => { const v = String(vf[k] || ''); return v.startsWith('ok') ? '확인됨' : v.startsWith('partial') ? '일부' : v.startsWith('filled') ? '보충 자료 (한 번 확인)' : v.startsWith('unreachable') ? '못 함' : '안 함'; };
    const vk = s.vk || 'stats';
    const second = s.verified ? `<span>두 번째 대조: ${vk === 'deep' ? `전체 ${vs('deep')}` : `통계 ${vs(vk)}${s.majors && vk !== 'pub' ? `, 전공/비용 ${vs('maj')}` : ''}${s.req ? `, 서류 ${vs('req')}` : ''}${s.policy ? `, 점수 정책 ${vs('policy')}` : ''}`}</span>` : '';
    return `<div class="src"><span>확인 ${esc(s.checked || window.DATA_CHECKED || '')}</span>${second}${links}${uns.length ? `<span class="unsure">공식 페이지로 확정 못 한 것: ${esc(uns.join(', '))}</span>` : ''}</div>`;
  }

  /* ───── 그리기, 이벤트 ───── */
  function current() {
    const r = E.route();
    if (r.tab !== 'schools') return null;
    if (r.id && E.byId(r.id)) return E.byId(r.id);
    const on = document.querySelector('#rows .row.on');
    return on ? E.byId(decodeURIComponent(on.getAttribute('href').slice(3))) : null;
  }
  const known = x => x && (E.byId(x) || E.ukById(x) || E.intlById(x));

  let qT;
  E.views.schools = {
    render(r, res) {
      let id = known(r.id) ? r.id : null;
      const narrow = matchMedia('(max-width: 760px)').matches;
      if (!id && !narrow) {
        const first = filtered()[0];
        id = first ? first.s.id : null;
      }
      renderList(id, res);
      renderDetail(id, res);
      $('#view-schools').classList.toggle('open', !!known(r.id));
    },
    bind() {
      const root = $('#view-schools');
      root.addEventListener('click', e => {
        const t = e.target;
        if (t.closest('[data-fsheet]')) { openFilters(); return; }
        if (t.closest('[data-fview]')) { st.find.view = 'map'; E.save(); location.hash = '#map'; return; }
        if (t.closest('[data-more]')) { shown += PAGE * 2; refreshRows(); return; }
        const fr = t.closest('[data-frm]');
        if (fr) {
          const [k, v] = fr.dataset.frm.split('|');
          st.find.f[k] = (st.find.f[k] || []).filter(x => x !== v);
          if (!st.find.f[k].length) delete st.find.f[k];
          shown = PAGE; E.save(); E.render(); return;
        }
        if (t.closest('[data-fclear]')) { st.find.f = {}; shown = PAGE; E.save(); E.render(); return; }
        const s = current();
        if (!s) return;
        if (t.closest('[data-ownplans]')) { E.openOwnPlans(s); return; }
        const pk = t.closest('[data-pick]');
        if (pk) {
          const v = pk.dataset.pick;
          if (st.picks[s.id] === v) delete st.picks[s.id]; else st.picks[s.id] = v;
          E.save(); E.render(); return;
        }
        if (t.closest('[data-save]')) {
          if (E.inList(s)) { delete st.saved[s.id]; delete st.star[s.id]; if (st.picks[s.id] && st.picks[s.id] !== 'X') delete st.picks[s.id]; E.toast('내 목록에서 뺐어요'); }
          else { st.saved[s.id] = true; if (st.picks[s.id] === 'X') delete st.picks[s.id]; E.toast('내 목록에 넣었어요'); }
          E.save(); E.render(); return;
        }
        if (t.closest('[data-cmp]')) {
          const ids = st.compare.ids;
          if (ids.includes(s.id)) st.compare.ids = ids.filter(x => x !== s.id);
          else if (ids.length >= 4) { E.toast('비교는 4곳까지예요'); return; } else { ids.push(s.id); E.toast('내 목록 탭 비교에 넣었어요'); }
          E.save(); E.render(); return;
        }
        if (t.closest('[data-star]')) { st.star[s.id] = !E.isStar(s); if (!st.star[s.id]) delete st.star[s.id]; else st.saved[s.id] = true; E.save(); E.render(); return; }
        const td = t.closest('[data-todo]');
        if (td) {
          st.todo[s.id] = st.todo[s.id] || {};
          st.todo[s.id][td.dataset.todo] = !st.todo[s.id][td.dataset.todo];
          E.save(); E.render(); return;
        }
        const sp = t.closest('[data-supp]');
        if (sp) {
          st.apply.supp[s.id] = st.apply.supp[s.id] || {};
          st.apply.supp[s.id][sp.dataset.supp] = sp.dataset.sv;
          E.save(); E.render(); return;
        }
        const vs = t.closest('[data-view-score]');
        if (vs) { st.profile.useTarget = vs.dataset.viewScore === 'target'; E.save(); E.render(); return; }
        if (t.closest('[data-del]') && s.own) {
          if (!confirm(`${s.name}을(를) 지울까요?`)) return;
          st.custom = st.custom.filter(x => x.id !== s.id);
          for (const k of ['picks', 'todo', 'memo', 'star', 'saved']) delete st[k][s.id];
          E.save();
          location.hash = '#';
        }
      });
      root.addEventListener('change', e => {
        if (e.target.matches('[data-sort]')) { st.find.sort = e.target.value; shown = PAGE; E.save(); E.render(); }
      });
      root.addEventListener('input', e => {
        if (e.target.matches('#findQ')) {
          st.find.q = e.target.value;
          shown = PAGE;
          clearTimeout(qT);
          qT = setTimeout(() => { refreshRows(); E.save(false); }, 120);
          return;
        }
        if (!e.target.matches('[data-memo]')) return;
        const s = current();
        if (!s) return;
        st.memo[s.id] = e.target.value;
        E.save(false);
      });
    },
  };

  E.SUPP_TYPE = SUPP_TYPE;
  E.findFiltered = filtered;
  E.docsFor = docsFor;
  E.fitOf = s => C.fit(s, st.profile, E.chanceOf(s));
  E.PC_NAME = PC_NAME;
})();

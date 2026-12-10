// 일정 탭: 지금 할 일 + 로드맵(시즌에 맞춤), 학교 마감(한국 시간), 시험 계획, 여름 프로그램, 달력 내보내기
(() => {
  'use strict';
  const E = window.EP;
  const { C, st, $, esc, chip, ddTxt } = E;
  const KIND = { test: '시험', reg: '접수 마감', ap: 'AP', app: '원서', todo: '할 일', after: '결과 뒤', mine: '내 일정', sum: '여름 프로그램' };
  const SUM_ST = [['like', '관심'], ['applied', '지원함'], ['in', '합격'], ['out', '불합격']];
  const SC_TEST = { 1: '필수', 2: '권장', 3: '안 봄', 5: '선택' };
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  // 가을 SAT 가 고른 얼리 학교에 들어가는지 한 줄로
  function satEarlyNote(it) {
    const A = E.season();
    if (it.kind !== 'test' || !it.date || it.date < `${A}-08-01` || it.date > `${A}-12-31`) return '';
    const d = C.parse(it.date);
    const early = E.all().filter(s => ['ED', 'EA', 'REA', 'SCEA'].includes(E.pickOf(s)) && s.policy && s.policy.lastSatEarly);
    if (!early.length) return '';
    const ok = early.filter(s => C.satCountsForEarly(s.policy, d)).map(s => s.name);
    const late = early.filter(s => C.satCountsForEarly(s.policy, d) === false).map(s => s.name);
    return [ok.length ? `얼리에 맞음: ${ok.join(', ')}` : '', late.length ? `얼리엔 늦음: ${late.join(', ')}` : ''].filter(Boolean).join(' / ');
  }

  /* ───── 학교 마감 모으기 (화면과 달력 파일이 같이 씀) ───── */
  const roundKey = t => (C.EARLY.includes(t) ? 'early' : t === 'ED2' ? 'ed2' : 'rd');
  function schoolEvents(mode) {
    const evs = [];
    for (const s of E.all()) {
      const pk = E.pickOf(s);
      if (pk === 'X') continue;
      if (mode === 'mine' && !pk) continue;
      if (mode === 'all' && !pk && !E.inList(s) && s.tier === 'broad') continue;
      for (const pl of s.plans || []) {
        if (mode === 'mine' && pl.type !== pk) continue;
        const mine = pl.type === pk;
        const d = E.due(s, pl);
        const ad = s.aidDeadlines && s.aidDeadlines[roundKey(pl.type)];
        const aidD = ad ? C.shifted(ad, s.own) : null;
        const same = aidD && d && +aidD === +d;
        if (d) evs.push({ d, s, t: pl.type, k: 'due', label: same ? '마감, 재정 서류' : '마감', mine, kst: E.kstOf(s, pl) });
        if (aidD && !same) evs.push({ d: aidD, s, t: pl.type, k: 'aid', label: '재정 서류', mine });
        if (pl.notifyDate) evs.push({ d: C.shifted(pl.notifyDate, s.own || pl.own), s, t: pl.type, k: 'out', label: `발표${/mid|early|late|end/i.test(pl.notify || '') ? ' 무렵' : ''}`, mine });
      }
      const iv = s.req && s.req.interviewDeadline;
      if (iv && (mode === 'all' || pk)) evs.push({ d: C.shifted(iv), s, t: pk || 'RD', k: 'aid', label: '인터뷰 신청 마감', mine: !!pk });
    }
    evs.sort((a, b) => a.d - b.d || (a.k === 'due' ? -1 : 1));
    return evs;
  }

  function dueHtml() {
    const anyPick = Object.values(st.picks).some(v => v && v !== 'X');
    const mode = st.cal || (anyPick ? 'mine' : 'all');
    const evs = schoolEvents(mode);
    let html = `<div class="calbar">
      <div class="mini" role="group"><button type="button" data-cal="mine" class="${mode === 'mine' ? 'on' : ''}">내 계획</button><button type="button" data-cal="all" class="${mode === 'all' ? 'on' : ''}">전체</button></div>
      <div class="legend"><span><i class="k-due"></i>마감</span><span><i class="k-aid"></i>서류, 인터뷰</span><span><i class="k-out"></i>발표</span></div>
      <button type="button" class="ghostBtn" data-ics>달력에 넣기</button>
    </div>`;
    if (!evs.length) return html + `<p class="empty">${mode === 'mine' ? '학교에서 지원 방식을 고르면 여기에 떠요' : '일정이 없어요'}</p>`;
    let month = '';
    let lastDay = '';
    for (const e of evs) {
      const m = `${e.d.getFullYear()}년 ${e.d.getMonth() + 1}월`;
      if (m !== month) { html += `${month ? '</section>' : ''}<section class="month"><h3>${m}</h3>`; month = m; lastDay = ''; }
      const dayKey = String(e.d.getDate());
      const k = e.kst && e.kst.at ? `<span class="kst">한국 ${C.kstLabel(e.kst.at)}</span>` : '';
      html += `<div class="ev${mode === 'all' && !e.mine && anyPick ? ' dim' : ''}" data-go="${esc(e.s.id)}">
        <span class="day${dayKey === lastDay ? ' same' : ''}">${dayKey}</span><i class="k-${e.k}"></i>
        <span class="what"><b>${esc(e.s.name)}</b><span>${e.label}</span>${k}</span>${chip(e.t)}
        <span class="dd">${ddTxt(C.dday(e.d, E.today()))}</span></div>`;
      lastDay = dayKey;
    }
    return html + '</section><p class="fine costNote">한국 시간: 커먼앱은 지원자가 있는 곳 시간 기준이라 그날 밤 11:59, UC는 미국 서부 시간 기준. 나머지는 학교 기준 시간을 확인하세요.</p>';
  }

  /* ───── 로드맵 ───── */
  function roadItems() {
    const A = E.season();
    const domestic = st.profile.citizen === 'us' || st.profile.citizen === 'pr';
    const apPlan = Object.entries(st.profile.ap || {}).filter(([, v]) => v && v.plan).map(([k]) => k);
    const items = [];
    for (const it of window.TIMELINE || []) {
      if (it.kind === 'ap' && apPlan.length && !apPlan.includes(it.ap)) continue;
      items.push(Object.assign({ month: it.date.slice(0, 7), sort: it.date }, it));
    }
    for (const t of window.TL_TEMPLATE || []) {
      if (t.who === 'dom' && !domestic) continue;
      if (t.who === 'intl' && domestic) continue;
      const y = A + t.dy;
      const month = `${y}-${pad(t.m)}`;
      const date = t.d ? `${month}-${pad(t.d)}` : null;
      items.push(Object.assign({}, t, { month, date, sort: date || `${month}-99` }));
    }
    for (const ev of st.plan.events || []) {
      if (!ev || !ev.date) continue;
      items.push({ id: ev.id, date: ev.date, month: ev.date.slice(0, 7), sort: ev.date, kind: 'mine', title: ev.title, own: true });
    }
    if (E.ukRoadItems) for (const it of E.ukRoadItems()) items.push(Object.assign({ month: it.date.slice(0, 7), sort: it.date }, it));
    for (const p of window.SUMMER || []) {
      const v = st.summer[p.id];
      if (!v || v === 'out' || !p.deadline2027) continue;
      items.push({ id: `sum-${p.id}`, date: p.deadline2027, month: p.deadline2027.slice(0, 7), sort: p.deadline2027, kind: 'sum', title: `${p.name} 마감`, note: p.deadlineNote || '', src: p.url });
    }
    items.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
    return items;
  }

  // 지금 할 일: 이번 달과 다음 달 할 일 + 30일 안 내 마감
  function nowHtml(items) {
    const now = E.today();
    const cur = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const nx = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nxt = `${nx.getFullYear()}-${pad(nx.getMonth() + 1)}`;
    const todo = items.filter(it => !st.plan.done[it.id] && ['todo', 'after', 'app', 'mine', 'reg'].includes(it.kind)
      && (it.month === cur || it.month === nxt) && !(it.date && C.dday(C.parse(it.date), now) < 0));
    const dues = schoolEvents('mine').filter(e => e.k === 'due' && C.dday(e.d, now) >= 0 && C.dday(e.d, now) <= 30);
    if (!todo.length && !dues.length) return '';
    const rows = dues.map(e => `<a class="nowRow" href="#s/${encodeURIComponent(e.s.id)}"><span class="dd">${ddTxt(C.dday(e.d, now))}</span><b>${esc(e.s.name)} ${e.t === 'RD' ? '정시' : e.t} 마감</b>${e.kst && e.kst.at ? `<span class="fine">한국 ${C.kstLabel(e.kst.at)}</span>` : ''}</a>`)
      .concat(todo.slice(0, 6).map(it => `<div class="nowRow"><button type="button" class="ck" data-done="${esc(it.id)}" aria-label="완료"></button><b>${esc(it.title)}</b>${it.date ? `<span class="fine">${C.md(C.parse(it.date))}</span>` : ''}</div>`));
    return `<section class="nowBox"><h3>지금 할 일</h3>${rows.join('')}</section>`;
  }

  function roadHtml() {
    const now = E.today();
    const A = E.season();
    const items = roadItems();
    const apPlan = Object.entries(st.profile.ap || {}).filter(([, v]) => v && v.plan);
    const curMonth = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const showPast = !!st.open.pastRoad;
    let html = nowHtml(items);
    html += `<div class="calbar"><div class="legend">
      <span><i class="k-test"></i>시험</span><span><i class="k-reg"></i>접수 마감</span><span><i class="k-app"></i>원서</span><span><i class="k-todo"></i>추천 시기</span><span><i class="k-after"></i>결과 뒤</span><span><i class="k-mine"></i>내 일정</span>
      </div><button type="button" class="ghostBtn" data-add-ev>+ 내 일정</button></div>`;
    if (!apPlan.length) html += '<p class="fine apNote">AP는 전 과목 날짜가 보여요. 나 탭에서 볼 과목을 고르면 그것만 남아요</p>';
    let month = '';
    let hidden = 0;
    let unknownNote = false;
    for (const it of items) {
      if (!showPast && it.month < curMonth) { hidden++; continue; }
      if (it.month > `${A + 1}-08`) continue;
      if (it.month !== month) {
        const [y, m] = it.month.split('-');
        html += `${month ? '</section>' : ''}<section class="month"><h3>${y}년 ${Number(m)}월</h3>`;
        month = it.month;
        if (!unknownNote && it.month > (window.TL_KNOWN_UNTIL || '').slice(0, 7)) {
          html += '<p class="fine apNote">이 뒤 SAT 날짜는 아직 안 나왔어요. 보통 3, 5, 6, 8, 9, 10, 11, 12월에 있어요</p>';
          unknownNote = true;
        }
      }
      const done = !!st.plan.done[it.id];
      const d = it.date ? C.parse(it.date) : null;
      const n = d ? C.dday(d, now) : null;
      const early = satEarlyNote(it);
      html += `<div class="road${done ? ' done' : ''}">
        <button type="button" class="ck${done ? ' on' : ''}" data-done="${esc(it.id)}" aria-label="완료">${done ? '✓' : ''}</button>
        <span class="day">${d ? d.getDate() : ''}</span><i class="k-${it.kind}"></i>
        <span class="what"><b>${esc(it.title)}</b>${it.note ? `<span>${esc(it.note)}</span>` : ''}<span class="kind">${KIND[it.kind] || ''}</span>${early ? `<span class="earlyFit">${esc(early)}</span>` : ''}</span>
        <span class="dd">${n != null && n >= 0 ? ddTxt(n) : ''}</span>
        ${it.own ? `<button type="button" class="rm" data-del-ev="${esc(it.id)}" aria-label="지우기">×</button>` : it.src ? `<a class="srcA" href="${esc(it.src)}" target="_blank" rel="noopener" aria-label="출처">↗</a>` : '<span></span>'}
      </div>`;
    }
    if (month) html += '</section>';
    if (hidden) html += `<button type="button" class="ghostBtn past" data-past>지난 항목 ${hidden}개 보기</button>`;
    else if (showPast) html += '<button type="button" class="ghostBtn past" data-past>지난 항목 숨기기</button>';
    return html;
  }

  /* ───── 시험 계획 ───── */
  function testHtml() {
    const now = E.today();
    const A = E.season();
    const p = st.profile;
    const sat = C.satOf(p);
    const next = (window.TIMELINE || []).filter(it => (it.kind === 'test' || it.kind === 'reg') && C.dday(C.parse(it.date), now) >= 0 && it.date <= `${A}-12-31`);
    const early = E.chosen().filter(s => C.EARLY.includes(E.pickOf(s)) && s.policy && s.policy.lastSatEarly);
    const lastEarly = early.map(s => ({ s, m: C.monthOf(s.policy.lastSatEarly) })).filter(x => x.m);
    const mine = E.myList().filter(s => !s.own);
    const rows = mine.map(s => {
      const pol = s.policy || {};
      const test = s.testing ? E.TEST[s.testing] || s.testing : s.sc && SC_TEST[s.sc.test] ? SC_TEST[s.sc.test] : '—';
      const t = s.stats || {};
      const p50 = t.satEBRW && t.satMath && t.satEBRW[0] != null && t.satMath[0] != null
        ? `${t.satEBRW[0] + t.satMath[0]}–${(t.satEBRW[2] || 0) + (t.satMath[2] || 0)}` : '—';
      const pos = sat && t.satEBRW && t.satMath && t.satEBRW[0] != null ? (sat.rw + sat.math >= (t.satEBRW[2] + t.satMath[2]) ? 'hi' : sat.rw + sat.math >= (t.satEBRW[0] + t.satMath[0]) ? 'mid' : 'lo') : '';
      const eng = s.english ? (/duolingo/i.test(s.english) ? 'TOEFL/IELTS/DET' : /toefl|ielts/i.test(s.english) ? 'TOEFL/IELTS' : /not required/i.test(s.english) ? '안 받음' : '확인') : '확인';
      return `<tr><td><a href="#s/${encodeURIComponent(s.id)}">${esc(s.name)}</a></td><td>${esc(test)}</td><td class="${pos}">${p50}</td>
        <td>${pol.superscore === true ? '○' : pol.superscore === false ? '✕' : '—'}</td><td>${C.monthOf(pol.lastSatEarly) ? `${C.monthOf(pol.lastSatEarly)}월` : '—'}</td><td>${eng}</td></tr>`;
    }).join('');
    const box = [];
    box.push(`<section class="slot"><header><h3>다가오는 SAT</h3><span>${sat ? `지금 ${sat.rw + sat.math}` : '나 탭에서 점수 넣기'}</span></header>
      ${next.length ? `<div class="uList">${next.map(it => `<div class="uRow"><span class="nm">${it.kind === 'reg' ? esc(it.title) : `SAT ${it.note ? `<span class="fine">${esc(it.note)}</span>` : ''}`}</span><span class="fine">${C.parse(it.date).getFullYear()}. ${C.md(C.parse(it.date))}</span><span class="dd">${ddTxt(C.dday(C.parse(it.date), now))}</span><span class="earlyFit">${esc(satEarlyNote(it))}</span></div>`).join('')}</div>` : '<p class="fine">나와 있는 날짜가 없어요</p>'}
      ${lastEarly.length ? `<p class="orig">얼리 마지막 SAT: ${lastEarly.map(x => `${esc(x.s.name)} ${x.m}월`).join(', ')}</p>` : ''}
      <p class="fine costNote">얼리에 쓰려면 보통 ${A}년 10월이나 11월 시험이 마지막이에요. 학교마다 달라요.</p></section>`);
    box.push(`<section class="slot"><header><h3>내 목록 점수 정책</h3><span>${mine.length}곳</span></header>
      ${rows ? `<table class="costT testT"><thead><tr><th>학교</th><th>SAT</th><th>합격자 25~75%</th><th>최고점 합산</th><th>얼리 마지막</th><th>영어</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="empty">내 목록에 학교를 넣으면 여기 모여요</p>'}
      <p class="fine costNote">색: 내 점수가 75% 위면 초록, 25~75% 사이면 회색, 25% 아래면 빨강. 영어 시험 기준은 학교 화면에서 원문을 확인하세요.</p></section>`);
    const toefl = p.toefl;
    box.push(`<section class="slot"><header><h3>영어</h3><span>${toefl ? `TOEFL ${toefl}` : 'TOEFL 점수 없음'}</span></header>
      <p class="orig">미국 상위권 대학은 보통 TOEFL 100점 이상을 권해요. 영어로 수업하는 학교에 다니면 면제해 주는 곳도 있어요.</p></section>`);
    return box.join('');
  }

  function openAddEvent() {
    E.openSheet('내 일정 추가', `<div class="body"><div class="form">
      <label class="lbl" for="evTitle">이름</label><input type="text" id="evTitle" autocomplete="off">
      <label class="lbl" for="evDate">날짜</label><input type="date" id="evDate">
      <button type="button" class="save" id="evSave" disabled>추가</button></div></div>`, sh => {
      const ti = sh.querySelector('#evTitle');
      const da = sh.querySelector('#evDate');
      const btn = sh.querySelector('#evSave');
      const sync = () => { btn.disabled = !ti.value.trim() || !da.value; };
      ti.addEventListener('input', sync);
      da.addEventListener('input', sync);
      btn.addEventListener('click', () => {
        st.plan.events.push({ id: 'e' + Date.now().toString(36), date: da.value, title: ti.value.trim() });
        E.save(); E.closeSheet(); E.render();
      });
      setTimeout(() => ti.focus(), 30);
    });
  }

  /* ───── 달력 파일 (.ics) ───── */
  function exportIcs() {
    const out = [];
    for (const e of schoolEvents('mine')) {
      if (C.dday(e.d, E.today()) < -1) continue;
      const tp = e.t === 'RD' ? '정시' : e.t;
      out.push({ uid: `${e.s.id}-${e.t}-${e.k}-${iso(e.d)}`, title: `${e.s.name} ${tp} ${e.label}`, date: e.d, time: e.kst && e.kst.at ? e.kst.at : null });
    }
    if (E.ukRoadItems) {
      for (const it of E.ukRoadItems()) {
        const d = C.parse(it.date);
        if (!d || C.dday(d, E.today()) < -1) continue;
        const ucas = /UCAS/i.test(it.title || '') && /마감/.test(it.title || '');
        out.push({ uid: `${it.id}-${it.date}`, title: it.title, date: d, time: ucas ? C.toKst(d, 'uk', 18, 0) : null });
      }
    }
    for (const ev of st.plan.events || []) {
      const d = ev && ev.date ? C.parse(ev.date) : null;
      if (d && C.dday(d, E.today()) >= -1) out.push({ uid: ev.id, title: ev.title, date: d, time: null });
    }
    if (!out.length) { E.toast('내 목록에서 지원 방식을 고르면 마감이 들어가요'); return; }
    E.download(`college-deadlines-${E.stamp()}.ics`, C.ics(out, new Date()), 'text/calendar');
    E.toast(`${out.length}개 일정을 담았어요`);
  }

  // 여름 프로그램 목록
  function summerHtml() {
    const list = (window.SUMMER || []).slice();
    if (!list.length) return '<p class="empty">여름 프로그램 자료가 없어요</p>';
    const now = E.today();
    const key = p => p.deadline2027 || (p.deadline2026 ? `${Number(p.deadline2026.slice(0, 4)) + 1}${p.deadline2026.slice(4)}` : '9999');
    list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const cards = list.map(p => {
      const v = st.summer[p.id] || '';
      const d27 = p.deadline2027 ? C.parse(p.deadline2027) : null;
      const past = d27 && C.dday(d27, now) < 0;
      let due;
      if (d27) due = `<b>${C.md(d27)}</b> <span class="fine">${past ? '마감 지남' : ddTxt(C.dday(d27, now))}</span>`;
      else if (p.deadline2026) due = `<span class="fine">작년 ${C.md(C.parse(p.deadline2026))} (2027년 미발표)</span>`;
      else due = '<span class="fine">마감 확인 못 함</span>';
      return `<div class="sumCard${past ? ' past' : ''}${v === 'out' ? ' dim' : ''}">
        <div class="sumTop">
          <span class="sk ${p.kind === 'selective' ? 'sel' : 'paid'}">${p.kind === 'selective' ? '선발형' : '유료'}</span>
          <b class="sumName">${esc(p.name)}</b>
          <a class="lnk fine" href="${esc(p.url)}" target="_blank" rel="noopener">공식 ↗</a>
        </div>
        <div class="sumHost">${esc(p.host || '')}${p.where ? `, ${esc(p.where)}` : ''}</div>
        <div class="sumFacts">
          <span><i>마감</i>${due}</span>
          ${p.cost ? `<span><i>비용</i>${esc(p.cost)}</span>` : ''}
          ${p.selectivity ? `<span><i>경쟁</i>${esc(p.selectivity)}</span>` : ''}
          ${p.dates2027 || p.dates2026 ? `<span><i>기간</i>${esc(p.dates2027 || `작년 ${p.dates2026}`)}</span>` : ''}
        </div>
        ${p.eligibility ? `<p class="orig"><b>대상</b> ${esc(p.eligibility)}</p>` : ''}
        ${p.summary ? `<p class="orig">${esc(p.summary)}</p>` : ''}
        <details class="more2"><summary>자세히</summary>
          ${p.deadlineNote ? `<p class="orig">${esc(p.deadlineNote)}</p>` : ''}
          ${p.aid ? `<p class="orig"><b>재정지원</b> ${esc(p.aid)}</p>` : ''}
          ${p.intlNote ? `<p class="orig"><b>국제학생</b> ${esc(p.intlNote)}</p>` : ''}
        </details>
        ${p.verified ? `<p class="orig fine">두 번째 대조: ${String(p.verified).startsWith('ok') ? '확인됨' : String(p.verified).startsWith('partial') ? '일부' : '못 함'}</p>` : ''}
        <div class="mini sm" role="group">${SUM_ST.map(([k, l]) => `<button type="button" data-sum="${esc(p.id)}" data-sv="${k}" class="${v === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>`;
    }).join('');
    return `<p class="fine sumNote">관심 이상으로 표시하면 2027년 마감이 로드맵에 들어가요. 선발형(무료나 장학금)이 입시에서 더 무게가 있어요.</p><div class="sumList">${cards}</div>`;
  }

  const MODES = [['road', '로드맵'], ['due', '학교 마감'], ['test', '시험'], ['summer', '여름 프로그램']];
  E.views.plan = {
    render(r) {
      const keys = MODES.map(m => m[0]);
      const mode = keys.includes(r.sub) ? r.sub : (keys.includes(st.plan.mode) ? st.plan.mode : 'road');
      const body = mode === 'road' ? roadHtml() : mode === 'due' ? dueHtml() : mode === 'test' ? testHtml() : summerHtml();
      $('#view-plan').innerHTML = `<div class="planTabs mini" role="group">${MODES.map(([k, l]) => `<button type="button" data-pmode="${k}" class="${mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>${body}`;
    },
    bind() {
      $('#view-plan').addEventListener('click', e => {
        const t = e.target;
        const pm = t.closest('[data-pmode]');
        if (pm) { st.plan.mode = pm.dataset.pmode; E.save(); location.hash = `#plan/${pm.dataset.pmode}`; return; }
        if (t.closest('[data-ics]')) { exportIcs(); return; }
        const cal = t.closest('[data-cal]');
        if (cal) { st.cal = cal.dataset.cal; E.save(); E.render(); return; }
        const dn = t.closest('[data-done]');
        if (dn) { const id = dn.dataset.done; if (st.plan.done[id]) delete st.plan.done[id]; else st.plan.done[id] = true; E.save(); E.render(); return; }
        if (t.closest('[data-add-ev]')) { openAddEvent(); return; }
        const de = t.closest('[data-del-ev]');
        if (de) { st.plan.events = st.plan.events.filter(x => x.id !== de.dataset.delEv); E.save(); E.render(); return; }
        if (t.closest('[data-past]')) { st.open.pastRoad = !st.open.pastRoad; E.save(); E.render(); return; }
        const sm = t.closest('[data-sum]');
        if (sm) { const id = sm.dataset.sum; if (st.summer[id] === sm.dataset.sv) delete st.summer[id]; else st.summer[id] = sm.dataset.sv; E.save(); E.render(); }
      });
    },
  };

  E.exportIcs = exportIcs;
})();

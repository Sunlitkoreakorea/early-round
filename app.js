// 공통: 저장, 라우팅, 도우미, 시트/토스트/백업. 화면은 v-*.js 가 EP.views 에 등록한다.
(() => {
  'use strict';

  const C = window.Core;
  const BASE = window.SCHOOLS || [];
  const KEY = 'early-round-v1';
  const KMLA_PROFILE = 'kmla-profile/v1';
  // ?preview: 미리보기 그림용. 예시 프로필로 보여 주고 아무것도 저장하지 않음
  const PREVIEW = /[?&]preview\b/.test(location.search);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const TABS = ['schools', 'map', 'board', 'plan', 'apply', 'me'];
  // 지도는 찾기 탭의 보기 하나
  const NAV = { schools: 'schools', map: 'schools', board: 'board', plan: 'plan', apply: 'apply', me: 'me' };

  const AID = { 'need-blind': 'need-blind', 'need-aware': 'need-aware', limited: '재정지원 적음', none: '재정지원 없음' };
  const TEST = { required: '필수', optional: '선택', flexible: '필수 (종류 자유)', blind: '안 봄' };

  // 예전 개인용 얼리 플랜 기록을 옮길 때: 그때 기본으로 보이던 학교와 드림 표시
  const OLD_LIST = ['yale', 'stanford', 'amherst', 'harvard', 'princeton', 'mit', 'brown', 'columbia', 'penn', 'uchicago', 'jhu',
    'williams', 'swarthmore', 'pomona', 'berkeley', 'wesleyan', 'carleton', 'bowdoin', 'middlebury', 'grinnell', 'colby', 'conncoll', 'rochester'];
  const OLD_DREAM = ['yale', 'stanford', 'amherst'];

  /* ───── 저장 ───── */
  function blankAct() { return { type: '', position: '', org: '', desc: '', grades: [], timing: '', hrs: 0, wks: 0, college: false, memo: '' }; }
  function blankHonor() { return { title: '', grades: [], level: '', memo: '' }; }
  function blankProfile() {
    return {
      gpa: null, sat: { rw: null, math: null }, target: { rw: null, math: null }, useTarget: false, ap: {}, needAid: false, majors: [],
      grade: null, season: null, citizen: 'kr', toefl: null, budget: null, regions: [], size: '', kind: '', setting: '', name: '',
    };
  }
  function blank() {
    return {
      ver: 2,
      picks: {}, star: {}, todo: {}, memo: {}, custom: [], cal: null, open: {},
      saved: {}, ownPlans: {}, results: {}, onboarded: false, kmlaAt: null,
      find: { q: '', f: {}, sort: 'fit', view: 'list' },
      profile: blankProfile(),
      apply: {
        acts: Array.from({ length: 10 }, blankAct),
        honors: Array.from({ length: 5 }, blankHonor),
        essay: { topic: '', text: '', status: '', prompt: null },
        addl: { text: '' },
        supp: {},
        drafts: {},
        recs: {},
      },
      plan: { done: {}, events: [], mode: null },
      compare: { ids: [], score: {} },
      summer: {},
      intlOpt: {},
      ucas: [],
    };
  }

  // 저장된 값에 빠진 칸을 기본값으로 채움 (옛 버전 백업도 받기 위해)
  function normalize(v) {
    const b = blank();
    if (!v || typeof v !== 'object') return b;
    const out = Object.assign(b, v);
    out.profile = Object.assign(blankProfile(), v.profile || {});
    out.profile.sat = Object.assign({ rw: null, math: null }, out.profile.sat || {});
    out.profile.target = Object.assign({ rw: null, math: null }, out.profile.target || {});
    out.profile.ap = out.profile.ap || {};
    for (const k of ['majors', 'regions']) if (!Array.isArray(out.profile[k])) out.profile[k] = [];
    const a = v.apply || {};
    out.apply = Object.assign(blank().apply, a);
    out.apply.acts = Array.from({ length: 10 }, (_, i) => Object.assign(blankAct(), (a.acts || [])[i] || {}));
    out.apply.honors = Array.from({ length: 5 }, (_, i) => Object.assign(blankHonor(), (a.honors || [])[i] || {}));
    out.apply.essay = Object.assign({ topic: '', text: '', status: '', prompt: null }, a.essay || {});
    out.apply.addl = Object.assign({ text: '' }, a.addl || {});
    for (const k of ['supp', 'drafts', 'recs']) if (!a[k] || typeof a[k] !== 'object') out.apply[k] = {};
    out.plan = Object.assign(blank().plan, v.plan || {});
    out.compare = Object.assign(blank().compare, v.compare || {});
    out.find = Object.assign(blank().find, v.find || {});
    if (!out.find.f || typeof out.find.f !== 'object') out.find.f = {};
    for (const k of ['picks', 'star', 'todo', 'memo', 'open', 'summer', 'intlOpt', 'saved', 'ownPlans', 'results']) if (!out[k] || typeof out[k] !== 'object') out[k] = {};
    if (!Array.isArray(out.custom)) out.custom = [];
    if (!Array.isArray(out.ucas)) out.ucas = [];
    return out;
  }

  // 예전 기록(ver 없음): 기본으로 보이던 학교를 내 목록에, 드림 표시는 그대로, 날짜는 그때처럼 2027 시즌
  function migrate(v) {
    for (const id of OLD_LIST) if (!(id in v.saved)) v.saved[id] = true;
    for (const id of OLD_DREAM) if (!(id in v.star)) v.star[id] = true;
    for (const id of Object.keys(v.intlOpt || {})) if (v.intlOpt[id]) v.saved[id] = true;
    if (!v.profile.grade && !v.profile.season) v.profile.season = 2027;
    v.onboarded = true;
    v.ver = 2;
  }

  function load() {
    let raw = null;
    if (!PREVIEW) try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    const v = normalize(raw);
    if (raw && typeof raw === 'object' && !raw.ver) migrate(v);
    v.find.q = ''; // 검색어는 새로 열 때마다 비움
    return v;
  }
  const st = load();
  function replaceState(v) {
    const n = normalize(v);
    if (v && typeof v === 'object' && !v.ver) migrate(n);
    for (const k of Object.keys(st)) delete st[k];
    Object.assign(st, n);
    applyOwnPlans();
  }
  let saveT;
  function save(now) {
    if (PREVIEW) return;
    clearTimeout(saveT);
    const run = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { toast('저장 공간이 부족해요'); } };
    if (now === false) saveT = setTimeout(run, 350); else run();
  }

  // KMLA 자료함의 학생 정보: 이름과 학년 (자료함에서 고친 시각이 바뀌었을 때만 다시 읽음)
  function kmlaProfile() {
    try { return JSON.parse(localStorage.getItem(KMLA_PROFILE)); } catch (e) { return null; }
  }
  function syncKmla() {
    const kp = kmlaProfile();
    if (!kp || !kp.at || kp.at === st.kmlaAt) return false;
    const g = Number(kp.grade);
    if (g >= 1 && g <= 3 && !st.profile.season) st.profile.grade = g;
    if (kp.name) st.profile.name = String(kp.name);
    st.kmlaAt = kp.at;
    return true;
  }

  /* ───── 학교 도우미 ───── */
  // 일정 자료가 없는 학교는 학생이 넣은 지원 방식과 마감을 쓴다
  function applyOwnPlans() {
    for (const s of BASE) {
      if (s._noPlans === undefined) s._noPlans = !(s.plans || []).some(p => p && p.deadline);
      if (!s._noPlans) continue;
      const own = st.ownPlans[s.id];
      s.plans = Array.isArray(own) ? own.filter(p => p && p.type).map(p => Object.assign({}, p, { own: true })) : [];
    }
  }
  const all = () => BASE.concat(st.custom);
  const byId = id => all().find(s => s.id === id);
  const ukById = id => (window.UK || []).find(s => s.id === id);
  const intlById = id => (window.INTL_OPTS || []).find(s => s.id === id);
  const isStar = s => !!st.star[s.id];
  const pickOf = s => st.picks[s.id] || null;
  const live = () => all().filter(s => pickOf(s) !== 'X');
  const chosen = () => all().filter(s => pickOf(s) && pickOf(s) !== 'X');
  const inList = s => { const p = pickOf(s); return p === 'X' ? false : !!(p || st.saved[s.id] || st.star[s.id] || s.own); };
  const myList = () => all().filter(inList);
  const due = (s, p) => C.shifted(p && p.deadline, s.own || (p && p.own));
  const chanceOf = (s, planType) => C.chance(s, s.stats, st.profile, planType === undefined ? pickOf(s) : planType);
  const season = () => C.seasonOf(st.profile, today());
  const syncShift = () => C.setShift(season() - C.DATA_YEAR);

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const chip = (t, extra = '') => `<span class="chip t-${t} ${extra}">${t === 'X' ? '제외' : t === 'RD' ? '정시' : t}</span>`;
  const tierChip = (tier, label) => (tier == null ? '<span class="tier tn">자료 없음</span>' : `<span class="tier t${tier}">${label || C.TIERS[tier]}</span>`);
  const ddTxt = n => (n == null ? '' : n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`);
  const today = () => new Date();
  const num = n => (n == null ? '' : Number(n).toLocaleString('en-US'));

  function keyPlan(s) {
    const p = pickOf(s);
    if (p && p !== 'X') return C.plan(s, p);
    const plans = C.sortPlans(s.plans || []);
    return plans.find(x => C.EARLY.includes(x.type)) || plans.find(x => x.type === 'ED2') || plans[0] || null;
  }

  // 마감을 한국 시각으로 (규칙을 모르는 학교나 직접 넣은 날짜는 null)
  function kstOf(s, p) {
    if (!p || p.own || s.own) return null;
    const rule = C.deadlineRule(s);
    const d = due(s, p);
    if (!rule || !d) return null;
    return { at: C.toKst(d, rule.zone, rule.hh, rule.mm), basis: rule.basis };
  }

  /* ───── 라우팅 ───── */
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('s/')) return { tab: 'schools', id: h.slice(2) };
    if (h.startsWith('share/')) return { tab: 'board', share: h.slice(6) };
    if (h === 'cal') return { tab: 'plan', sub: 'due' };
    const [tab, sub] = h.split('/');
    if (TABS.includes(tab)) return { tab, sub: sub || null };
    return { tab: 'schools', id: null };
  }

  const views = {};
  let lastTab = null;
  function render() {
    syncShift();
    const r = route();
    const res = C.check(all(), st.picks);
    $$('.tabs a').forEach(a => {
      const on = a.dataset.tab === NAV[r.tab];
      a.classList.toggle('on', on);
      a.setAttribute('aria-selected', on);
      const old = a.querySelector('.dot');
      if (old) old.remove();
      if (a.dataset.tab === 'board' && res.issues.some(i => i.level === 'bad')) a.insertAdjacentHTML('beforeend', '<span class="dot"></span>');
    });
    const A = season();
    const tag = $('#seasonTag');
    if (tag) tag.textContent = `${A} 가을 지원`;
    for (const t of TABS) $(`#view-${t}`).hidden = t !== r.tab;
    if (r.tab !== lastTab) { hideTip(); lastTab = r.tab; }
    const v = views[r.tab];
    if (v) v.render(r, res);
  }

  /* ───── 시트, 툴팁, 토스트 ───── */
  function openSheet(title, body, bind, opts) {
    const sh = $('#sheet');
    const b0 = sh.querySelector('.body');
    const keep = !sh.hidden && b0 && !(opts && opts.top) ? b0.scrollTop : 0;
    sh.className = `sheet${opts && opts.cls ? ` ${opts.cls}` : ''}`;
    sh.innerHTML = `<header><h3>${esc(title)}</h3><button type="button" class="done" data-close>${opts && opts.closeLabel ? esc(opts.closeLabel) : '완료'}</button></header>${body}`;
    sh.hidden = false;
    $('#scrim').hidden = false;
    const b = sh.querySelector('.body');
    if (b) b.scrollTop = keep;
    sh.querySelector('[data-close]').addEventListener('click', () => { if (opts && opts.onClose) opts.onClose(); closeSheet(); });
    if (bind) bind(sh);
  }
  function closeSheet() {
    const sh = $('#sheet');
    if (sh.hidden) return;
    sh.hidden = true;
    $('#scrim').hidden = true;
    sh.innerHTML = '';
    sh.className = 'sheet';
  }

  function showTip(html, x, y) {
    const t = $('#tip');
    t.innerHTML = html;
    t.hidden = false;
    const w = t.offsetWidth;
    const h = t.offsetHeight;
    const left = Math.min(window.innerWidth - w - 8, Math.max(8, x - w / 2));
    const top = y - h - 14 < 60 ? y + 16 : y - h - 14;
    t.style.left = `${left}px`;
    t.style.top = `${top}px`;
  }
  function hideTip() { $('#tip').hidden = true; }

  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 1900);
  }

  /* ───── 지원 방식과 마감 넣기 (직접 추가한 학교, 자료가 적은 학교) ───── */
  const TYPES = ['ED', 'EA', 'REA', 'SCEA', 'ED2', 'RD'];
  function plansForm(cur) {
    const map = Object.fromEntries((cur || []).map(p => [p.type, p.deadline || '']));
    return TYPES.map(t => `<div class="prow"><button type="button" class="tg${t in map ? ' on' : ''}" data-tg="${t}">${t === 'RD' ? '정시' : t}</button><input type="date" data-date="${t}" value="${esc(map[t] || '')}" ${t in map ? '' : 'disabled'} aria-label="${t} 마감"></div>`).join('');
  }
  function readPlans(sh) {
    return $$('.tg.on', sh).map(tg => ({ type: tg.dataset.tg, deadline: sh.querySelector(`[data-date="${tg.dataset.tg}"]`).value || null }));
  }
  function bindPlanToggles(sh, sync) {
    sh.querySelectorAll('.tg').forEach(tg => tg.addEventListener('click', () => {
      tg.classList.toggle('on');
      const inp = sh.querySelector(`[data-date="${tg.dataset.tg}"]`);
      inp.disabled = !tg.classList.contains('on');
      if (!inp.disabled) inp.focus();
      if (sync) sync();
    }));
  }

  function openAdd() {
    openSheet('학교 직접 추가', `<div class="body"><div class="form">
      <label class="lbl" for="addName">이름</label>
      <input type="text" id="addName" autocomplete="off">
      <span class="lbl">방식과 마감</span>
      ${plansForm([])}
      <button type="button" class="save" id="addSave" disabled>추가</button>
    </div></div>`, sh => {
      const name = sh.querySelector('#addName');
      const btn = sh.querySelector('#addSave');
      const sync = () => { btn.disabled = !name.value.trim() || !sh.querySelector('.tg.on'); };
      bindPlanToggles(sh, sync);
      name.addEventListener('input', sync);
      btn.addEventListener('click', () => {
        const s = { id: 'c' + Date.now().toString(36), name: name.value.trim(), own: true, plans: readPlans(sh) };
        st.custom.push(s);
        save();
        closeSheet();
        location.hash = `#s/${s.id}`;
        toast('추가했어요');
      });
      setTimeout(() => name.focus(), 30);
    });
  }

  function openOwnPlans(s) {
    openSheet(`${s.name} 지원 방식`, `<div class="body"><div class="form">
      <p class="fine">학교 입학처에서 확인한 방식과 마감을 넣어요. 넣은 날짜는 그대로 보여요.</p>
      ${plansForm(st.ownPlans[s.id] || [])}
      <button type="button" class="save" id="ownSave">저장</button>
    </div></div>`, sh => {
      bindPlanToggles(sh);
      sh.querySelector('#ownSave').addEventListener('click', () => {
        const plans = readPlans(sh);
        if (plans.length) st.ownPlans[s.id] = plans; else delete st.ownPlans[s.id];
        if (st.picks[s.id] && st.picks[s.id] !== 'X' && !plans.some(p => p.type === st.picks[s.id])) delete st.picks[s.id];
        applyOwnPlans();
        save();
        closeSheet();
        render();
      });
    });
  }

  /* ───── 백업 / 불러오기 ───── */
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function stamp() { const d = new Date(); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }
  function exportJson() {
    download(`college-plan-${stamp()}.json`, JSON.stringify({ app: 'early-round', v: 3, saved: new Date().toISOString(), state: st }, null, 2), 'application/json');
    toast('백업 파일을 저장했어요');
  }

  function importJson(file) {
    const fr = new FileReader();
    fr.onload = () => {
      let v;
      try { v = JSON.parse(fr.result); } catch (e) { v = null; }
      if (!v || v.app !== 'early-round' || !v.state) { toast('이 사이트 백업 파일이 아니에요'); return; }
      if (v.kind === 'seed') {
        // 내 정보 파일: 들어 있는 칸만 채우고 나머지(고른 학교 등)는 그대로
        if (!confirm('내 정보 파일로 프로필, 지원서, 개인 일정을 채울까요?')) return;
        const cur = JSON.parse(JSON.stringify(st));
        const s2 = v.state;
        if (s2.profile) cur.profile = Object.assign(cur.profile, s2.profile);
        if (s2.apply) cur.apply = Object.assign(cur.apply, s2.apply);
        if (s2.plan && s2.plan.events) cur.plan.events = s2.plan.events;
        if (s2.memo) cur.memo = Object.assign(cur.memo, s2.memo);
        cur.onboarded = true;
        replaceState(cur);
      } else {
        if (!confirm('지금 기록을 백업 파일 내용으로 바꿀까요?')) return;
        replaceState(v.state);
      }
      save();
      render();
      toast('불러왔어요');
    };
    fr.readAsText(file);
  }

  /* ───── 공통 이벤트 ───── */
  function bindGlobal() {
    document.addEventListener('click', e => {
      const t = e.target;
      const menu = $('#menu');
      if (t.closest('#moreBtn')) {
        menu.hidden = !menu.hidden;
        $('#moreBtn').setAttribute('aria-expanded', !menu.hidden);
        return;
      }
      if (!t.closest('.menu')) menu.hidden = true;
      const act = t.closest('[data-act]');
      if (act) {
        menu.hidden = true;
        if (act.dataset.act === 'add') openAdd();
        if (act.dataset.act === 'export') exportJson();
        if (act.dataset.act === 'import') $('#importFile').click();
        if (act.dataset.act === 'setup' && window.EP.openOnboard) window.EP.openOnboard(0);
        return;
      }
      if (t.closest('#scrim') && !$('#sheet').classList.contains('onb')) { closeSheet(); return; }
      if (!t.closest('#tip') && !t.closest('[data-tipkeep]')) hideTip();
      const go = t.closest('[data-go]');
      if (go && !t.closest('button:not([data-go])')) { location.hash = `#s/${encodeURIComponent(go.dataset.go)}`; }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (!$('#sheet').classList.contains('onb')) closeSheet(); hideTip(); $('#menu').hidden = true; }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go][tabindex]')) {
        e.preventDefault();
        location.hash = `#s/${encodeURIComponent(e.target.dataset.go)}`;
      }
    });
    $('#importFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) importJson(f);
      e.target.value = '';
    });
    window.addEventListener('hashchange', () => {
      if (!$('#sheet').classList.contains('onb')) closeSheet();
      render();
      const r = route();
      if (r.tab !== 'schools' || matchMedia('(max-width: 760px)').matches) window.scrollTo(0, 0);
    });
    window.addEventListener('storage', e => {
      if (e.key === KEY) { replaceState(load()); render(); }
      if (e.key === KMLA_PROFILE && syncKmla()) { save(); render(); }
    });
    matchMedia('(max-width: 760px)').addEventListener('change', render);
  }

  window.EP = {
    C, st, KEY, AID, TEST, TABS, views, TYPES,
    $, $$, esc, chip, tierChip, ddTxt, today, num, download, stamp,
    all, byId, ukById, intlById, isStar, pickOf, live, chosen, inList, myList, due, kstOf, chanceOf, keyPlan, season,
    save, render, route, openSheet, closeSheet, showTip, hideTip, toast, replaceState, normalize, blank, blankProfile,
    openOwnPlans, applyOwnPlans, kmlaProfile,
    start() {
      if (PREVIEW) {
        Object.assign(st.profile, { grade: 2, season: null, majors: ['cs', 'econ'], regions: ['ne'], needAid: true, sat: { rw: 720, math: 780 } });
        for (const id of ['mit', 'yale', 'brown', 'cmu', 'uiuc', 'bu']) st.saved[id] = true;
        st.picks.yale = 'SCEA';
        st.onboarded = true;
      }
      applyOwnPlans();
      if (!PREVIEW && syncKmla()) save();
      bindGlobal();
      for (const v of Object.values(views)) if (v.bind) v.bind();
      render();
      if (!st.onboarded && window.EP.openOnboard) window.EP.openOnboard(0);
    },
  };
  // 시험용
  window.__ep = { state: () => st, render, check: () => C.check(all(), st.picks) };
})();

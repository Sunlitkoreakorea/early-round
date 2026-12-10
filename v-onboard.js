// 처음 설정 5단계 + 나 탭과 같이 쓰는 프로필 입력 조각
(() => {
  'use strict';
  const E = window.EP;
  const { C, st, esc } = E;

  const CITIZEN = [['kr', '국제학생', '미국 시민권, 영주권 없음'], ['us', '미국 시민권', ''], ['pr', '미국 영주권', '']];
  const BUDGET = [[null, '상관없음'], [40000, '4만 달러'], [60000, '6만 달러'], [80000, '8만 달러']];
  const KIND = [['', '상관없음'], ['univ', '종합대'], ['lac', '리버럴 아츠']];
  const SIZE = [['', '상관없음'], ['small', '5천 명 아래'], ['mid', '5천~1만 5천'], ['large', '1만 5천 넘음']];
  const SETTING = [['', '상관없음'], ['city', '도시'], ['suburb', '교외'], ['rural', '소도시와 시골']];
  const REGIONS = [['ne', '동북부'], ['mw', '중서부'], ['s', '남부'], ['w', '서부']];

  const seg = (key, opts, cur) => `<div class="pseg" role="group">${opts.map(([v, l, sub]) => `<button type="button" data-pf="${key}" data-pv="${v == null ? '' : v}" class="${String(cur ?? '') === String(v ?? '') ? 'on' : ''}">${esc(l)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`).join('')}</div>`;

  function stepper(key, val, label) {
    return `<div class="meStep"><span class="lbl">${label}</span>
      <div class="step"><button type="button" data-sat="${key}" data-d="-10" aria-label="${label} 10 내리기">−</button><b>${val ?? '—'}</b><button type="button" data-sat="${key}" data-d="10" aria-label="${label} 10 올리기">＋</button></div></div>`;
  }

  /* ───── 조각 ───── */
  const F = {
    grade() {
      const p = st.profile;
      const A = E.season();
      const kp = E.kmlaProfile();
      const g = p.season ? '' : p.grade;
      return `${seg('grade', [[1, '1학년'], [2, '2학년'], [3, '3학년']], g)}
        <p class="pnote">${A}년 가을에 지원, ${A + 1}년 입학${kp && kp.grade && Number(kp.grade) === Number(p.grade) ? ' <span class="fine">KMLA 자료함에서 가져옴</span>' : ''}</p>`;
    },
    season() {
      const p = st.profile;
      const y = new Date().getFullYear();
      const opts = [[null, '학년대로']].concat([y - 1, y, y + 1, y + 2, y + 3].map(v => [v, `${v} 가을`]));
      return `<label class="psel"><span class="sr">지원 시즌</span><select data-season>${opts.map(([v, l]) => `<option value="${v ?? ''}"${String(p.season ?? '') === String(v ?? '') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
    },
    citizen() { return seg('citizen', CITIZEN, st.profile.citizen || 'kr'); },
    scores() {
      const p = st.profile;
      const now = p.sat.rw && p.sat.math ? p.sat.rw + p.sat.math : null;
      const tgt = p.target.rw && p.target.math ? p.target.rw + p.target.math : null;
      return `<div class="satRow"><span class="satK">SAT</span>${stepper('sat.rw', p.sat.rw, 'RW')}${stepper('sat.math', p.sat.math, 'Math')}<span class="satT">${now ?? '—'}</span></div>
        <div class="satRow"><span class="satK">목표</span>${stepper('target.rw', p.target.rw, 'RW')}${stepper('target.math', p.target.math, 'Math')}<span class="satT">${tgt ?? '—'}</span></div>
        <button type="button" class="sw${p.useTarget ? ' on' : ''}" data-me="useTarget" role="switch" aria-checked="${p.useTarget}" ${tgt ? '' : 'disabled'}><span>목표 점수로 판단</span><span class="knob"></span></button>
        <div class="numRow">
          <label><span class="lbl">GPA</span><input type="text" inputmode="decimal" autocomplete="off" class="gpaIn" data-num="gpa" value="${p.gpa != null ? p.gpa : ''}" placeholder="4.50" aria-label="GPA"><span class="gpaMax">/ 5.0</span></label>
          <label><span class="lbl">TOEFL</span><input type="text" inputmode="numeric" autocomplete="off" class="gpaIn" data-num="toefl" value="${p.toefl != null ? p.toefl : ''}" placeholder="110" aria-label="TOEFL"><span class="gpaMax">/ 120</span></label>
        </div>`;
    },
    majors() {
      const p = st.profile;
      return `<div class="majChips">${C.MAJORS.map(([k, l]) => {
        const i = (p.majors || []).indexOf(k);
        return `<button type="button" class="mchip${i >= 0 ? ' on' : ''}" data-major="${k}">${i >= 0 ? `<b>${i + 1}</b>` : ''}${l}</button>`;
      }).join('')}</div>`;
    },
    aid() {
      const p = st.profile;
      return `<button type="button" class="sw${p.needAid ? ' on' : ''}" data-me="needAid" role="switch" aria-checked="${p.needAid}"><span>재정지원 필요</span><span class="knob"></span></button>
        <span class="lbl">1년 예산</span>${seg('budget', BUDGET, p.budget)}`;
    },
    prefs() {
      const p = st.profile;
      return `<span class="lbl">지역 <span class="fine">여러 개</span></span>
        <div class="pseg multi" role="group">${REGIONS.map(([v, l]) => `<button type="button" data-region="${v}" class="${p.regions.includes(v) ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="lbl">종류</span>${seg('kind', KIND, p.kind)}
        <span class="lbl">학부생 수</span>${seg('size', SIZE, p.size)}
        <span class="lbl">환경</span>${seg('setting', SETTING, p.setting)}`;
    },
  };

  // 프로필 입력 클릭 처리 (처리했으면 true)
  function click(t) {
    const p = st.profile;
    const pf = t.closest('[data-pf]');
    if (pf) {
      const k = pf.dataset.pf;
      let v = pf.dataset.pv;
      if (k === 'grade') { p.grade = Number(v); p.season = null; }
      else if (k === 'budget') p.budget = v ? Number(v) : null;
      else p[k] = v;
      return true;
    }
    const rg = t.closest('[data-region]');
    if (rg) { const v = rg.dataset.region; p.regions = p.regions.includes(v) ? p.regions.filter(x => x !== v) : p.regions.concat(v); return true; }
    const sb = t.closest('[data-sat]');
    if (sb) {
      const [grp, k] = sb.dataset.sat.split('.');
      const cur = p[grp][k];
      p[grp][k] = cur == null ? (k === 'math' ? 700 : 650) : Math.max(200, Math.min(800, cur + Number(sb.dataset.d)));
      if (!(p.target.rw && p.target.math)) p.useTarget = false;
      return true;
    }
    const mj = t.closest('[data-major]');
    if (mj) {
      const k = mj.dataset.major;
      p.majors = p.majors.includes(k) ? p.majors.filter(x => x !== k) : p.majors.concat(k);
      return true;
    }
    const me = t.closest('[data-me]');
    if (me && !me.disabled) { p[me.dataset.me] = !p[me.dataset.me]; return true; }
    return false;
  }

  // 숫자 칸: 칠 때마다 저장, 화면은 그대로
  function input(el) {
    if (!el.matches('[data-num]')) return false;
    const k = el.dataset.num;
    const raw = el.value.trim().replace(',', '.');
    if (raw === '') { st.profile[k] = null; el.classList.remove('bad'); E.save(false); return true; }
    const ok = k === 'gpa' ? /^\d(\.\d{0,3})?$/.test(raw) && Number(raw) <= 5 : /^\d{1,3}$/.test(raw) && Number(raw) <= 120;
    el.classList.toggle('bad', !ok);
    if (ok) { st.profile[k] = k === 'gpa' ? Math.round(Number(raw) * 1000) / 1000 : Number(raw); E.save(false); }
    return true;
  }
  function change(el) {
    if (!el.matches('[data-season]')) return false;
    st.profile.season = el.value ? Number(el.value) : null;
    return true;
  }

  /* ───── 처음 설정 ───── */
  const STEPS = [
    ['몇 학년이에요?', () => F.grade()],
    ['국적', () => F.citizen()],
    ['점수 <span class="fine">아직 없으면 넘어가요</span>', () => F.scores()],
    ['관심 전공 <span class="fine">누른 순서가 1지망</span>', () => F.majors()],
    ['원하는 학교', () => `${F.aid()}${F.prefs()}`],
  ];

  function openOnboard(i) {
    const n = Math.max(0, Math.min(STEPS.length - 1, i || 0));
    const [title, body] = STEPS[n];
    const last = n === STEPS.length - 1;
    const finish = () => { st.onboarded = true; st.find.sort = 'fit'; E.save(); };
    E.openSheet('처음 설정', `<div class="body onbBody">
        <div class="onbDots">${STEPS.map((_, k) => `<i class="${k === n ? 'on' : k < n ? 'done' : ''}"></i>`).join('')}</div>
        <h4 class="onbQ">${title}</h4>
        <div class="onbStep">${body()}</div>
      </div>
      <footer class="onbNav">
        ${n ? '<button type="button" class="ghostBtn" data-onb="prev">이전</button>' : '<span></span>'}
        <button type="button" class="save" data-onb="${last ? 'done' : 'next'}">${last ? '맞는 학교 보기' : '다음'}</button>
      </footer>`, sh => {
      // 시트 요소는 계속 같은 것이라 안쪽 요소에만 붙임
      const parts = [sh.querySelector('.onbBody'), sh.querySelector('.onbNav')];
      const onClick = e => {
        const nav = e.target.closest('[data-onb]');
        if (nav) {
          const a = nav.dataset.onb;
          if (a === 'prev') openOnboard(n - 1);
          else if (a === 'next') openOnboard(n + 1);
          else { finish(); E.closeSheet(); if (location.hash && location.hash !== '#') location.hash = '#'; else E.render(); E.toast('나와 맞는 순으로 정렬했어요'); }
          return;
        }
        if (click(e.target)) { E.save(); openOnboard(n); E.render(); }
      };
      parts.forEach(el => el.addEventListener('click', onClick));
      parts[0].addEventListener('input', e => { input(e.target); });
      parts[0].addEventListener('change', e => { if (change(e.target)) { E.save(); openOnboard(n); E.render(); } });
    }, { cls: 'onb', closeLabel: '나중에', top: true, onClose: () => { finish(); E.render(); } });
  }

  E.profileForm = F;
  E.profileClick = click;
  E.profileInput = input;
  E.profileChange = change;
  E.openOnboard = openOnboard;
})();

// 나 탭: 학년, 국적, 점수, 전공, 원하는 학교, AP + 내 목록 학교별 가능성
(() => {
  'use strict';
  const E = window.EP;
  const { C, st, $, esc, chip, tierChip } = E;
  const AP_LIST = ['Biology', 'Chemistry', 'Physics 1', 'Physics C: Mechanics', 'Calculus AB', 'Calculus BC', 'Statistics', 'Computer Science A', 'Psychology',
    'Microeconomics', 'Macroeconomics', 'English Language', 'English Literature', 'US History', 'World History', 'US Government', 'Human Geography', 'Environmental Science', 'Art History'];

  function overview() {
    const list = E.myList().filter(s => !s.own).map(s => Object.assign({ s }, E.chanceOf(s)));
    if (!list.length) return '<p class="empty">찾기 탭에서 학교를 내 목록에 넣으면 여기 모여요</p>';
    list.sort((a, b) => ((b.tier ?? -1) - (a.tier ?? -1)) || a.s.name.localeCompare(b.s.name));
    const domestic = st.profile.citizen === 'us' || st.profile.citizen === 'pr';
    return `<div class="ov">${list.map(x => {
      const p = E.pickOf(x.s);
      const noAid = !domestic && st.profile.needAid && (x.s.intlAid === 'none' || (x.s.public && x.s.intlAid !== 'need-blind' && x.s.meetsNeed !== true));
      return `<a class="ovRow" href="#s/${encodeURIComponent(x.s.id)}">${tierChip(x.tier, x.label)}<span class="nm">${E.isStar(x.s) ? '<span class="cstar">★</span> ' : ''}${esc(x.s.name)}${noAid ? ' <span class="noaid">재정지원 거의 없음</span>' : ''}</span>${p ? chip(p) : '<span></span>'}</a>`;
    }).join('')}</div>`;
  }

  E.views.me = {
    render() {
      const p = st.profile;
      const F = E.profileForm;
      const A = E.season();
      const now = p.sat.rw && p.sat.math ? p.sat.rw + p.sat.math : null;
      const tgt = p.target.rw && p.target.math ? p.target.rw + p.target.math : null;
      $('#view-me').innerHTML = `
        <div class="meGrid">
          <div class="meCol">
            <section class="card2">
              <h3>${p.name ? `${esc(p.name)}` : '학년'} <span class="fine">${A} 가을 지원</span></h3>
              ${F.grade()}
              <div class="pline"><span class="lbl">지원 시즌</span>${F.season()}</div>
              <span class="lbl">국적</span>${F.citizen()}
            </section>
            <section class="card2"><h3>점수</h3>${F.scores()}</section>
            <section class="card2"><h3>관심 전공 <span class="fine">고른 순서가 1지망</span></h3>${F.majors()}</section>
            <section class="card2"><h3>재정지원과 예산</h3>${F.aid()}</section>
            <section class="card2"><h3>원하는 학교</h3>${F.prefs()}</section>
            <section class="card2">
              <h3>AP <span class="fine">${A}년 5월까지 볼 과목, 받은 점수</span></h3>
              ${AP_LIST.filter(k => p.ap[k] || AP_LIST.indexOf(k) < 9 || st.open.apAll).map(k => {
                const v = p.ap[k] || {};
                return `<div class="apRow"><button type="button" class="ck${v.plan ? ' on' : ''}" data-ap-plan="${esc(k)}" aria-label="${esc(k)} 응시">${v.plan ? '✓' : ''}</button><span class="nm">${esc(k)}</span>
                  <div class="step sm"><button type="button" data-ap="${esc(k)}" data-d="-1" aria-label="점수 내리기">−</button><b>${v.score ?? '—'}</b><button type="button" data-ap="${esc(k)}" data-d="1" aria-label="점수 올리기">＋</button></div></div>`;
              }).join('')}
              ${st.open.apAll ? '' : '<button type="button" class="ghostBtn sm" data-apall>과목 더 보기</button>'}
            </section>
          </div>
          <div class="meCol">
            <section class="card2">
              <h3>내 목록 가능성 <span class="fine">${p.useTarget && tgt ? `목표 ${tgt} 기준` : now ? `지금 ${now} 기준` : '점수 없이'}</span></h3>
              ${overview()}
              <p class="fine rulesNote">합격률, SAT 위치, 국적과 재정지원 방식, ED 여부로 정한 규칙이에요. 합격률 15% 아래 학교는 '도전'보다 위로 안 올라가요.</p>
            </section>
            <section class="card2">
              <h3>기록</h3>
              <p class="fine">기록은 이 브라우저에만 저장돼요. 기기를 바꿀 땐 백업 파일로 옮겨요.</p>
              <div class="btnRow">
                <button type="button" class="ghostBtn" data-act="export">백업 저장</button>
                <button type="button" class="ghostBtn" data-act="import">불러오기</button>
                <button type="button" class="ghostBtn" data-act="setup">처음 설정 다시</button>
              </div>
            </section>
          </div>
        </div>`;
    },
    bind() {
      const root = $('#view-me');
      root.addEventListener('click', e => {
        const t = e.target;
        const p = st.profile;
        if (E.profileClick(t)) { E.save(); E.render(); return; }
        if (t.closest('[data-apall]')) { st.open.apAll = true; E.save(); E.render(); return; }
        const ap = t.closest('[data-ap]');
        if (ap) {
          const k = ap.dataset.ap;
          const v = p.ap[k] = p.ap[k] || {};
          const d = Number(ap.dataset.d);
          if (v.score == null) v.score = d > 0 ? 1 : null;
          else { v.score += d; if (v.score < 1) v.score = null; if (v.score > 5) v.score = 5; }
          E.save(); E.render(); return;
        }
        const apP = t.closest('[data-ap-plan]');
        if (apP) { const k = apP.dataset.apPlan; p.ap[k] = p.ap[k] || {}; p.ap[k].plan = !p.ap[k].plan; E.save(); E.render(); }
      });
      root.addEventListener('input', e => { E.profileInput(e.target); });
      root.addEventListener('change', e => { if (E.profileChange(e.target)) { E.save(); E.render(); } });
      root.addEventListener('keydown', e => {
        if (E.profileKey(e)) { E.save(); E.render(); return; }
        if (e.key === 'Enter' && e.target.matches('[data-num]')) e.target.blur();
      });
    },
  };
})();

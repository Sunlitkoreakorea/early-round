// 내 목록 탭: 요약, 조합 검사, 칸, 아직 정하지 않은 곳, 균형과 제안, UCAS, 시나리오, 비교, 결과, 원서 비용, 도구
(() => {
  'use strict';
  const E = window.EP;
  const { C, st, $, esc, chip, tierChip, ddTxt } = E;

  const RES = [['', '—'], ['applied', '지원함'], ['admit', '합격'], ['defer', '보류'], ['wait', '대기'], ['reject', '불합격']];

  function card(s, t, bad) {
    const pl = C.plan(s, t);
    const d = E.due(s, pl);
    const ch = E.chanceOf(s);
    return `<div class="card${bad ? ' bad' : ''}" data-go="${esc(s.id)}" role="link" tabindex="0">
      <div class="top">${chip(t)}${E.isStar(s) ? '<span class="cstar">★</span>' : ''}</div>
      <div class="nm">${esc(s.name)}</div>
      <div class="meta"><b>${C.md(d)}</b><span>${ddTxt(C.dday(d, E.today()))}</span>${s.intlAid ? `<span>${esc(E.AID[s.intlAid] || s.intlAid)}</span>` : ''}</div>
      ${ch.tier != null ? `<div class="meta">${tierChip(ch.tier, ch.label)}</div>` : ''}
      <button type="button" class="rm" data-rm="${esc(s.id)}" aria-label="빼기">×</button>
    </div>`;
  }

  const ukMine = () => (window.UK || []).filter(s => st.saved[s.id] || (st.ucas || []).some(x => x.school === s.id));
  const inMine = () => (window.INTL_OPTS || []).filter(o => st.saved[o.id] || st.intlOpt[o.id]);

  /* ───── 요약 ───── */
  function summaryHtml() {
    const us = E.myList();
    const uk = ukMine();
    const io = inMine();
    const n = us.length + uk.length + io.length;
    const now = E.today();
    let next = null;
    for (const s of E.chosen()) {
      const d = E.due(s, C.plan(s, E.pickOf(s)));
      if (d && C.dday(d, now) >= 0 && (!next || d < next.d)) next = { s, d };
    }
    const picked = E.chosen().length;
    const dream = us.filter(E.isStar).length;
    const tile = (k, v, sub) => `<div class="tile"><div class="tk">${k}</div><div class="tv">${v}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`;
    return `<div class="tiles sumTiles">
      ${tile('내 목록', `${n}곳`, [us.length ? `미국 ${us.length}` : '', uk.length ? `영국 ${uk.length}` : '', io.length ? `그 밖 ${io.length}` : ''].filter(Boolean).join(', ') || '찾기 탭에서 ♡')}
      ${tile('방식 정함', `${picked}곳`, us.length - picked > 0 ? `안 정한 곳 ${us.length - picked}` : '')}
      ${tile('다음 마감', next ? ddTxt(C.dday(next.d, now)) : '—', next ? `${esc(next.s.name)} ${C.md(next.d)}` : '')}
      ${tile('드림', `${dream}곳`, '')}
    </div>`;
  }

  /* ───── 아직 방식 안 정한 곳 ───── */
  function undecidedHtml() {
    const list = E.myList().filter(s => !E.pickOf(s));
    if (!list.length) return '';
    list.sort((a, b) => (E.isStar(b) - E.isStar(a)) || a.name.localeCompare(b.name));
    const rows = list.map(s => {
      const plans = C.sortPlans(s.plans || []);
      const ch = s.own ? null : E.chanceOf(s);
      const btns = plans.length
        ? plans.map(p => `<button type="button" class="pchip" data-qpick="${esc(s.id)}" data-t="${p.type}">${chip(p.type)}<span>${C.md(E.due(s, p))}</span></button>`).join('')
        : `<button type="button" class="ghostBtn sm" data-own="${esc(s.id)}">+ 방식, 마감 넣기</button>`;
      return `<div class="uRow">
        <a class="nm" href="#s/${encodeURIComponent(s.id)}">${E.isStar(s) ? '<span class="cstar">★</span> ' : ''}${esc(s.name)}</a>
        ${ch && ch.tier != null ? tierChip(ch.tier, ch.label) : '<span></span>'}
        <div class="uBtns">${btns}</div>
        <button type="button" class="rm" data-unsave="${esc(s.id)}" aria-label="목록에서 빼기">×</button>
      </div>`;
    }).join('');
    return `<section class="slot"><header><h3>방식 안 정한 곳</h3><span>${list.length}곳, 누르면 그 방식으로</span></header><div class="uList">${rows}</div></section>`;
  }

  /* ───── 균형 + 제안 ───── */
  function balanceHtml() {
    const base = E.myList().filter(s => !s.own && E.pickOf(s) !== 'X');
    const items = base.map(s => Object.assign({ s }, E.chanceOf(s)));
    const total = items.length;
    if (!total) return '';
    const b = C.balance(items);
    const seg = b.n.map((n, i) => (n ? `<i class="bseg t${i}" style="flex:${n}" title="${C.TIERS[i]} ${n}"></i>` : '')).join('') + (b.unknown ? `<i class="bseg tn" style="flex:${b.unknown}"></i>` : '');
    const domestic = st.profile.citizen === 'us' || st.profile.citizen === 'pr';
    const tips = [];
    if (total < 6) tips.push('보통 8~12곳을 써요');
    if (b.safe < 2) tips.push('적정이나 안정 학교를 2곳 넘게 넣어 두세요');
    if (b.n[0] + b.n[1] > total * 0.6 && total >= 4) tips.push('어려운 학교가 많아요');
    if (st.profile.needAid && !domestic && b.safe === 0) tips.push('재정지원이 필요하면 미국 밖 학교도 같이 챙기세요');
    // 제안: 아직 목록에 없는 학교 중 나와 맞고 적정 이상인 곳
    let sugg = '';
    if (b.safe < 3) {
      const cand = E.all().filter(s => !s.own && !E.inList(s) && E.pickOf(s) !== 'X')
        .map(s => ({ s, ch: E.chanceOf(s) })).filter(x => x.ch.tier != null && x.ch.tier >= 3)
        .map(x => Object.assign(x, { f: E.fitOf(x.s) })).filter(x => x.f.score >= 55)
        .sort((a, b) => b.f.score - a.f.score).slice(0, 6);
      if (cand.length) {
        sugg = `<div class="sugg"><span class="lbl">나와 맞는 적정, 안정 학교</span>${cand.map(x => `<div class="sgRow"><a href="#s/${encodeURIComponent(x.s.id)}">${esc(x.s.name)}</a>${tierChip(x.ch.tier, x.ch.label)}<span class="fine">${esc(x.f.reasons.filter(r => r.v > 0).slice(0, 2).map(r => r.t).join(', '))}</span><button type="button" class="ghostBtn sm" data-addsave="${esc(x.s.id)}">♡ 넣기</button></div>`).join('')}</div>`;
      }
    }
    return `<section class="slot">
      <header><h3>균형</h3><span>미국 ${total}곳</span></header>
      <div class="bbar">${seg}</div>
      <div class="blegend">${b.n.map((n, i) => `<span>${tierChip(i)} ${n}</span>`).join('')}${b.unknown ? `<span>${tierChip(null)} ${b.unknown}</span>` : ''}</div>
      ${tips.length ? `<ul class="issues">${tips.map(t => `<li class="warn">${esc(t)}</li>`).join('')}</ul>` : ''}
      ${sugg}
    </section>`;
  }

  /* ───── 미국 밖 (캐나다, 아시아) ───── */
  function intlHtml() {
    const list = inMine();
    if (!list.length) return '';
    return `<section class="slot"><header><h3>미국 밖</h3><span>${list.length}곳</span></header>
      <div class="uList">${list.map(o => {
        const d = o.deadline && /^\d{4}-\d{2}-\d{2}$/.test(o.deadline) ? C.parse(o.deadline) : null;
        return `<div class="uRow"><a class="nm" href="#s/${encodeURIComponent(o.id)}">${esc(o.name)}</a><span class="fine">${esc(o.country || '')}</span>
          <div class="uBtns"><span class="fine">${d ? `마감 ${d.getFullYear()}. ${C.md(d)}` : ''}</span></div>
          <button type="button" class="rm" data-xunsave="${esc(o.id)}" aria-label="목록에서 빼기">×</button></div>`;
      }).join('')}</div>
      <p class="fine costNote">날짜는 조사한 시즌 기준이에요. 지원하는 해 일정은 학교에서 다시 확인하세요.</p></section>`;
  }

  function scenHtml() {
    const sc = C.scenarios(E.all(), st.picks);
    if (!sc.length) return '';
    const ed2Row = list => {
      const mine = list.filter(E.inList);
      const show = (mine.length ? mine : list).slice(0, 8);
      return show.length
        ? `<div class="e2">${show.map(x => {
          const pl = C.plan(x, 'ED2');
          const ch = E.chanceOf(x, 'ED2');
          return `<a class="e2i${st.picks[x.id] === 'ED2' ? ' on' : ''}" href="#s/${encodeURIComponent(x.id)}">${esc(x.name)}<span class="fine">${C.md(E.due(x, pl))}</span>${tierChip(ch.tier, ch.label)}</a>`;
        }).join('')}</div>`
        : '<p class="fine">쓸 수 있는 ED2 학교가 없어요</p>';
    };
    return `<section class="slot"><header><h3>12월 시나리오</h3></header>${sc.map(x => {
      const s = x.school;
      const notify = C.notifyKo(C.plan(s, x.type));
      return `<div class="scen">
        <div class="scHead">${chip(x.type)}<b>${esc(s.name)}</b><span class="fine">발표 ${esc(notify)}</span></div>
        <div class="scRow"><span class="out ok">합격</span><span>${x.binding ? '나머지 지원 모두 취소, 재정지원 확인 후 등록' : '5월 1일까지 결정, 다른 지원은 계속'}</span></div>
        <div class="scRow"><span class="out mid">보류</span><span>정시로 넘어감. 1월에 성적 업데이트와 계속 관심 편지, ED2도 가능${x.binding ? ' (보류면 대부분 구속이 풀리지만 학교별 확인)' : ''}</span></div>
        <div class="scRow"><span class="out no">불합격</span><span>정시 원서 계속 + ED2 중 하나</span></div>
        <div class="scSub">ED2로 쓸 수 있는 곳</div>
        ${ed2Row(x.ed2)}
      </div>`;
    }).join('')}</section>`;
  }

  /* ───── 비교 (2~4곳) ───── */
  function crit() {
    const m = st.profile.majors[0];
    return [`${m ? C.MAJOR_KO[m] : '전공'} 공부`, '연구, 수업 기회', '재정지원', '학교 분위기', '위치와 생활'];
  }
  function compareHtml() {
    const ids = st.compare.ids.filter(id => E.byId(id));
    if (!ids.length) {
      return `<section class="slot"><header><h3>비교</h3><span>2~4곳 나란히</span></header>
        <div class="cmp"><button type="button" class="addCard cmpAdd" data-cmp-add>+ 학교</button></div></section>`;
    }
    const CR = crit();
    const money = n => (n ? `$${E.num(n)}` : '—');
    const cols = ids.map(id => {
      const s = E.byId(id);
      const t = s.stats || {};
      const sc = st.compare.score[id] || {};
      const sum = CR.reduce((a, _, i) => a + (sc[i] || 0), 0);
      const ch = E.chanceOf(s);
      const mk = st.profile.majors[0];
      const ms = mk ? C.majorState(s, mk) : null;
      const fact = (k, v) => `<div class="cmpFact"><span>${k}</span><b>${v}</b></div>`;
      return `<div class="cmpCol">
        <div class="cmpHead"><a href="#s/${encodeURIComponent(id)}">${esc(s.name)}</a><button type="button" class="rm" data-cmp-rm="${esc(id)}" aria-label="빼기">×</button></div>
        <div class="cmpFact"><span>가능성</span>${tierChip(ch.tier, ch.label)}</div>
        ${fact('합격률', t.admitRate != null ? `${t.admitRate}%` : '—')}
        ${fact('국제학생', t.intl && t.intl.rate != null ? `${t.intl.rate}%` : '—')}
        ${fact('ED', t.ed && t.ed.rate != null ? `${t.ed.rate}%` : '—')}
        ${fact('1년 비용', money(t.coa && (t.coa.direct || t.coa.total)))}
        ${fact('재정지원', esc(E.AID[s.intlAid] || (s.tier === 'broad' ? '자료 없음' : '—')))}
        ${fact('학부생', s.size ? `${E.num(s.size)}명` : '—')}
        ${fact('위치', s.loc ? `${esc(s.loc.state)}${s.set ? `, ${C.SET_KO[s.set]}` : ''}` : '—')}
        ${ms ? fact(C.MAJOR_KO[mk], ms.has === true ? '있음' : ms.has === false ? '없음' : '확인') : ''}
        ${CR.map((c, i) => `<div class="cmpCrit"><span>${c}</span>
          <div class="step"><button type="button" data-cs="${esc(id)}" data-ci="${i}" data-d="-1" aria-label="${c} 빼기">−</button><b>${sc[i] || 0}</b><button type="button" data-cs="${esc(id)}" data-ci="${i}" data-d="1" aria-label="${c} 더하기">＋</button></div></div>`).join('')}
        <div class="cmpSum"><span>내 점수</span><b>${sum}</b><span class="fine">/ ${CR.length * 5}</span></div>
      </div>`;
    }).join('');
    return `<section class="slot">
      <header><h3>비교</h3><span>점수는 내가 매겨요 (0~5)</span></header>
      <div class="cmp c${ids.length}">${cols}${ids.length < 4 ? '<button type="button" class="addCard cmpAdd" data-cmp-add>+ 학교</button>' : ''}</div>
    </section>`;
  }

  /* ───── 결과와 결정 ───── */
  function resultsHtml() {
    const list = E.chosen();
    if (!list.length) return '';
    const A = E.season();
    const may1 = new Date(A + 1, 4, 1);
    const n = C.dday(may1, E.today());
    const rows = list.map(s => {
      const r = st.results[s.id] || {};
      const cost = s.stats && s.stats.coa && (s.stats.coa.direct || s.stats.coa.total);
      const net = r.s === 'admit' && cost ? Math.max(0, cost - (r.aid || 0)) : null;
      return `<div class="rRow">
        <a class="nm" href="#s/${encodeURIComponent(s.id)}">${esc(s.name)} ${chip(E.pickOf(s))}</a>
        <label class="rSel"><span class="sr">결과</span><select data-res="${esc(s.id)}">${RES.map(([k, l]) => `<option value="${k}"${(r.s || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        ${r.s === 'admit' ? `<label class="rAid"><span class="fine">1년 장학금 $</span><input type="text" inputmode="numeric" data-aid="${esc(s.id)}" value="${r.aid || ''}" placeholder="0"></label>
          <span class="rNet">${net != null ? `내가 낼 돈 <b>$${E.num(net)}</b>` : cost ? '' : '<span class="fine">비용 자료 없음</span>'}</span>` : ''}
      </div>`;
    }).join('');
    const admits = list.filter(s => (st.results[s.id] || {}).s === 'admit');
    return `<section class="slot">
      <header><h3>결과와 결정</h3><span>${n >= 0 ? `등록 마감 ${A + 1}. 5/1 (D-${n})` : `${A + 1}. 5/1 지남`}</span></header>
      <div class="rList">${rows}</div>
      ${admits.length > 1 ? '<p class="fine costNote">합격한 곳끼리 장학금 통지서(award letter)를 나란히 놓고 비교하세요. 차이가 크면 학교에 재심(appeal)을 요청할 수 있어요.</p>' : ''}
    </section>`;
  }

  // 원서 비용: 원서비 + CSS Profile + SAT 점수 보내기
  function costHtml() {
    const c = C.appCost(E.all(), st.picks, st.profile);
    if (!c.rows.length) return '';
    const F = C.FEES;
    const money = n => `$${E.num(n)}`;
    const rows = c.rows.map(r => `<tr>
      <td><a href="#s/${encodeURIComponent(r.s.id)}">${esc(r.s.name)}</a></td>
      <td>${r.fee == null ? '<span class="fine">확인 필요</span>' : r.fee === 0 ? '무료' : money(r.fee)}</td>
      <td>${r.css === 'now' ? '○' : r.css === 'after' ? '<span class="fine">합격 후</span>' : '—'}</td>
      <td>${r.satSend === 'now' ? '○' : r.satSend === 'after' ? '<span class="fine">합격 후</span>' : '—'}</td>
      <td>${r.s.stats && r.s.stats.coa && (r.s.stats.coa.direct || r.s.stats.coa.total) ? money(r.s.stats.coa.direct || r.s.stats.coa.total) : '<span class="fine">—</span>'}</td>
    </tr>`).join('');
    return `<section class="slot">
      <header><h3>원서 비용</h3><span>방식 정한 ${c.rows.length}곳</span></header>
      <div class="tiles">
        <div class="tile"><div class="tk">지원할 때 합계</div><div class="tv">${money(c.total)}</div><div class="ts">${c.feeUnknown ? `원서비 모르는 학교 ${c.feeUnknown}곳 빼고` : '원서비 + CSS + SAT'}</div></div>
        <div class="tile"><div class="tk">원서비</div><div class="tv">${money(c.feeKnown)}</div></div>
        <div class="tile"><div class="tk">CSS Profile</div><div class="tv">${money(c.cssCost)}</div><div class="ts">${c.cssNow}곳: 첫 곳 $${F.cssFirst}, 추가 $${F.cssMore}${c.cssAfter ? `, 합격 후 ${c.cssAfter}곳 더` : ''}</div></div>
        <div class="tile"><div class="tk">SAT 점수 보내기</div><div class="tv">${money(c.satCost)}</div><div class="ts">${c.satNow}곳: 무료 ${F.satFree}곳 뒤 1곳 $${F.satReport}</div></div>
      </div>
      <table class="costT"><thead><tr><th>학교</th><th>원서비</th><th>CSS</th><th>SAT 보내기</th><th>1년 비용</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="fine costNote">요금은 College Board 2026-27 기준 (CSS Profile 첫 곳 $25, 추가 $16 / SAT 시험 뒤 9일 안에 고른 4곳 무료, 그 뒤 $15). 점수 자기 보고가 되는 학교는 합격 후에만 공식 점수를 보내요.</p>
    </section>`;
  }

  /* ───── 도구: 달력, 인쇄, 공유 ───── */
  function toolsHtml() {
    return `<section class="slot tools"><header><h3>내보내기</h3></header>
      <div class="btnRow">
        <button type="button" class="ghostBtn" data-tool="ics">달력에 넣기 (.ics)</button>
        <button type="button" class="ghostBtn" data-tool="print">한 장으로 인쇄</button>
        <button type="button" class="ghostBtn" data-tool="share">목록 링크 복사</button>
      </div>
      <p class="fine">링크엔 학교와 지원 방식만 들어가요. 점수와 개인 정보는 안 들어가요.</p></section>`;
  }

  const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  function shareLink() {
    const ids = E.myList().filter(s => !s.own).map(s => s.id).concat(ukMine().map(s => s.id), inMine().map(o => o.id));
    const picks = {};
    for (const s of E.chosen()) if (!s.own) picks[s.id] = E.pickOf(s);
    const code = b64e(JSON.stringify({ v: 1, ids, picks }));
    return `${location.origin}${location.pathname}#share/${code}`;
  }
  function parseShare(code) {
    try { const v = JSON.parse(b64d(code)); return v && Array.isArray(v.ids) ? v : null; } catch (e) { return null; }
  }
  function shareHtml(code) {
    const v = parseShare(code);
    if (!v) return '<div class="verdict bad"><span class="ic">✕</span>링크를 읽지 못했어요</div>';
    const name = id => { const s = E.byId(id) || E.ukById(id) || E.intlById(id); return s ? s.name : null; };
    const rows = v.ids.filter(name).map(id => `<a class="uRow" href="#s/${encodeURIComponent(id)}"><span class="nm">${esc(name(id))}</span>${v.picks && v.picks[id] ? chip(v.picks[id]) : '<span></span>'}</a>`).join('');
    return `<section class="slot shared"><header><h3>공유받은 목록</h3><span>${v.ids.length}곳</span></header>
      <div class="uList">${rows}</div>
      <div class="btnRow"><button type="button" class="save" data-share-merge="${esc(code)}">내 목록에 합치기</button><a class="ghostBtn" href="#board">닫기</a></div></section>`;
  }

  function printPage() {
    const p = st.profile;
    const A = E.season();
    const rows = E.myList().map(s => {
      const pk = E.pickOf(s);
      const pl = pk && pk !== 'X' ? C.plan(s, pk) : E.keyPlan(s);
      const d = pl ? E.due(s, pl) : null;
      const k = pl ? E.kstOf(s, pl) : null;
      const ch = s.own ? null : E.chanceOf(s);
      const docs = E.docsFor ? E.docsFor(s) : [];
      const done = docs.filter(([key]) => st.todo[s.id] && st.todo[s.id][key]).length;
      return { s, pk, d, k, ch, docs: `${done}/${docs.length}` };
    }).sort((a, b) => (a.d ? +a.d : Infinity) - (b.d ? +b.d : Infinity));
    const uk = ukMine();
    const html = `<h1>${p.name ? `${esc(p.name)}의 ` : ''}대학 지원 목록 <small>${A} 가을 지원, ${new Date().toLocaleDateString('ko-KR')} 기준</small></h1>
      <table><thead><tr><th>학교</th><th>방식</th><th>마감</th><th>한국 시간</th><th>가능성</th><th>서류</th><th>메모</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${E.isStar(r.s) ? '★ ' : ''}${esc(r.s.name)}</td><td>${r.pk && r.pk !== 'X' ? (r.pk === 'RD' ? '정시' : r.pk) : ''}</td><td>${r.d ? `${r.d.getFullYear()}. ${C.md(r.d)}` : ''}</td><td>${r.k && r.k.at ? C.kstLabel(r.k.at) : ''}</td><td>${r.ch && r.ch.tier != null ? r.ch.label : ''}</td><td>${r.docs}</td><td>${esc((st.memo[r.s.id] || '').slice(0, 60))}</td></tr>`).join('')}
      ${uk.map(s => `<tr><td>${esc(s.name)} (영국)</td><td>UCAS</td><td>${s.deadline ? `${C.shifted(s.deadline).getFullYear()}. ${C.md(C.shifted(s.deadline))}` : ''}</td><td>오후 6시 영국 시간</td><td></td><td></td><td></td></tr>`).join('')}
      </tbody></table>
      <p class="pfoot">대학 지원 플래너 ${esc(location.host + location.pathname)} / 날짜는 학교 공지로 다시 확인</p>`;
    let el = document.getElementById('print');
    if (!el) { el = document.createElement('div'); el.id = 'print'; document.body.appendChild(el); }
    el.innerHTML = html;
    window.print();
  }

  /* ───── 칸 고르기, 비교 고르기 ───── */
  function openPicker(key) {
    const sl = C.SLOTS.find(x => x.key === key);
    const draw = () => {
      const rows = [];
      for (const s of E.all()) {
        for (const t of sl.types) {
          const pl = C.plan(s, t);
          if (!pl) continue;
          const on = st.picks[s.id] === t;
          const clash = !on && C.wouldConflict(E.all(), st.picks, s.id, t);
          const other = !on && st.picks[s.id] && st.picks[s.id] !== 'X' ? st.picks[s.id] : null;
          rows.push({ s, t, pl, on, clash, other, mine: E.inList(s) });
        }
      }
      rows.sort((a, b) => (b.on - a.on) || (b.mine - a.mine) || (E.isStar(b.s) - E.isStar(a.s)) || (E.due(a.s, a.pl) - E.due(b.s, b.pl)));
      const row = r => `<button type="button" class="pick${r.on ? ' on' : ''}" data-id="${esc(r.s.id)}" data-t="${r.t}">
          <span class="box">${r.on ? '✓' : ''}</span>
          <span><span class="nm">${E.isStar(r.s) ? '<span class="cstar">★</span> ' : r.mine ? '♥ ' : ''}${esc(r.s.name)}</span>
            <span class="sub"> ${C.md(E.due(r.s, r.pl))}${r.other ? `, 지금 ${r.other === 'RD' ? '정시' : r.other}` : ''}</span></span>
          ${r.clash ? '<span class="warnTag">충돌</span>' : '<span></span>'}
          ${chip(r.t)}
        </button>`;
      const mine = rows.filter(r => r.mine || r.on);
      const rest = rows.filter(r => !r.mine && !r.on);
      const body = rows.length
        ? `${mine.map(row).join('')}${rest.length ? `<div class="pickSep">다른 학교</div>${rest.map(row).join('')}` : ''}`
        : '<p class="empty">이 방식이 있는 학교가 없어요</p>';
      E.openSheet(`${sl.title} 고르기`, `<div class="body">${body}</div>`, sh => {
        sh.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
          const id = b.dataset.id;
          if (st.picks[id] === b.dataset.t) delete st.picks[id]; else { st.picks[id] = b.dataset.t; st.saved[id] = true; }
          E.save(); draw(); E.render();
        }));
      });
    };
    draw();
  }

  function openCmpPicker() {
    const list = E.myList().filter(s => !s.own && !st.compare.ids.includes(s.id))
      .sort((a, b) => (E.isStar(b) - E.isStar(a)) || a.name.localeCompare(b.name));
    const body = list.length
      ? list.map(s => `<button type="button" class="pick" data-cid="${esc(s.id)}"><span class="box"></span><span class="nm">${E.isStar(s) ? '<span class="cstar">★</span> ' : ''}${esc(s.name)}</span><span></span><span></span></button>`).join('')
      : '<p class="empty">내 목록에 학교가 없어요. 학교 화면의 \'비교에 넣기\'로도 넣을 수 있어요</p>';
    E.openSheet('비교할 학교', `<div class="body">${body}</div>`, sh => {
      sh.querySelectorAll('[data-cid]').forEach(b => b.addEventListener('click', () => {
        if (st.compare.ids.length < 4) st.compare.ids.push(b.dataset.cid);
        E.save(); E.closeSheet(); E.render();
      }));
    });
  }

  E.views.board = {
    render(r, res) {
      if (r.share) { $('#view-board').innerHTML = shareHtml(r.share); return; }
      const bad = res.issues.filter(i => i.level === 'bad');
      const badIds = new Set(bad.flatMap(i => i.ids));
      let verdict = '';
      if (res.chosen.length && bad.length) verdict = '<div class="verdict bad"><span class="ic">✕</span>같이 못 쓰는 조합이 있어요</div>';
      else if (res.chosen.length) verdict = '<div class="verdict ok"><span class="ic">✓</span>이 조합은 가능해요</div>';
      const slots = C.SLOTS.map(sl => {
        const items = res.chosen.filter(c => sl.types.includes(c.t));
        return `<section class="slot">
          <header><h3>${sl.title}</h3>${sl.sub ? `<span>${sl.sub}</span>` : ''}</header>
          <div class="cards">${items.map(({ s, t }) => card(s, t, badIds.has(s.id))).join('')}<button type="button" class="addCard" data-slot="${sl.key}">+ 추가</button></div>
        </section>`;
      }).join('');
      const empty = !E.myList().length && !ukMine().length && !inMine().length
        ? '<div class="emptyBig"><p>아직 내 목록이 비어 있어요</p><a class="save" href="#">학교 찾기</a></div>' : '';
      $('#view-board').innerHTML = `${summaryHtml()}${empty}${verdict}${res.issues.length ? `<ul class="issues">${res.issues.map(i => `<li class="${i.level}">${esc(i.msg)}</li>`).join('')}</ul>` : ''}${slots}${undecidedHtml()}${balanceHtml()}${E.ucasHtml ? E.ucasHtml() : ''}${intlHtml()}${scenHtml()}${compareHtml()}${resultsHtml()}${costHtml()}${toolsHtml()}`;
    },
    bind() {
      const root = $('#view-board');
      root.addEventListener('click', e => {
        const t = e.target;
        const rm = t.closest('[data-rm]');
        if (rm) { e.stopPropagation(); delete st.picks[rm.dataset.rm]; E.save(); E.render(); return; }
        const slot = t.closest('[data-slot]');
        if (slot) { openPicker(slot.dataset.slot); return; }
        const qp = t.closest('[data-qpick]');
        if (qp) { st.picks[qp.dataset.qpick] = qp.dataset.t; E.save(); E.render(); return; }
        const own = t.closest('[data-own]');
        if (own) { E.openOwnPlans(E.byId(own.dataset.own)); return; }
        const us = t.closest('[data-unsave]');
        if (us) { const id = us.dataset.unsave; delete st.saved[id]; delete st.star[id]; E.save(); E.render(); E.toast('내 목록에서 뺐어요'); return; }
        const xu = t.closest('[data-xunsave]');
        if (xu) { const id = xu.dataset.xunsave; delete st.saved[id]; delete st.intlOpt[id]; E.save(); E.render(); return; }
        const as = t.closest('[data-addsave]');
        if (as) { st.saved[as.dataset.addsave] = true; E.save(); E.render(); E.toast('내 목록에 넣었어요'); return; }
        if (t.closest('[data-cmp-add]')) { openCmpPicker(); return; }
        const crm = t.closest('[data-cmp-rm]');
        if (crm) { st.compare.ids = st.compare.ids.filter(x => x !== crm.dataset.cmpRm); E.save(); E.render(); return; }
        const cs = t.closest('[data-cs]');
        if (cs) {
          const id = cs.dataset.cs;
          const i = cs.dataset.ci;
          st.compare.score[id] = st.compare.score[id] || {};
          st.compare.score[id][i] = Math.max(0, Math.min(5, (st.compare.score[id][i] || 0) + Number(cs.dataset.d)));
          E.save(); E.render(); return;
        }
        const tool = t.closest('[data-tool]');
        if (tool) {
          const k = tool.dataset.tool;
          if (k === 'ics' && E.exportIcs) E.exportIcs();
          if (k === 'print') printPage();
          if (k === 'share') {
            const url = shareLink();
            const done = () => E.toast('링크를 복사했어요');
            if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt('이 링크를 복사하세요', url));
            else prompt('이 링크를 복사하세요', url);
          }
          return;
        }
        const sm = t.closest('[data-share-merge]');
        if (sm) {
          const v = parseShare(sm.dataset.shareMerge);
          if (!v) return;
          let n = 0;
          for (const id of v.ids) if ((E.byId(id) || E.ukById(id) || E.intlById(id)) && !st.saved[id]) { st.saved[id] = true; n++; }
          for (const [id, tp] of Object.entries(v.picks || {})) if (E.byId(id) && !st.picks[id] && C.plan(E.byId(id), tp)) st.picks[id] = tp;
          E.save();
          location.hash = '#board';
          E.toast(`${n}곳을 합쳤어요`);
        }
      });
      root.addEventListener('change', e => {
        const sel = e.target.closest('[data-res]');
        if (!sel) return;
        const id = sel.dataset.res;
        st.results[id] = Object.assign(st.results[id] || {}, { s: sel.value });
        if (!sel.value) delete st.results[id];
        E.save(); E.render();
      });
      root.addEventListener('input', e => {
        const el = e.target.closest('[data-aid]');
        if (!el) return;
        const v = Number(el.value.replace(/[^\d]/g, '')) || 0;
        const id = el.dataset.aid;
        st.results[id] = Object.assign(st.results[id] || {}, { aid: v });
        E.save(false);
        // 다시 그리지 않고 '내가 낼 돈'만 바꿈 (입력 칸 유지)
        const s = E.byId(id);
        const cost = s && s.stats && s.stats.coa && (s.stats.coa.direct || s.stats.coa.total);
        const out = el.closest('.rRow').querySelector('.rNet');
        if (out && cost) out.innerHTML = `내가 낼 돈 <b>$${E.num(Math.max(0, cost - v))}</b>`;
      });
    },
  };
})();

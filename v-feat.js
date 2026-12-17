// 학교 특징: feat.js(조사 자료)를 보여 주고, 조사하지 않은 학교는 가진 통계로 한 줄만 만든다.
(() => {
  const E = window.EP;
  const { C, esc } = E;

  const list = a => `<ul class="ftl">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

  function auto(s) {
    const set = C.SET_KO[s.set];
    const size = { small: '소규모', mid: '중간 규모', large: '대규모' }[C.SIZE_OF(s.size)];
    const kind = `${s.public ? '공립' : '사립'}${s.women ? ' 여자' : ''} ${s.kind === 'lac' ? '리버럴 아츠 칼리지' : '대학'}`;
    const where = [set, size].filter(Boolean).join(', ');
    const top = (s.pc || []).map((v, i) => [v, C.PC_KO[C.PC_KEYS[i]]]).filter(x => x[1] && x[0] >= 5).sort((a, b) => b[0] - a[0]).slice(0, 3);
    const line = `${kind}${where ? ` (${where})` : ''}`;
    const majors = top.length ? `졸업생이 많은 분야: ${top.map(([v, n]) => `${n} ${Math.round(v)}%`).join(', ')}` : '';
    return `<section class="sec"><h3>특징</h3><p class="ftLine">${esc(line)}</p>${majors ? `<p class="orig">${esc(majors)}</p>` : ''}</section>`;
  }

  E.featHtml = s => {
    const f = (window.FEAT || {})[s.id];
    if (!f) return s.tier === 'broad' ? auto(s) : '';
    const rows = [];
    const add = (dt, body) => { if (body) rows.push(`<dt>${dt}</dt><dd>${body}</dd>`); };
    add('강점', f.strengths && f.strengths.length ? list(f.strengths) : '');
    add('수업', f.study ? esc(f.study) : '');
    add('프로그램', f.programs && f.programs.length
      ? `<ul class="ftl">${f.programs.map(p => `<li><b>${esc(p.name)}</b> ${esc(p.desc)}</li>`).join('')}</ul>` : '');
    add('생활', f.campus ? esc(f.campus) : '');
    add('아쉬운 점', f.cons && f.cons.length ? list(f.cons) : '');
    add('국제학생', f.intl ? esc(f.intl) : '');
    const src = (f.sources || []).map((u, i) => `<a class="lnk fine" href="${esc(u)}" target="_blank" rel="noopener">출처 ${i + 1}</a>`).join('');
    return `<section class="sec feat"><h3>특징 ${src}${f.sourced === 'partial' ? '<span class="fine">일부는 검색 요약</span>' : ''}</h3>${f.line ? `<p class="ftLine">${esc(f.line)}</p>` : ''}<dl class="dl">${rows.join('')}</dl></section>`;
  };
})();

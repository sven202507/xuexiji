/* 页面逻辑：筛选、分页、自动缩字、编辑保存、时事卡、打印 */
(function () {
  const KEY_EDITS = 'xuexiji.edits', KEY_NEWS = 'xuexiji.news', KEY_PREFS = 'xuexiji.prefs';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不了就算了 */ } };

  let edits = load(KEY_EDITS, {});
  let news = load(KEY_NEWS, []);
  const params = new URLSearchParams(location.search);
  const prefs = load(KEY_PREFS, {});
  const $ = s => document.querySelector(s);

  const SUBJ_KEYS = ['P', 'Z', 'S', 'H'];
  let sections = buildSections(news);
  let onSections = params.has('all') ? sections.map(s => s.key) : (prefs.sections || sections.map(s => s.key));
  let onSubjects = params.has('all') ? SUBJ_KEYS.slice() : (prefs.subjects || SUBJ_KEYS.slice());

  /* ---------- 侧栏 ---------- */
  function drawPanel() {
    $('#sectionList').innerHTML = sections.map(s => {
      const n = s.kind === 'cards' ? s.cards.length + ' 张' : s.pages.length + ' 页';
      return `<label><input type="checkbox" value="${s.key}" ${onSections.includes(s.key) ? 'checked' : ''}> ${s.name} <em>${n}</em></label>`;
    }).join('');
    $('#subjectList').innerHTML = SUBJ_KEYS.map(k =>
      `<label class="chip" style="--c:${SUBJECTS[k].color}"><input type="checkbox" value="${k}" ${onSubjects.includes(k) ? 'checked' : ''}> ${SUBJECTS[k].name}</label>`).join('');
    $('#newsList').innerHTML = news.map(n => `<li>${n.pic || '📰'} ${n.title.replace(/</g, '&lt;')} <button data-del="${n.id}">删除</button></li>`).join('');
  }

  /* ---------- 分页 ---------- */
  function render() {
    save(KEY_PREFS, { sections: onSections, subjects: onSubjects });
    const out = [];
    let cardCount = 0;
    sections.forEach(s => {
      if (!onSections.includes(s.key)) return;
      if (s.kind === 'pages') { s.pages.forEach(p => out.push(`<div class="page">${p}</div>`)); return; }
      const list = s.cards.filter(c => !s.bySubject || onSubjects.includes(c.subj));
      cardCount += list.length;
      for (let i = 0; i < list.length; i += 4) {
        const four = list.slice(i, i + 4).map(c => c.html).join('');
        out.push(`<div class="page cards"><div class="sheet">${four}</div><div class="pagelabel">${s.name}</div></div>`);
      }
    });
    $('#pages').innerHTML = out.join('') || '<p class="empty">还没有勾选要打印的内容。</p>';
    applyEdits();
    $('#count').textContent = `共 ${out.length} 页 A4（其中卡片 ${cardCount} 张，每页 4 张）`;
    setEditable($('#editMode').checked);
    fitAll();
  }

  /* ---------- 自动缩字：内容放不下就把字调小一点 ---------- */
  function fit(card) {
    const body = card.querySelector('.body');
    let fs = 100;
    card.style.setProperty('--fit', '1');
    while (body.scrollHeight > body.clientHeight + 1 && fs > 60) {
      fs -= 4;
      card.style.setProperty('--fit', fs / 100);
    }
    card.classList.toggle('overflow', body.scrollHeight > body.clientHeight + 1);
  }
  function fitAll() {
    const go = () => { document.querySelectorAll('.card').forEach(fit); document.body.dataset.ready = '1'; };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(go));
  }

  /* ---------- 编辑 ---------- */
  function applyEdits() {
    document.querySelectorAll('.card').forEach(card => {
      const e = edits[card.dataset.id]; if (!e) return;
      card.querySelectorAll('[data-edit]').forEach(el => { if (e[el.dataset.edit] != null) el.innerHTML = e[el.dataset.edit]; });
      card.classList.add('edited');
    });
  }
  function setEditable(on) {
    document.body.classList.toggle('editing', on);
    document.querySelectorAll('.card [data-edit]').forEach(el => { el.contentEditable = on ? 'true' : 'false'; });
  }
  let timer;
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-edit]'); if (!el) return;
    const card = el.closest('.card');
    clearTimeout(timer);
    timer = setTimeout(() => {
      const rec = edits[card.dataset.id] || {};
      rec[el.dataset.edit] = el.innerHTML;
      edits[card.dataset.id] = rec;
      save(KEY_EDITS, edits);
      card.classList.add('edited');
      fit(card);
    }, 400);
  });

  /* ---------- 事件 ---------- */
  document.addEventListener('change', e => {
    if (e.target.closest('#sectionList')) onSections = [...document.querySelectorAll('#sectionList input:checked')].map(i => i.value), render();
    if (e.target.closest('#subjectList')) onSubjects = [...document.querySelectorAll('#subjectList input:checked')].map(i => i.value), render();
    if (e.target.id === 'editMode') setEditable(e.target.checked);
  });
  document.addEventListener('click', e => {
    const all = e.target.dataset.all;
    if (all != null) { onSections = all === '1' ? sections.map(s => s.key) : []; drawPanel(); render(); }
    const del = e.target.dataset.del;
    if (del) { news = news.filter(n => n.id !== del); save(KEY_NEWS, news); rebuild(); }
  });
  $('#zoom').addEventListener('input', e => document.documentElement.style.setProperty('--zoom', e.target.value));
  $('#printBtn').addEventListener('click', () => window.print());

  $('#newsForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const n = news.reduce((m, x) => Math.max(m, parseInt(x.id.slice(3), 10) || 0), 0) + 1;
    news.push({ id: 'R-S' + String(n).padStart(2, '0'), title: f.get('title').trim(), pic: f.get('pic').trim(), text: [f.get('t1'), f.get('t2'), f.get('t3')].map(s => s.trim()), ask: f.get('ask').trim() });
    save(KEY_NEWS, news);
    e.target.reset();
    if (!onSections.includes('news')) onSections.push('news');
    rebuild();
  });

  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ edits, news }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '学习闯关板-改动.json'; a.click();
  });
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      edits = data.edits || {}; news = data.news || [];
      save(KEY_EDITS, edits); save(KEY_NEWS, news); rebuild();
    } catch (err) { alert('这个文件读不出来，请选择之前导出的 .json 文件。'); }
    e.target.value = '';
  });
  $('#resetBtn').addEventListener('click', () => {
    if (!confirm('清除所有卡片改动？（时事卡不受影响）')) return;
    edits = {}; save(KEY_EDITS, edits); render();
  });

  function rebuild() { sections = buildSections(news); drawPanel(); render(); }

  document.documentElement.style.setProperty('--zoom', $('#zoom').value);
  if (params.has('print')) document.body.classList.add('print-only');
  drawPanel();
  render();
})();

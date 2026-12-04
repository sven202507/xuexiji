/* 把 data/ 里的数据组装成卡片与 A4 配件页的 HTML */
(function () {
  const S = window.SUBJECTS;

  /* {拼音} → 课本体拼音；其余原样保留（数据里允许 <br> 和 &gt;） */
  function md(s) {
    return String(s).replace(/\{([^}]+)\}/g, (_, p) => `<span class="py">${SVG.pyText(p)}</span>`);
  }
  function item(x) {
    if (typeof x === 'string') return `<div class="q">${md(x)}</div>`;
    let h = '';
    if (x.t) h += `<div class="q">${md(x.t)}</div>`;
    if (x.svg) h += SVG.make(x.svg);
    return h;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function card({ id, subj, badge, kind, title, sub, body, foot, cls }) {
    const c = S[subj];
    return {
      id, subj, html:
        `<article class="card ${cls || ''}" data-id="${id}" style="--c:${c.color};--l:${c.light}">
          <header><span class="badge">${badge}</span><span class="kind">${kind}</span><span class="code">${id}</span></header>
          <h2 class="title" data-edit="title">${title}${sub ? ` <small>${sub}</small>` : ''}</h2>
          <div class="body" data-edit="body">${body}</div>
          ${foot ? `<footer>${foot}</footer>` : ''}
        </article>`
    };
  }

  const weakList = p => Object.entries(p.weak).map(([k, v]) => `<b>${k}</b> ${v}`).join('　');

  /* ---------- 学习卡 ---------- */
  function learnCard(p) {
    const L = p.learn;
    const body =
      `<div class="show">${md(L.show)}</div>
       <div class="sec"><span class="lab">念一念</span><ul class="rhyme">${L.rhyme.map(r => `<li>${md(r)}</li>`).join('')}</ul></div>
       <div class="sec"><span class="lab">动一动</span><p>${md(L.do)}</p></div>
       <div class="sec"><span class="lab">说一说</span><ol class="say">${L.say.map(r => `<li>${md(r)}</li>`).join('')}</ol></div>`;
    return card({ id: p.code + '-X', subj: p.code[0], badge: '学', kind: S[p.code[0]].name + ' · 新知卡', title: p.name, body, foot: `<b>家长：</b>${md(L.tip)}`, cls: 'learn' });
  }

  function testCard(p) {
    const body = `<ol class="items test">${p.test.map(q => `<li>${item(q)}<span class="tag">${q.tag}</span></li>`).join('')}</ol>`;
    return card({
      id: p.code + '-C', subj: p.code[0], badge: '测', kind: S[p.code[0]].name + ' · 测评卡', title: p.name, body, cls: 'test',
      foot: `<b>家长判定：</b>同一编码错 2 题以上，或整卡错 3 题以上 → 该怪兽贴进红区<br>${weakList(p)}`
    });
  }

  const LEVELS = ['入门', '巩固', '挑战'];
  function practiceCards(p) {
    return p.practice.map((items, i) => card({
      id: `${p.code}-L${i + 1}`, subj: p.code[0], badge: '练', kind: S[p.code[0]].name + ' · 练习卡', title: p.name, sub: LEVELS[i],
      body: `<ol class="items">${items.map(q => `<li>${item(q)}</li>`).join('')}</ol>`,
      foot: `<b>打的怪兽：</b>${weakList(p)}<br>连续 2 次全对，怪兽升一级`, cls: 'practice lv' + (i + 1)
    }));
  }

  /* ---------- 奖励卡 ---------- */
  const pad = n => String(n).padStart(2, '0');
  function poemCard(x, i) {
    return card({
      id: 'R-G' + pad(i + 1), subj: 'R', badge: '奖', kind: '古诗', title: x.title, sub: x.author, cls: 'reward poem',
      body: `<div class="pic">${x.pic}</div><div class="poem">${x.lines.map(l => `<p>${l}</p>`).join('')}</div>
             <div class="mean"><span class="lab">意思</span>${x.meaning}</div><div class="ask"><span class="lab">找一找</span>${x.ask}</div>`
    });
  }
  function storyCard(x, i, prefix, kind) {
    return card({
      id: prefix + pad(i + 1), subj: 'R', badge: '奖', kind, title: x.title, cls: 'reward story',
      body: `<div class="pic">${x.pic}</div><div class="text">${x.text.map(l => `<p>${l}</p>`).join('')}</div>
             <div class="ask"><span class="lab">你猜猜</span>${x.ask}</div>`
    });
  }
  function newsTemplate(i) {
    return card({
      id: 'R-S模板' + (i + 1), subj: 'R', badge: '奖', kind: '趣味时事', title: '____年 ____月 新鲜事', cls: 'reward news-tpl',
      body: `<div class="field"><span class="lab">发生了什么</span><div class="lines3"></div></div>
             <div class="field"><span class="lab">在哪里</span><div class="lines1"></div></div>
             <div class="field"><span class="lab">画一画</span><div class="drawbox"></div></div>
             <div class="field"><span class="lab">问一问</span><div class="lines1"></div></div>`,
      foot: `选题：${window.NEWS_TOPICS.join(' · ')}。不选灾难、战争等让孩子害怕的新闻。`
    });
  }
  function customNews(x, i) {
    return card({
      id: x.id, subj: 'R', badge: '奖', kind: '趣味时事', title: esc(x.title), cls: 'reward story',
      body: `<div class="pic">${esc(x.pic || '📰')}</div><div class="text">${x.text.filter(Boolean).map(l => `<p>${esc(l)}</p>`).join('')}</div>
             ${x.ask ? `<div class="ask"><span class="lab">你猜猜</span>${esc(x.ask)}</div>` : ''}`
    });
  }

  /* ---------- 错题卡（空白） ---------- */
  function wrongCard(i) {
    return card({
      id: 'E-' + pad(i + 1), subj: 'H', badge: '错', kind: '错题卡', title: '编码 ________　日期 ________', cls: 'wrong',
      body: `<div class="field"><span class="lab">原题</span><div class="drawbox big"></div></div>
             <div class="field"><span class="lab">再做一次</span><div class="drawbox"></div></div>
             <div class="steps"><span>☀️ 明天 ☐</span><span>☀️×3 三天后 ☐</span><span>☀️×7 七天后 ☐</span><span>🎓 毕业 ☐</span></div>`,
      foot: '做对一次往后移一格，做错退回「明天格」。'
    });
  }

  /* ---------- A4 配件页 ---------- */
  function monsterPages() {
    const tags = [];
    POINTS.forEach(p => Object.entries(p.weak).forEach(([k, v]) => tags.push({ k, v, s: p.code[0] })));
    const per = 24, pages = [];
    for (let i = 0; i < tags.length; i += per) {
      pages.push(`<div class="a4 monsters"><h1>怪兽标签 <small>剪下后贴在软磁片上，诊断出弱项就贴进看板红区</small></h1><div class="mgrid">${tags.slice(i, i + per).map(t =>
        `<div class="mtag" style="--c:${S[t.s].color};--l:${S[t.s].light}"><span class="mface">👾</span><span class="mcode">${t.k}</span><span class="mname">${md(t.v)}</span></div>`).join('')}</div></div>`);
    }
    return pages;
  }
  function mapPage() {
    const groups = { P: [], Z: [], S: [], H: [] };
    POINTS.forEach(p => groups[p.code[0]].push([p.code, p.name, true]));
    LATER_POINTS.forEach(([c, n]) => groups[c[0]].push([c, n, false]));
    Object.values(groups).forEach(g => g.sort((a, b) => a[0].localeCompare(b[0])));
    const rows = Object.entries(groups).map(([s, list]) =>
      `<section class="maprow" style="--c:${S[s].color};--l:${S[s].light}"><h2>${S[s].name}</h2><div class="cells">${list.map(([c, n, st]) =>
        `<div class="cell"><span class="dot"></span><b>${c}${st ? ' ★' : ''}</b><span>${md(n.replace(/(声母|韵母) ([a-zü ]+)/, (m, a, b) => a + ' {' + b + '}'))}</span></div>`).join('')}</div></section>`).join('');
    return [`<div class="a4 map"><h1>知识地图 <small>每格放一个圆磁贴：灰 = 没学　黄 = 练习中　红 = 小怪兽　绿 = 掌握</small></h1>${rows}</div>`];
  }
  function zonesPage() {
    const z = (cls, emoji, name, note) => `<div class="zone ${cls}"><div class="zemoji">${emoji}</div><div class="zname">${name}</div><div class="znote">${note}</div></div>`;
    return [`<div class="a4 zones"><h1>打怪兽三区标题 <small>剪下贴在看板下半部</small></h1>
      ${z('red', '👾', '小怪兽在这里', '最多放 3 个')}
      ${z('yellow', '⚔️', '正在打', '连续 2 次全对搬到这里')}
      ${z('green', '🏆', '打败啦', '7 天复测通过搬到这里')}
      <div class="bench">候场条：红区满了，新怪兽先排在这里 →</div></div>`];
  }
  function pathPage() {
    const n = 30, cols = 6, w = 180, h = 240; let b = '', pts = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = r % 2 ? cols - 1 - (i % cols) : i % cols;
      pts.push([18 + c * 28.8, 22 + r * 40]);
    }
    b += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#e6c55a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    pts.forEach((p, i) => {
      const medal = (i + 1) % 10 === 0;
      b += `<circle cx="${p[0]}" cy="${p[1]}" r="11" fill="${medal ? '#fde9a9' : '#fff'}" stroke="${medal ? '#d9a400' : '#999'}" stroke-width="${medal ? 1.6 : 0.8}"/>`;
      b += medal ? `<text x="${p[0]}" y="${p[1] + 4}" font-size="11" text-anchor="middle">🏅</text>` : `<text x="${p[0]}" y="${p[1] + 3}" font-size="8" text-anchor="middle" fill="#888">${i + 1}</text>`;
    });
    b += `<text x="${pts[0][0]}" y="${pts[0][1] - 14}" font-size="8" text-anchor="middle" fill="#2e9b5b">起点</text>`;
    return [`<div class="a4 path"><h1>闯关小路 <small>每走完一个工位贴 1 枚贴纸，到 🏅 换一枚小勋章</small></h1><svg viewBox="0 0 ${w} ${h}" class="pathsvg">${b}</svg></div>`];
  }
  const STATIONS = [
    ['①', '📖', '新知学习', '#2f6fd6'], ['②', '🔍', '测评诊断', '#e07a1f'], ['③', '👾', '薄弱点看板', '#d64545'],
    ['④', '⚔️', '针对练习', '#2e9b5b'], ['⑤', '🔄', '错题复盘', '#8a4fc9'], ['⑥', '⭐', '激励打卡', '#d9a400']
  ];
  function coverPages() {
    const pages = [];
    for (let i = 0; i < 6; i += 2) {
      pages.push(`<div class="a4 covers">${STATIONS.slice(i, i + 2).map(([n, e, name, c]) =>
        `<div class="cover" style="--c:${c}"><div class="cnum">${n}</div><div class="cemoji">${e}</div><div class="cname">${name}</div></div>`).join('')}</div>`);
    }
    return pages;
  }
  function labelPage() {
    const tab = (txt, c) => `<div class="btab" style="--c:${c}">${txt}</div>`;
    const tabs = POINTS.map(p => tab(`${p.code} ${md(p.name)}`, S[p.code[0]].color)).join('');
    const slots = STATIONS.map(([n, e, name, c]) => tab(`${n} ${e} ${name}`, c)).join('');
    const wrong = [['☀️', '明天'], ['☀️☀️☀️', '三天后'], ['☀️☀️☀️☀️☀️☀️☀️', '七天后'], ['🎓', '毕业']].map(([e, t]) => tab(`${e} ${t}`, '#8a4fc9')).join('');
    const rewards = [['📜', '古诗'], ['🏯', '历史'], ['🔬', '科普'], ['📰', '时事']].map(([e, t]) => tab(`${e} ${t}`, '#d9a400')).join('');
    return [`<div class="a4 labels"><h1>收纳标签 <small>贴在卡片盒隔板和底座收纳格上</small></h1>
      <h2>④ 练习卡盒隔板（按知识点编码）</h2><div class="tabs">${tabs}</div>
      <h2>底座收纳格</h2><div class="tabs">${slots}</div>
      <h2>⑤ 错题三格盒</h2><div class="tabs">${wrong}</div>
      <h2>⑥ 奖励卡插袋</h2><div class="tabs">${rewards}</div></div>`];
  }

  /* ---------- 分区（打印顺序） ---------- */
  window.buildSections = function (custom) {
    const P = window.POINTS;
    return [
      { key: 'learn', name: '新知卡', kind: 'cards', bySubject: true, cards: P.map(learnCard) },
      { key: 'test', name: '测评卡', kind: 'cards', bySubject: true, cards: P.map(testCard) },
      { key: 'practice', name: '练习卡', kind: 'cards', bySubject: true, cards: P.flatMap(practiceCards) },
      { key: 'poem', name: '古诗卡', kind: 'cards', cards: POEMS.map(poemCard) },
      { key: 'story', name: '历史小故事卡', kind: 'cards', cards: STORIES.map((x, i) => storyCard(x, i, 'R-L', '历史小故事')) },
      { key: 'science', name: '少儿科普卡', kind: 'cards', cards: SCIENCE.map((x, i) => storyCard(x, i, 'R-K', '少儿科普')) },
      { key: 'news', name: '时事卡（模板 + 自定义）', kind: 'cards', cards: [0, 1, 2, 3].map(newsTemplate).concat((custom || []).map(customNews)) },
      { key: 'wrong', name: '错题卡（空白）', kind: 'cards', cards: [0, 1, 2, 3, 4, 5, 6, 7].map(wrongCard) },
      { key: 'monster', name: '怪兽标签', kind: 'pages', pages: monsterPages() },
      { key: 'map', name: '知识地图', kind: 'pages', pages: mapPage() },
      { key: 'zones', name: '打怪兽三区标题', kind: 'pages', pages: zonesPage() },
      { key: 'path', name: '闯关小路', kind: 'pages', pages: pathPage() },
      { key: 'covers', name: '盖板图标（6 个）', kind: 'pages', pages: coverPages() },
      { key: 'labels', name: '收纳标签', kind: 'pages', pages: labelPage() }
    ];
  };
})();

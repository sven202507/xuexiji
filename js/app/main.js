/* 学习机主程序：开始 → 地图 → 小岛 → 关卡（学一学 → 玩游戏 → 得卡片）；卡册、复习、宝箱、家长区 */
(function () {
  const { LEVELS, WORLDS, STAGES, TAGS, shuffle } = window.LEARN;
  const { say, sfx } = window.Voice;
  const app = document.getElementById('app');
  const byCode = Object.fromEntries(LEVELS.map(l => [l.code, l]));
  const S = () => Store.get();
  const PY_WORLD = w => w === 'P';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  let sessionStart = Date.now();

  function applySettings() { const st = S().settings; Voice.setRate(st.rate); Voice.setEnabled(st.sound); }
  applySettings();

  function view(html, cls) { app.className = cls || ''; app.innerHTML = html; app.scrollTop = 0; return app; }
  const on = (sel, fn) => app.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { sfx.tap(); fn(el, e); }));

  /* 休息提醒：在换页面时检查 */
  function needRest() { return (Date.now() - sessionStart) / 60000 >= S().settings.restMin; }
  function rest(next) {
    view(`<div class="center rest"><div class="mascot">😴</div><h1>休息一下吧</h1><p>今天已经学了 ${S().settings.restMin} 分钟啦！<br>看看窗外远处的绿树，动一动身体。</p>
      <button class="btn small parent-unlock">家长：再玩一会儿</button></div>`, 'screen-rest');
    say('今天学得真棒！休息一下吧，看看远处，动一动身体。');
    on('.parent-unlock', () => gate(() => { sessionStart = Date.now(); next(); }));
  }
  function go(fn) { return (...a) => needRest() ? rest(() => fn(...a)) : fn(...a); }

  /* ---------- 开始 ---------- */
  function start() {
    view(`<div class="center start"><div class="mascot bounce">🐰</div><h1>闯关学习机</h1><p class="sub">拼音 · 识字 · 数字 · 画画</p>
      <button class="btn big green go">▶ 开始</button><p class="note" id="voiceNote"></p></div>`, 'screen-start');
    setTimeout(() => { const n = document.getElementById('voiceNote'); if (n && !Voice.hasVoice() && window.speechSynthesis) n.textContent = '如果听不到声音：请打开平板的音量，或在系统设置里添加「中文语音」。'; if (n && !window.speechSynthesis) n.textContent = '这个浏览器不能朗读，请家长读屏幕上的提示。'; }, 1200);
    on('.go', () => { Voice.unlock(); sessionStart = Date.now(); say('你好！我们一起去闯关吧！'); home(); });
  }

  /* ---------- 地图 ---------- */
  function home() {
    const s = S(), due = Store.dueReviews().length;
    const tiles = Object.entries(WORLDS).map(([k, w]) => {
      const ls = LEVELS.filter(l => l.world === k), done = ls.filter(l => s.levels[l.code] && s.levels[l.code].done).length;
      const monsters = Object.values(s.weak).filter(x => byCode[x.level] && byCode[x.level].world === k).length;
      return `<button class="world" data-w="${k}" style="--c:${w.color};background:${w.bg}">
        <span class="wicon">${w.icon}</span><span class="wname">${w.name}</span>
        <span class="wprog">${done} / ${ls.length} 关</span>${monsters ? `<span class="badge">👾 ${monsters}</span>` : ''}</button>`;
    }).join('');
    view(`<header class="bar"><span class="pill">⭐ ${s.stickers}</span><span class="pill">🔑 ${s.keys}</span><span class="spacer"></span><button class="round parent" aria-label="家长">👨‍👧</button></header>
      <h1 class="title">去哪里闯关？</h1><div class="worlds">${tiles}</div>
      <nav class="dock">
        <button class="dockbtn album"><span>📚</span>卡册</button>
        <button class="dockbtn review"><span>🔁</span>复习${due ? `<b class="badge">${due}</b>` : ''}</button>
        <button class="dockbtn chest"><span>🎁</span>宝箱${s.keys ? `<b class="badge">${s.keys}</b>` : ''}</button>
      </nav>`, 'screen-home');
    on('.world', el => go(world)(el.dataset.w));
    on('.album', go(album)); on('.review', go(review)); on('.chest', go(chest));
    on('.parent', () => gate(parent));
  }

  /* ---------- 小岛：关卡路线 ---------- */
  function world(k) {
    const w = WORLDS[k], s = S(), ls = LEVELS.filter(l => l.world === k);
    const done = c => (s.levels[c] || {}).done;
    // 热身、大班冲刺：全部打开；一年级预备：大班冲刺过一半后按顺序打开
    const nowLs = ls.filter(l => l.stage === 'now'), nowDone = nowLs.filter(l => done(l.code)).length;
    const nextOpen = s.settings.unlockAll || nowDone >= Math.ceil(nowLs.length / 2);
    const sections = STAGES.map(stg => {
      const group = ls.filter(l => l.stage === stg.key); if (!group.length) return '';
      const nodes = group.map((l, i) => {
        const st = s.levels[l.code];
        const unlocked = stg.key !== 'next' || s.settings.unlockAll || (nextOpen && (i === 0 || done(group[i - 1].code)));
        const monster = Object.entries(s.weak).some(([t, x]) => x.level === l.code);
        return `<button class="node ${unlocked ? '' : 'locked'} ${st && st.done ? 'done' : ''}" data-c="${l.code}" ${unlocked ? '' : 'disabled'} style="--i:${i}">
          <span class="nicon">${unlocked ? l.icon : '🔒'}</span><span class="nname">${esc(l.name)}</span>
          <span class="nstars">${st ? stars(st.stars) : '☆☆☆'}</span>${monster ? '<span class="nmon">👾</span>' : ''}</button>`;
      }).join('');
      const gdone = group.filter(l => done(l.code)).length;
      const lockNote = stg.key === 'next' && !nextOpen ? `<span class="locknote">🔒 大班冲刺闯过 ${Math.ceil(nowLs.length / 2)} 关就能打开（现在 ${nowDone} 关）</span>` : '';
      return `<section class="stage stage-${stg.key}"><h3><b>${stg.name}</b><small>${stg.note}　${gdone} / ${group.length}</small>${lockNote}</h3><div class="path">${nodes}</div></section>`;
    }).join('');
    view(`<header class="bar"><button class="round back">⬅</button><h2>${w.icon} ${w.name}</h2><span class="spacer"></span></header>${sections}`, 'screen-world');
    app.style.background = w.bg; app.style.setProperty('--c', w.color);
    say(w.name);
    on('.back', home);
    on('.node:not(.locked)', el => go(level)(el.dataset.c));
  }

  /* ---------- 关卡：学一学 ---------- */
  function itemHTML(l, it) {
    const big = PY_WORLD(l.world) ? `<span class="py">${Games.pyText(it[0])}</span>` : esc(it[0]);
    const long = String(it[0]).length > (PY_WORLD(l.world) ? 6 : 3);
    return `<button class="learnitem ${long ? 'long' : ''}" data-s="${esc(it[1])}" data-h="${esc(it[2] || '')}"><span class="lbig">${big}</span><span class="lhint">${esc(it[2] || '')}</span></button>`;
  }
  function level(code) {
    const l = byCode[code], w = WORLDS[l.world], s = S();
    const weakTags = Object.entries(s.weak).filter(([t, x]) => x.level === code).map(([t]) => t);
    view(`<header class="bar"><button class="round back">⬅</button><h2>${l.icon} ${esc(l.name)}</h2><span class="spacer"></span></header>
      <div class="learn"><p class="tip">👆 点一点，听一听</p><div class="litems n${l.learn.length}">${l.learn.map(it => itemHTML(l, it)).join('')}</div></div>
      <div class="actions"><button class="btn listen">🔊 全部听一遍</button><button class="btn big green play">▶ 玩游戏</button>
      ${weakTags.length ? `<button class="btn big red fight">👾 打怪兽</button>` : ''}</div>`, 'screen-level');
    app.style.background = w.bg; app.style.setProperty('--c', w.color);
    say(`${l.name}。先点一点，听一听。`);
    const speakItem = el => (PY_WORLD(l.world) && /[\u4e00-\u9fa5]/.test(el.dataset.h) ? `${el.dataset.h}，${el.dataset.s}` : el.dataset.s);
    on('.learnitem', el => { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); say(speakItem(el)); });
    on('.listen', async () => { for (const el of app.querySelectorAll('.learnitem')) { el.classList.add('hop'); await say(speakItem(el)); el.classList.remove('hop'); } });
    on('.back', () => world(l.world));
    on('.play', () => play(code, 'play'));
    on('.fight', () => play(code, 'fight', weakTags));
  }

  /* ---------- 玩游戏 ---------- */
  /* 每题都用题库现生成，尽量不重复 */
  function makeQuestions(l, n, tags) {
    let gens = shuffle(l.bank);
    if (tags) { const f = gens.filter(g => tags.includes(g().tag)); if (f.length) gens = f; }
    const out = [], seen = new Set();
    for (let i = 0; out.length < n && i < n * 8; i++) {
      const q = gens[i % gens.length]();
      const key = [q.ask, q.show, q.answer, q.trace].join('|');
      if (seen.has(key) && i < n * 6) continue;
      seen.add(key); out.push(q);
    }
    return out;
  }
  async function play(code, mode, tags) {
    const l = byCode[code], w = WORLDS[l.world];
    const game = l.game || w.game;
    view('', 'screen-game'); app.style.background = w.bg; app.style.setProperty('--c', w.color);
    let res, starsOverride;
    if (game === 'fishing') res = await Games.fishing(app, l.rounds());
    else if (game === 'rocket') {
      res = await Games.rocket(app, () => { const q = l.make(); q.input = 'pad'; q.show = q.ask; return q; }, l.seconds || 60);
      if (res) { const ok = res.filter(x => x.ok).length; starsOverride = ok >= 15 ? 3 : ok >= 10 ? 2 : 1; }
    } else {
      const qs = makeQuestions(l, mode === 'fight' ? 6 : (l.count || (game === 'trace' ? 5 : 8)), tags);
      res = game === 'trace' ? await Games.trace(app, qs) : await Games.pick(app, qs, { skin: game, speed: l.speed });
    }
    if (!res) return level(code);
    if (!res.length) return level(code);
    const r = Store.finishRound(code, mode, res, starsOverride);
    result(code, mode, r, res);
  }

  /* ---------- 结果：星星、卡片、小怪兽 ---------- */
  function result(code, mode, r, res) {
    const l = byCode[code], w = WORLDS[l.world], s = S();
    const found = [...new Set(res.filter(x => !x.ok).map(x => x.tag))].filter(t => s.weak[t] && s.weak[t].level === code);
    const beaten = mode === 'fight' ? (tagsOf(res).filter(t => !s.weak[t])) : [];
    view(`<div class="center result">
      <div class="bigstars">${[1, 2, 3].map(i => `<span class="${i <= r.stars ? 'on' : ''}" style="--i:${i}">★</span>`).join('')}</div>
      <h1>${r.stars === 3 ? '太厉害了！' : r.stars === 2 ? '真不错！' : '完成啦！'}</h1>
      <p class="sub">答对 ${r.total - r.errors} / ${r.total} 题　⭐ +1</p>
      ${r.firstClear ? `<div class="newcard"><div class="flip"><div class="cardface" style="--c:${w.color}"><span class="cicon">${l.icon}</span><span class="cname">${esc(l.name)}</span><span class="ccode">${l.code}</span></div></div><p>得到一张新卡片，还有一把钥匙 🔑</p></div>` : ''}
      ${found.length ? `<div class="mon-note">👾 发现小怪兽：${found.map(t => esc(TAGS[t] || t)).join('、')}<br><small>去关卡里点「打怪兽」打败它！</small></div>` : ''}
      ${beaten.length ? `<div class="mon-note good">🏆 打败了小怪兽：${beaten.map(t => esc(TAGS[t] || t)).join('、')}</div>` : ''}
      <div class="actions"><button class="btn again">↺ 再玩一次</button><button class="btn green next">${nextOf(code) ? '下一关 ▶' : '回地图'}</button></div></div>`, 'screen-result');
    app.style.background = w.bg; app.style.setProperty('--c', w.color);
    sfx.win();
    (async () => {
      await say(r.stars === 3 ? '太厉害了！三颗星！' : r.stars === 2 ? '真不错，两颗星！' : '完成啦！');
      if (r.firstClear) { sfx.card(); await say('你得到了一张新卡片，还有一把宝箱钥匙！'); }
      if (found.length) await say('发现了小怪兽，下次我们打败它！');
      if (beaten.length) await say('小怪兽被你打败啦！');
    })();
    on('.again', () => play(code, mode, mode === 'fight' ? tagsOf(res) : null));
    on('.next', go(() => { const n = nextOf(code); n ? level(n) : home(); }));
  }
  const tagsOf = res => [...new Set(res.map(x => x.tag))];
  function nextOf(code) {
    const l = byCode[code], ls = LEVELS.filter(x => x.world === l.world), i = ls.indexOf(l);
    return ls[i + 1] ? ls[i + 1].code : null;
  }

  /* ---------- 卡册 + 翻翻乐 ---------- */
  function album() {
    const s = S();
    const cards = LEVELS.map(l => {
      const got = s.cards.includes(l.code), w = WORLDS[l.world];
      return `<button class="acard ${got ? '' : 'empty'}" data-c="${l.code}" style="--c:${w.color}" ${got ? '' : 'disabled'}>
        <span class="cicon">${got ? l.icon : '❔'}</span><span class="cname">${got ? esc(l.name) : '还没得到'}</span><span class="ccode">${l.code}</span></button>`;
    }).join('');
    view(`<header class="bar"><button class="round back">⬅</button><h2>📚 我的卡册 ${s.cards.length} / ${LEVELS.length}</h2><span class="spacer"></span>
      <button class="btn green memo">🃏 翻翻乐</button></header><div class="albumgrid">${cards}</div>`, 'screen-album');
    say(`你已经收集了 ${s.cards.length} 张卡片`);
    on('.back', home);
    on('.acard:not(.empty)', el => cardView(el.dataset.c));
    on('.memo', async () => {
      const items = s.cards.flatMap(c => byCode[c].learn.map(it => ({ face: PY_WORLD(byCode[c].world) ? `<span class="py">${Games.pyText(it[0])}</span>` : esc(it[0]), speak: it[1] })));
      if (items.length < 3) { say('先去闯关收集卡片，再来玩翻翻乐吧'); return; }
      view('', 'screen-game');
      await Games.memory(app, items);
      Store.get().stickers++; Store.save();
      album();
    });
  }
  function cardView(code) {
    const l = byCode[code], w = WORLDS[l.world];
    view(`<header class="bar"><button class="round back">⬅</button><h2>${l.icon} ${esc(l.name)}</h2><span class="spacer"></span></header>
      <div class="learn"><div class="bigcard" style="--c:${w.color}"><div class="litems n${l.learn.length}">${l.learn.map(it => itemHTML(l, it)).join('')}</div></div></div>`, 'screen-level');
    app.style.background = w.bg; app.style.setProperty('--c', w.color);
    on('.learnitem', el => say(el.dataset.s));
    on('.back', album);
  }

  /* ---------- 复习 ---------- */
  async function review() {
    const due = Store.dueReviews();
    if (!due.length) {
      const total = S().review.length;
      view(`<header class="bar"><button class="round back">⬅</button><h2>🔁 复习</h2><span class="spacer"></span></header>
        <div class="center"><div class="mascot">🎉</div><h1>今天没有要复习的题</h1><p class="sub">${total ? `还有 ${total} 道题过几天再来复习` : '继续去闯关吧！'}</p></div>`, 'screen-review');
      say('今天没有要复习的题，真棒！');
      on('.back', home); return;
    }
    const batch = shuffle(due).slice(0, 8);
    view('', 'screen-game'); app.style.background = 'linear-gradient(#fde2f3,#fff5fb)';
    await say('复习时间到！这些是之前错过的题。');
    const res = await Games.pick(app, batch.map(x => ({ ...x.q, options: x.q.options ? shuffle(x.q.options) : undefined })), { skin: 'balloon' });
    if (!res) return home();
    res.forEach((r, i) => Store.reviewResult(batch[i].key, r.ok));
    const byLevel = {};
    res.forEach((r, i) => { (byLevel[batch[i].level] = byLevel[batch[i].level] || []).push(r); });
    Object.entries(byLevel).forEach(([lv, rs]) => Store.finishRound(lv, 'review', rs.map(r => ({ ...r, q: r.ok ? null : r.q }))));
    const ok = res.filter(r => r.ok).length;
    view(`<div class="center result"><div class="mascot">🧠</div><h1>复习完成！</h1><p class="sub">记住了 ${ok} / ${res.length} 题，⭐ +1</p>
      <div class="actions"><button class="btn green home">回地图</button></div></div>`, 'screen-result');
    sfx.win(); say(`复习完成！记住了 ${ok} 道题`);
    on('.home', home);
  }

  /* ---------- 宝箱：古诗、故事、科普 ---------- */
  const REWARDS = [];
  (function buildRewards() {
    const G = window.POEMS || [], L = window.STORIES || [], K = window.SCIENCE || [];
    const n = Math.max(G.length, L.length, K.length);
    for (let i = 0; i < n; i++) {
      if (G[i]) REWARDS.push({ id: 'G' + i, kind: '古诗', pic: G[i].pic, title: G[i].title, sub: G[i].author, lines: G[i].lines, after: G[i].meaning, ask: G[i].ask });
      if (L[i]) REWARDS.push({ id: 'L' + i, kind: '故事', pic: L[i].pic, title: L[i].title, lines: L[i].text, ask: L[i].ask });
      if (K[i]) REWARDS.push({ id: 'K' + i, kind: '科普', pic: K[i].pic, title: K[i].title, lines: K[i].text, ask: K[i].ask });
    }
  })();
  function chest() {
    const s = S(), opened = REWARDS.filter(r => s.rewards.includes(r.id)), next = REWARDS.find(r => !s.rewards.includes(r.id));
    view(`<header class="bar"><button class="round back">⬅</button><h2>🎁 宝箱</h2><span class="spacer"></span><span class="pill">🔑 ${s.keys}</span></header>
      <div class="chestwrap"><button class="treasure ${s.keys && next ? 'ready' : ''}">${s.keys && next ? '🎁' : '🔒'}</button>
      <p class="sub">${!next ? '宝箱全部打开啦！' : s.keys ? '点宝箱，打开一张奖励卡！' : '每过一关得一把钥匙 🔑'}</p></div>
      <h3 class="shelf-title">我的奖励卡（${opened.length}）</h3>
      <div class="shelf">${opened.map(r => `<button class="rcard" data-id="${r.id}"><span>${r.pic}</span><b>${esc(r.title)}</b><small>${r.kind}</small></button>`).join('') || '<p class="sub">还没有，快去闯关拿钥匙吧</p>'}</div>`, 'screen-chest');
    on('.back', home);
    on('.treasure', el => {
      if (!next) return;
      if (!s.keys) { say('还没有钥匙哦，每过一关能得一把钥匙'); return; }
      if (Store.openReward(next.id)) { sfx.card(); el.classList.add('opening'); setTimeout(() => reader(next.id, true), 700); }
    });
    on('.rcard', el => reader(el.dataset.id));
  }
  function reader(id, fresh) {
    const r = REWARDS.find(x => x.id === id);
    view(`<header class="bar"><button class="round back">⬅</button><h2>${r.kind}</h2><span class="spacer"></span></header>
      <div class="reader ${r.kind === '古诗' ? 'poem' : ''}"><div class="rpic">${r.pic}</div><h1>${esc(r.title)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</h1>
      <div class="rlines">${r.lines.map(t => `<p>${esc(t)}</p>`).join('')}</div>
      ${r.after ? `<p class="rafter">💡 ${esc(r.after)}</p>` : ''}<p class="rask">🤔 ${esc(r.ask)}</p>
      <button class="btn big green readall">🔊 读给我听</button></div>`, 'screen-reader');
    const readAll = async () => {
      const ps = app.querySelectorAll('.rlines p');
      await say(r.title + (r.sub ? '，' + r.sub : ''));
      for (const p of ps) { p.classList.add('reading'); await say(p.textContent, { queue: false }); p.classList.remove('reading'); }
      if (r.after) await say(r.after);
      await say(r.ask);
    };
    on('.readall', readAll);
    on('.rlines p', el => say(el.textContent));
    on('.back', chest);
    if (fresh) readAll();
  }

  /* ---------- 家长区 ---------- */
  function gate(next) {
    const a = 10 + Math.floor(Math.random() * 30), b = 10 + Math.floor(Math.random() * 30);
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<div class="dialog"><div class="big">家长验证</div><p>${a} + ${b} = ?</p><div class="ans"></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✔'].map(k => `<button>${k}</button>`).join('')}</div><button class="btn small cancel">取消</button></div>`;
    document.body.appendChild(ov);
    let v = '';
    const show = () => ov.querySelector('.ans').textContent = v || ' ';
    ov.querySelectorAll('.pad button').forEach(btn => btn.onclick = () => {
      const k = btn.textContent;
      if (k === '⌫') v = v.slice(0, -1); else if (k === '✔') { if (+v === a + b) { ov.remove(); next(); } else { v = ''; ov.querySelector('.dialog').classList.add('shake'); setTimeout(() => ov.querySelector('.dialog').classList.remove('shake'), 400); } }
      else if (v.length < 3) v += k;
      show();
    });
    ov.querySelector('.cancel').onclick = () => ov.remove();
  }
  function parent() {
    const s = S(), st = s.settings, todayStr = new Date().toISOString().slice(0, 10);
    const todayRounds = s.log.filter(x => x.day === todayStr);
    const rows = LEVELS.map(l => {
      const v = s.levels[l.code];
      const recent = s.log.filter(x => x.level === l.code).slice(-3).map(x => `${x.total - x.errors}/${x.total}`).join(' · ');
      return `<tr><td>${l.code}</td><td>${esc(l.name)}</td><td>${v ? stars(v.stars) : '—'}</td><td>${v ? v.plays : 0}</td><td>${recent || '—'}</td></tr>`;
    }).join('');
    const weak = Object.entries(s.weak).map(([t, x]) => `<li><b>${t}</b> ${esc(TAGS[t] || '')}　<small>${x.since} 发现，${byCode[x.level] ? esc(byCode[x.level].name) : ''}</small></li>`).join('') || '<li>暂时没有</li>';
    view(`<header class="bar"><button class="round back">⬅</button><h2>👨‍👧 家长区</h2><span class="spacer"></span></header>
      <div class="parentpage">
        <section><h3>今天</h3><p>玩了 ${todayRounds.length} 局，本次已学 ${Math.round((Date.now() - sessionStart) / 60000)} 分钟；待复习 ${Store.dueReviews().length} 题（队列共 ${s.review.length} 题）；卡片 ${s.cards.length}/${LEVELS.length}；钥匙 ${s.keys}。</p></section>
        <section><h3>小怪兽（薄弱点）</h3><ul class="weaklist">${weak}</ul><p class="hint">同一个知识点一局里错 2 次以上就会变成小怪兽；孩子在「打怪兽」或「复习」里全部答对，小怪兽就被打败。</p></section>
        <section><h3>各关情况</h3><table><thead><tr><th>编号</th><th>关卡</th><th>最好</th><th>次数</th><th>最近三局</th></tr></thead><tbody>${rows}</tbody></table></section>
        <section><h3>设置</h3>
          <label>朗读速度 <input type="range" min="0.6" max="1.1" step="0.05" value="${st.rate}" class="rate"> <button class="btn small testvoice">试听</button></label>
          <label><input type="checkbox" class="sound" ${st.sound ? 'checked' : ''}> 声音和朗读</label>
          <label>休息提醒：每次学 <select class="restmin">${[10, 15, 20, 25, 30, 45].map(m => `<option ${m === st.restMin ? 'selected' : ''}>${m}</option>`).join('')}</select> 分钟</label>
          <label><input type="checkbox" class="unlock" ${st.unlockAll ? 'checked' : ''}> 打开全部关卡（不用按顺序闯）</label>
        </section>
        <section><h3>实体卡片</h3><p>打印配套的纸质卡片（学习卡、怪兽标签、知识地图等），用来巩固记忆。</p><a class="btn" href="print.html" target="_blank">🖨️ 打开打印页</a></section>
        <section><h3>重新开始</h3><button class="btn red reset">清除全部学习记录</button></section>
      </div>`, 'screen-parent');
    on('.back', home);
    app.querySelector('.rate').oninput = e => { st.rate = +e.target.value; Store.save(); applySettings(); };
    on('.testvoice', () => say('你好，我们一起来学拼音吧！'));
    app.querySelector('.sound').onchange = e => { st.sound = e.target.checked; Store.save(); applySettings(); };
    app.querySelector('.restmin').onchange = e => { st.restMin = +e.target.value; Store.save(); };
    app.querySelector('.unlock').onchange = e => { st.unlockAll = e.target.checked; Store.save(); };
    on('.reset', () => { if (confirm('确定清除这台平板上的全部学习记录吗？')) { Store.reset(); applySettings(); home(); } });
  }

  window.addEventListener('pageshow', () => {});
  start();
})();

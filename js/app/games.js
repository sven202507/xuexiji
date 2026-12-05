/*
 * 游戏引擎
 *   Games.pick(el, questions, { skin })   选择类：defense 糖果守卫战 / balloon 戳气球 / train 小火车
 *   Games.trace(el, questions)            描一描：手指描线条、形状、数字、点阵
 *   Games.memory(el, items)               翻翻乐：翻两张一样的卡
 *   Games.fishing(el, rounds)               钓鱼：找出所有等于目标数的算式（多选）
 *   Games.rocket(el, make, seconds)       口算火箭：限时速算，用数字键盘作答
 * 进阶题可以带 input: 'pad'，改用数字键盘作答（不能靠猜）
 * 都返回 Promise：结果数组 [{ q, ok, tag }]，中途退出返回 null
 */
(function () {
  const { say, sfx } = window.Voice;
  const PY_A = { 'a': 'ɑ', 'ā': 'ɑ̄', 'á': 'ɑ́', 'ǎ': 'ɑ̌', 'à': 'ɑ̀' };
  const pyText = s => s.replace(/[aāáǎà]/g, c => PY_A[c]);
  const label = (q, o) => q.py ? `<span class="py">${pyText(o)}</span>` : o;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  /* 原创小怪兽：圆滚滚的糖果怪 */
  const MCOLORS = ['#ff8fab', '#8ecae6', '#b8e986', '#ffd166', '#c3a6ff', '#ffb37a'];
  function monsterSVG(color) {
    return `<svg viewBox="0 0 120 120" class="msvg"><path d="M28 34 L22 12 L42 28 Z M92 34 L98 12 L78 28 Z" fill="${color}" stroke="#5b4a5e" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="60" cy="68" rx="46" ry="44" fill="${color}" stroke="#5b4a5e" stroke-width="3"/>
      
      <circle cx="44" cy="42" r="9" fill="#fff" stroke="#5b4a5e" stroke-width="2"/><circle cx="76" cy="42" r="9" fill="#fff" stroke="#5b4a5e" stroke-width="2"/>
      <circle class="eye" cx="46" cy="44" r="4.5" fill="#3a2e3d"/><circle class="eye" cx="78" cy="44" r="4.5" fill="#3a2e3d"/>
      <path d="M52 54 Q60 59 68 54" fill="none" stroke="#5b4a5e" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="38" cy="112" rx="10" ry="5" fill="#5b4a5e"/><ellipse cx="82" cy="112" rx="10" ry="5" fill="#5b4a5e"/></svg>`;
  }

  /* 通用顶栏：退出、进度星 */
  function frame(el, n, extra) {
    el.innerHTML = `<div class="game">
      <div class="gtop"><button class="round back" aria-label="离开">✖</button><div class="progress">${Array(n).fill('<i></i>').join('')}</div>${extra || ''}</div>
      <div class="prompt"><button class="round replay" aria-label="再听一次">🔊</button><div class="ask"></div><div class="show"></div></div>
      <div class="arena"></div></div>`;
    return { root: el.firstChild, arena: el.querySelector('.arena'), ask: el.querySelector('.ask'), show: el.querySelector('.show'), replay: el.querySelector('.replay'), back: el.querySelector('.back'), dots: el.querySelectorAll('.progress i') };
  }
  function confirmExit(root) {
    return new Promise(res => {
      const ov = h(`<div class="overlay"><div class="dialog"><div class="big">要离开吗？</div><div class="row"><button class="btn green yes">✔ 离开</button><button class="btn no">继续玩</button></div></div></div>`);
      root.appendChild(ov);
      ov.querySelector('.yes').onclick = () => { ov.remove(); res(true); };
      ov.querySelector('.no').onclick = () => { ov.remove(); res(false); };
    });
  }
  function burst(root, x, y, emoji) {
    for (let i = 0; i < 8; i++) {
      const p = h(`<span class="spark">${emoji || ['⭐', '✨', '🌟'][i % 3]}</span>`);
      const a = (Math.PI * 2 * i) / 8, d = 60 + Math.random() * 50;
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
      root.appendChild(p); setTimeout(() => p.remove(), 900);
    }
  }
  const PRAISE = ['太棒了！', '真厉害！', '答对啦！', '好样的！', '你真行！'];
  const TRY = ['再听一次哦', '没关系，再试试', '差一点点'];
  const any = a => a[Math.floor(Math.random() * a.length)];

  /* ================= 选择类游戏 ================= */
  function pick(el, questions, opt) {
    const skin = (opt && opt.skin) || 'balloon';
    const extra = skin === 'defense' ? '<div class="candies">🍬🍬🍬</div>' : '';
    const f = frame(el, questions.length, extra);
    f.root.classList.add('skin-' + skin);
    const results = [];
    let quit = false, current = null;

    f.back.onclick = async () => { const go = await confirmExit(f.root); if (go) { quit = true; Voice.stop(); if (current) current(null); } };
    f.replay.onclick = () => { sfx.tap(); if (f._speak) say(f._speak); };

    let candies = 3;

    async function ask(q, idx) {
      f.ask.innerHTML = q.ask || '';
      f.ask.classList.toggle('long', (q.ask || '').replace(/<[^>]+>/g, '').length > 22);
      f.show.innerHTML = q.show || '';
      f.show.style.display = q.show ? '' : 'none';
      f.show.className = 'show ' + (q.showClass || '');
      f._speak = q.speak;
      f.root.dataset.a = q.answer;   // 方便自动测试
      let wrong = false, timedOut = false, tries = 0;

      return new Promise(resolve => {
        current = resolve;
        let done = false;
        const finish = ok => { if (done) return; done = true; current = null; clearTimeout(timer); resolve(ok); };
        let timer = null;

        if (q.input === 'pad') {
          f.arena.innerHTML = '';
          f.show.style.display = 'none';
          const qhtml = (q.show || '').replace(/= \?/, '= <span class="qmark">?</span>');
          f.arena.appendChild(numPad(async v => {
            if (done) return;
            if (v === String(q.answer)) {
              sfx.good(); const r = f.arena.querySelector('.padshow').getBoundingClientRect(), rr = f.root.getBoundingClientRect();
              f.arena.querySelector('.padshow').classList.add('right');
              burst(f.root, r.left - rr.left + r.width / 2, r.top - rr.top + r.height / 2);
              say(any(PRAISE)); await wait(900); finish(!wrong);
            } else {
              wrong = true; tries++; sfx.oops();
              const sh = f.arena.querySelector('.padshow'); sh.classList.remove('shake'); void sh.offsetWidth; sh.classList.add('shake');
              if (tries >= 2) {
                sh.textContent = q.answer; sh.classList.add('reveal');
                await say('正确答案是 ' + (q.revealSay || q.answer) + '，记住它哦'); await wait(700); finish(false);
              } else { await say('再想一想'); return 'clear'; }
            }
          }, qhtml));
        } else if (skin === 'defense') {
          f.arena.innerHTML = `<div class="lanes n${q.options.length}">${q.options.map(() => `<div class="lane"><div class="house">🏠</div><div class="shooter">🐰</div></div>`).join('')}</div>`;
          const lanes = f.arena.querySelectorAll('.lane');
          const D = (opt && opt.speed) || 16000;
          q.options.forEach((o, i) => {
            const m = h(`<button class="monster" style="--d:${D}ms">${monsterSVG(MCOLORS[(idx + i) % MCOLORS.length])}<span class="belly">${label(q, o)}</span></button>`);
            lanes[i].appendChild(m);
            requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add('walk')));
            m.onclick = () => onPick(m, o);
          });
          timer = setTimeout(async () => {
            timedOut = true; wrong = true;
            candies = Math.max(0, candies - 1);
            const c = f.root.querySelector('.candies'); if (c) c.textContent = candies ? '🍬'.repeat(candies) : '💪';
            sfx.oops();
            const right = [...f.arena.querySelectorAll('.monster')].find(m => m.dataset.v === q.answer);
            if (right) right.classList.add('hint');
            await say('是这一个哦：' + (q.reveal || q.speak.split('，')[0]));
            await wait(800);
            clear(); finish(false);
          }, D);
          f.arena.querySelectorAll('.monster').forEach((m, i) => m.dataset.v = q.options[i]);
        } else {
          const box = h(`<div class="choices ${skin} ${q.wide ? 'wide' : ''}"></div>`);
          if (skin === 'train') box.appendChild(h(`<div class="engine">🚂</div>`));
          q.options.forEach((o, i) => {
            const b = h(`<button class="choice" style="--i:${i}"><span>${label(q, o)}</span></button>`);
            b.dataset.v = o; b.onclick = () => onPick(b, o);
            box.appendChild(b);
          });
          f.arena.innerHTML = ''; f.arena.appendChild(box);
        }

        async function onPick(node, o) {
          if (done) return;
          if (o === q.answer) {
            sfx.good();
            const r = node.getBoundingClientRect(), rr = f.root.getBoundingClientRect();
            if (skin === 'defense') {
              const lane = node.parentElement, sh = lane.querySelector('.shooter');
              const b = h(`<span class="bubble">🫧</span>`); lane.appendChild(b);
              const sr = sh.getBoundingClientRect();
              b.style.left = (sr.right - lane.getBoundingClientRect().left) + 'px';
              requestAnimationFrame(() => { b.style.transform = `translateX(${r.left - sr.right}px)`; });
              await wait(260); b.remove();
              node.style.left = (r.left - lane.getBoundingClientRect().left) + 'px';
              node.classList.remove('walk'); node.classList.add('popped');
            } else node.classList.add('right');
            burst(f.root, r.left - rr.left + r.width / 2, r.top - rr.top + r.height / 2);
            say(any(PRAISE));
            await wait(skin === 'train' ? 1100 : 900);
            clear(); finish(!wrong);
          } else {
            wrong = true; sfx.oops();
            node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake');
            await say(any(TRY));
            if (!done) say(q.reveal ? '听一听：' + q.reveal : q.speak);
          }
        }
        function clear() { f.arena.querySelectorAll('.monster').forEach(m => m.remove()); }
        say(q.speak);
      });
    }

    return (async () => {
      await wait(200);
      for (let i = 0; i < questions.length; i++) {
        if (quit) return null;
        const ok = await ask(questions[i], i);
        if (ok === null || quit) return null;
        results.push({ q: questions[i], ok, tag: questions[i].tag });
        f.dots[i].className = ok ? 'ok' : 'miss';
        await wait(250);
      }
      return results;
    })();
  }

  /* 数字键盘：onSubmit 返回 'clear' 时清空输入 */
  function numPad(onSubmit, question) {
    const box = h(`<div class="padwrap"><div class="padleft">${question ? `<div class="padq">${question}</div>` : ''}<div class="padshow"></div></div><div class="numpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✔'].map(k => `<button class="${k === '✔' ? 'ok' : k === '⌫' ? 'del' : ''}">${k}</button>`).join('')}</div></div>`);
    const show = box.querySelector('.padshow'); let v = '';
    box.querySelectorAll('.numpad button').forEach(b => b.onclick = async () => {
      const k = b.textContent; sfx.tap();
      if (k === '⌫') v = v.slice(0, -1);
      else if (k === '✔') { if (!v) return; const r = await onSubmit(v); if (r === 'clear') v = ''; else return; }
      else if (v.length < 2) v += k;
      show.textContent = v;
    });
    box._type = s => { v = s; show.textContent = v; };   // 方便自动测试
    return box;
  }

  /* ================= 钓鱼：找出所有等于目标数的算式 ================= */
  function fishing(el, rounds) {
    const f = frame(el, rounds.length);
    f.root.classList.add('skin-catch');
    const results = []; let quit = false, current = null;
    f.back.onclick = async () => { if (await confirmExit(f.root)) { quit = true; Voice.stop(); if (current) current(null); } };
    f.replay.onclick = () => { sfx.tap(); if (f._speak) say(f._speak); };
    function round(r) {
      const need = r.items.filter(x => x.v === r.target).length;
      f.ask.innerHTML = `找出所有等于 <b class="target">${r.target}</b> 的算式`;
      f.show.innerHTML = `${r.who || '🦊'}<span class="tbubble">${r.target}</span>`; f.show.style.display = ''; f.show.className = 'show';
      f._speak = `${r.who === '🐻' ? '小熊' : '小狐狸'}要找等于 ${r.target} 的算式，一共有 ${need} 个`;
      f.root.dataset.a = r.target;
      f.arena.innerHTML = `<div class="pond">${r.items.map((x, i) => `<button class="fish" data-v="${x.v}" style="--i:${i}"><span class="fe">${r.fish || '🐟'}</span><span class="fx">${x.e}</span></button>`).join('')}</div><div class="basket">🧺 <b>0</b> / ${need}</div>`;
      say(f._speak);
      return new Promise(res => {
        current = res; let got = 0, wrong = false;
        f.arena.querySelectorAll('.fish').forEach(b => b.onclick = async () => {
          if (b.classList.contains('caught')) return;
          if (+b.dataset.v === r.target) {
            sfx.good(); b.classList.add('caught'); got++;
            f.arena.querySelector('.basket b').textContent = got;
            if (got === need) { say(any(PRAISE)); await wait(900); current = null; res(!wrong); }
          } else {
            wrong = true; sfx.oops(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
            say(`这条是 ${b.dataset.v}，不是 ${r.target} 哦`);
          }
        });
      });
    }
    return (async () => {
      await wait(150);
      for (let i = 0; i < rounds.length; i++) {
        if (quit) return null;
        const ok = await round(rounds[i]);
        if (ok === null || quit) return null;
        results.push({ q: null, ok, tag: rounds[i].tag });
        f.dots[i].className = ok ? 'ok' : 'miss';
      }
      return results;
    })();
  }

  /* ================= 口算火箭：限时速算 ================= */
  function rocket(el, make, seconds) {
    el.innerHTML = `<div class="game skin-rocket"><div class="gtop"><button class="round back">✖</button><div class="timer"><i></i></div><div class="pill score">🚀 0</div></div>
      <div class="rocketzone"><div class="sky"><div class="rk">🚀</div></div><div class="rq"><div class="eq"></div></div></div></div>`;
    const root = el.firstChild, eq = el.querySelector('.eq'), rk = el.querySelector('.rk'), score = el.querySelector('.score'), bar = el.querySelector('.timer i');
    const results = []; let quit = false, ended = false, q = null, ok = 0;
    const zone = el.querySelector('.rq');
    const next = () => { q = make(); eq.innerHTML = q.ask; root.dataset.a = q.answer; };
    const pad = numPad(async v => {
      if (ended) return;
      const right = v === String(q.answer);
      results.push({ q, ok: right, tag: q.tag });
      if (right) { ok++; sfx.good(); score.textContent = '🚀 ' + ok; rk.style.bottom = Math.min(82, ok * 5) + '%'; }
      else { sfx.oops(); eq.innerHTML = `${q.ask.replace('?', `<s>${v}</s> ${q.answer}`)}`; await wait(900); }
      next(); return 'clear';
    });
    zone.appendChild(pad);
    return new Promise(resolve => {
      el.querySelector('.back').onclick = async () => { if (await confirmExit(root)) { quit = true; ended = true; Voice.stop(); clearInterval(tick); resolve(null); } };
      (async () => { await say(`口算火箭！${seconds} 秒里，看你能算对几道`); next(); })();
      const t0 = Date.now() + 2500;
      const tick = setInterval(async () => {
        const left = Math.max(0, seconds * 1000 - Math.max(0, Date.now() - t0));
        bar.style.width = (left / (seconds * 1000) * 100) + '%';
        if (left <= 0 && !ended) { ended = true; clearInterval(tick); sfx.win(); await say(`时间到！你算对了 ${ok} 道题`); resolve(results); }
      }, 200);
    });
  }

  /* ================= 描一描 ================= */
  const DOTS = {
    line: [[[0, 1], [4, 1]]], corner: [[[0, 0], [0, 3], [3, 3]]], square: [[[1, 0], [3, 0], [3, 2], [1, 2], [1, 0]]],
    triangle: [[[2, 0], [4, 3], [0, 3], [2, 0]]], zig: [[[0, 3], [1, 0], [2, 3], [3, 0], [4, 3]]],
    house: [[[0, 1], [2, 0], [4, 1], [4, 3], [0, 3], [0, 1], [4, 1]]], arrow: [[[0, 2], [3, 2]], [[2, 1], [3, 2], [2, 3]]],
    star: [[[2, 0], [3, 3], [0, 1], [4, 1], [1, 3], [2, 0]]]
  };
  const DIGITS = {
    0: 'M500 80 C650 80 650 520 500 520 C350 520 350 80 500 80',
    1: 'M440 170 L520 80 L520 520',
    2: 'M395 185 C395 55 625 55 612 190 C600 295 420 420 390 520 L625 520',
    3: 'M400 135 C455 60 620 75 605 190 C595 260 525 292 480 292 C565 292 635 345 612 432 C590 535 430 545 390 470',
    4: 'M560 520 L560 80 L375 385 L645 385',
    5: 'M612 80 L420 80 L405 282 C470 240 625 240 625 392 C625 545 430 552 390 470',
    6: 'M595 112 C520 55 398 118 398 332 C398 565 622 562 616 402 C610 280 440 270 403 382',
    7: 'M385 80 L625 80 L470 520',
    8: 'M500 292 C368 262 388 80 500 80 C612 80 632 262 500 292 C338 332 368 520 500 520 C632 520 662 332 500 292',
    9: 'M612 205 C612 58 398 58 398 205 C398 330 602 330 612 205 L598 520'
  };
  /* 拼音字母（四线三格：上线 y=100，中间两线 220/340，下线 460） */
  const LETTERS = {
    a: 'M560 252 C540 214 440 214 440 280 C440 346 540 346 560 304 M560 220 L560 340',
    o: 'M500 220 A60 60 0 1 0 500.1 220',
    e: 'M440 282 L560 282 C560 236 528 220 500 220 C460 220 440 252 440 280 C440 320 470 340 505 340 C530 340 550 330 560 316',
    i: 'M500 232 L500 340 M500 172 L500 182',
    u: 'M440 220 L440 298 C440 346 545 346 560 292 M560 220 L560 340',
    'ü': 'M440 220 L440 298 C440 346 545 346 560 292 M560 220 L560 340 M465 172 L465 182 M535 172 L535 182',
    b: 'M440 100 L440 340 M440 282 C440 214 560 214 560 280 C560 346 440 346 440 300',
    p: 'M440 220 L440 460 M440 282 C440 214 560 214 560 280 C560 346 440 346 440 300',
    m: 'M420 220 L420 340 M420 262 C420 206 500 206 500 262 L500 340 M500 262 C500 206 580 206 580 262 L580 340',
    f: 'M545 125 C525 95 480 100 480 145 L480 340 M440 220 L530 220',
    d: 'M560 100 L560 340 M560 282 C560 214 440 214 440 280 C440 346 560 346 560 300',
    t: 'M480 130 L480 318 C480 346 520 346 542 330 M440 220 L540 220',
    n: 'M440 220 L440 340 M440 266 C440 206 560 206 560 266 L560 340',
    l: 'M500 100 L500 340',
    g: 'M560 282 C560 214 440 214 440 280 C440 346 560 346 560 300 M560 220 L560 420 C560 470 470 470 450 440',
    k: 'M450 100 L450 340 M550 220 L450 292 L550 340',
    h: 'M440 100 L440 340 M440 266 C440 206 560 206 560 266 L560 340',
    j: 'M520 232 L520 420 C520 466 470 466 450 440 M520 172 L520 182',
    q: 'M560 282 C560 214 440 214 440 280 C440 346 560 346 560 300 M560 220 L560 460',
    x: 'M445 220 L555 340 M555 220 L445 340'
  };
  function guidePath(spec) {
    const [kind, arg] = spec.split(':');
    if (kind === 'letter') return { d: LETTERS[arg], lines: [100, 220, 340, 460], view: [330, 70, 340, 420] };
    if (kind === 'digit') return { d: DIGITS[arg], digit: arg };
    if (kind === 'shape') return { d: { circle: 'M500 80 A220 220 0 1 1 499.5 80', triangle: 'M500 80 L760 520 L240 520 Z', square: 'M280 80 L720 80 L720 520 L280 520 Z', rect: 'M170 150 L830 150 L830 450 L170 450 Z' }[arg] };
    if (kind === 'line') {
      if (arg === 'spiral') { let d = ''; for (let t = 0; t <= Math.PI * 6; t += 0.1) { const r = 8 + t * 11; d += (d ? ' L' : 'M') + (500 + r * 2.2 * Math.cos(t)).toFixed(0) + ' ' + (300 + r * 1.15 * Math.sin(t)).toFixed(0); } return { d }; }
      return { d: { straight: 'M120 300 L880 300', wave: 'M120 300 Q215 140 310 300 T500 300 T690 300 T880 300', zigzag: 'M120 420 L230 180 L340 420 L450 180 L560 420 L670 180 L780 420 L880 190', loop: 'M120 420 c120 0 150 -230 60 -230 c-90 0 -60 230 120 230 c120 0 150 -230 60 -230 c-90 0 -60 230 120 230 c120 0 150 -230 60 -230 c-90 0 -60 230 120 230 c120 0 150 -230 60 -230 c-90 0 -60 230 120 230' }[arg] };
    }
    if (kind === 'dots') {
      const P = ([c, r]) => [260 + c * 120, 120 + r * 120];
      const d = DOTS[arg].map(pl => 'M' + pl.map(p => P(p).join(' ')).join(' L')).join(' ');
      const grid = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) grid.push(P([c, r]));
      return { d, grid };
    }
  }
  function samplePath(d, step) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d); svg.appendChild(p); svg.style.position = 'absolute'; svg.style.width = svg.style.height = '0';
    document.body.appendChild(svg);
    const L = p.getTotalLength(), pts = [];
    for (let s = 0; s <= L; s += (step || 14)) { const q = p.getPointAtLength(s); pts.push([q.x, q.y]); }
    svg.remove();
    return pts;
  }

  function trace(el, questions) {
    const f = frame(el, questions.length);
    f.root.classList.add('skin-trace');
    f.show.style.display = 'none';
    f.arena.innerHTML = `<div class="tracebox"><canvas></canvas><div class="tbtns"><button class="btn again">↺ 重来</button><button class="btn green done">✔ 描好了</button></div></div>`;
    const cv = f.arena.querySelector('canvas'), ctx = cv.getContext('2d');
    const results = []; let quit = false, current = null;
    f.back.onclick = async () => { if (await confirmExit(f.root)) { quit = true; Voice.stop(); if (current) current(null); } };
    f.replay.onclick = () => { sfx.tap(); if (f._speak) say(f._speak); };

    let scale = 1, ox = 0, oy = 0, dpr = window.devicePixelRatio || 1;
    function fit(view) {
      const [vx, vy, vw, vh] = view || [0, 0, 1000, 600];
      const r = cv.getBoundingClientRect();
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      scale = Math.min(r.width / vw, r.height / vh); ox = (r.width - vw * scale) / 2 - vx * scale; oy = (r.height - vh * scale) / 2 - vy * scale;
    }

    function ask(q) {
      f.ask.textContent = q.ask; f._speak = q.speak; say(q.speak);
      const g = guidePath(q.trace), pts = samplePath(g.d, g.lines ? 8 : 14), strokes = []; let tries = 0, wrong = false;
      fit(g.view);
      const draw = () => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
        const path = new Path2D(g.d);
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.strokeStyle = '#ffe1e1'; ctx.lineWidth = g.lines ? 30 : 70; ctx.stroke(path);
        ctx.strokeStyle = '#f28b8b'; ctx.lineWidth = g.lines ? 3 : 5; ctx.setLineDash(g.lines ? [9, 8] : [16, 14]); ctx.stroke(path); ctx.setLineDash([]);
        if (g.lines) g.lines.forEach((y, i) => { ctx.beginPath(); ctx.moveTo(g.view[0] + 10, y); ctx.lineTo(g.view[0] + g.view[2] - 10, y); ctx.strokeStyle = i === 2 ? '#7aa7e0' : '#b9d0ee'; ctx.lineWidth = i === 2 ? 2.5 : 1.6; ctx.stroke(); });
        if (g.grid) g.grid.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fillStyle = '#4a3f55'; ctx.fill(); });
        ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], g.lines ? 12 : 22, 0, 7); ctx.fillStyle = '#2bb673'; ctx.fill();
        ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = g.lines ? 12 : 26;
        strokes.forEach(s => { if (!s.length) return; ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); s.forEach(p => ctx.lineTo(p[0], p[1])); if (s.length === 1) ctx.lineTo(s[0][0] + .1, s[0][1]); ctx.stroke(); });
      };
      draw();
      cv._pts = () => { const r = cv.getBoundingClientRect(); return pts.map(p => [r.left + ox + p[0] * scale, r.top + oy + p[1] * scale]); };   // 方便自动测试
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - ox) / scale, (e.clientY - r.top - oy) / scale]; };
      let drawing = null;
      cv.onpointerdown = e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drawing = [pos(e)]; strokes.push(drawing); draw(); };
      cv.onpointermove = e => { if (!drawing) return; drawing.push(pos(e)); draw(); };
      cv.onpointerup = cv.onpointercancel = () => { drawing = null; if (score().cover > 0.9 && score().stray < 0.25) check(); };
      const score = () => {
        const all = strokes.flat(); if (!all.length) return { cover: 0, stray: 1 };
        const near = (p, list, r) => list.some(q => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < r * r);
        const cover = pts.filter(p => near(p, all, g.lines ? 24 : 48)).length / pts.length;
        const sample = all.filter((_, i) => i % 3 === 0);
        const stray = sample.filter(p => !near(p, pts, g.lines ? 50 : 85)).length / sample.length;
        return { cover, stray };
      };
      let resolveFn;
      const check = async () => {
        if (!resolveFn) return;
        const s = score();
        if (s.cover >= 0.7 && s.stray < 0.4) {
          sfx.good(); burst(f.root, f.root.clientWidth / 2, f.root.clientHeight / 2); say(any(PRAISE));
          const r = resolveFn; resolveFn = null; await wait(1000); r(!wrong);
        } else {
          tries++; wrong = true; sfx.oops();
          if (tries >= 3) { say('很好，我们看下一个'); const r = resolveFn; resolveFn = null; await wait(1000); r(false); return; }
          say(s.cover < 0.7 ? '还有地方没描到哦，接着描' : '慢一点，沿着红线描');
        }
      };
      f.arena.querySelector('.again').onclick = () => { sfx.tap(); strokes.length = 0; draw(); };
      f.arena.querySelector('.done').onclick = () => { sfx.tap(); check(); };
      window.onresize = () => { fit(g.view); draw(); };
      return new Promise(res => { resolveFn = res; current = res; });
    }

    return (async () => {
      await wait(150);
      for (let i = 0; i < questions.length; i++) {
        if (quit) return null;
        const ok = await ask(questions[i]);
        if (ok === null || quit) return null;
        results.push({ q: questions[i], ok, tag: questions[i].tag });
        f.dots[i].className = ok ? 'ok' : 'miss';
      }
      window.onresize = null;
      return results;
    })();
  }

  /* ================= 翻翻乐 ================= */
  function memory(el, items) {
    const pairs = LEARN.shuffle(items).slice(0, Math.min(6, items.length));
    const deck = LEARN.shuffle(pairs.concat(pairs).map((it, i) => ({ ...it, k: pairs.indexOf(it) })));
    el.innerHTML = `<div class="game skin-memory"><div class="gtop"><button class="round back">✖</button><div class="ask">翻开两张一样的卡</div></div>
      <div class="mgrid n${deck.length}">${deck.map((c, i) => `<button class="mcard" data-i="${i}"><span class="front">${c.face}</span><span class="backface">❓</span></button>`).join('')}</div></div>`;
    say('翻翻乐！找出两张一样的卡');
    return new Promise(resolve => {
      let open = [], lock = false, matched = 0, moves = 0;
      el.querySelector('.back').onclick = () => { Voice.stop(); resolve(null); };
      el.querySelectorAll('.mcard').forEach(b => b.onclick = async () => {
        if (lock || b.classList.contains('up')) return;
        sfx.tap(); b.classList.add('up'); open.push(b);
        const c = deck[+b.dataset.i]; say(c.speak);
        if (open.length < 2) return;
        moves++; lock = true;
        const [x, y] = open; open = [];
        if (deck[+x.dataset.i].k === deck[+y.dataset.i].k) {
          await wait(400); sfx.good(); x.classList.add('matched'); y.classList.add('matched'); matched++;
          if (matched === pairs.length) { await wait(500); sfx.win(); await say('全部找到啦！'); resolve({ moves }); }
        } else { await wait(1100); x.classList.remove('up'); y.classList.remove('up'); }
        lock = false;
      });
    });
  }

  window.Games = { pick, trace, memory, fishing, rocket, pyText };
})();

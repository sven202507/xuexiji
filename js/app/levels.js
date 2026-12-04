/*
 * 学习机关卡数据：每关 = 学一学（点一下就念）+ 游戏题库
 *
 * 题目格式（选择类游戏通用）：
 *   { ask: '屏幕上的提示', speak: '要念出来的话', show: '提示区大图（可选）',
 *     options: ['b','d','p'], answer: 'b', py: true（选项是拼音）, tag: 'P09-a' }
 * 描一描题目：{ trace: 'line:wave' | 'shape:circle' | 'digit:6' | 'dots:house', tag }
 *
 * 平板的语音念不准单个字母（会念成英文），所以每个拼音都用一个同音汉字来念。
 */
(function () {
  /* 拼音 → 用来发音的汉字 */
  const SND = {
    a: '啊', o: '喔', e: '鹅', i: '衣', u: '乌', 'ü': '迂',
    b: '玻', p: '坡', m: '摸', f: '佛', d: '得', t: '特', n: '讷', l: '勒',
    g: '哥', k: '科', h: '喝', j: '基', q: '欺', x: '希'
  };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOthers = (pool, answer, n) => shuffle(pool.filter(x => x !== answer)).slice(0, n);
  const opts = (answer, others) => shuffle([answer, ...others]);
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const FRUIT = ['🍎', '🍓', '🍊', '🍌', '🍇', '🍑', '🍐', '🍉'];
  const ANIMAL = ['🐟', '🐤', '🐸', '🐶', '🐱', '🐰', '🐼', '🐞'];
  const row = (e, n) => Array(n).fill(e).join('');

  /* 听音找字母：letters 是本关字母；confuse 是每个字母专门的干扰项 */
  function listenLetters(letters, tagOf, confuse) {
    return letters.map(l => () => {
      const pool = (confuse && confuse[l]) ? confuse[l] : letters;
      return { ask: '听一听，点出这个音', speak: `${SND[l]}，${SND[l]}`, options: opts(l, pickOthers(pool, l, 2)), answer: l, py: true, tag: tagOf(l) };
    });
  }
  /* 听音找音节：items = [[拼音, 发音汉字], ...] */
  function listenSyllables(items, tagOf, groupSize) {
    return items.map(([py, ch], i) => () => {
      const group = groupSize ? items.slice(Math.floor(i / groupSize) * groupSize, Math.floor(i / groupSize) * groupSize + groupSize) : items;
      return { ask: '听一听，点出这个音', speak: `${ch}，${ch}`, options: opts(py, pickOthers(group.map(x => x[0]), py, groupSize ? groupSize - 1 : 2)), answer: py, py: true, tag: tagOf(py, i) };
    });
  }
  /* 听字找字 / 看图找字 */
  function findChar(items, tagOf, confuse) {
    return items.map(it => () => {
      const pool = (confuse && confuse[it.c]) || items.map(x => x.c);
      return { ask: it.ask || '听一听，点出这个字', speak: it.say || it.c, show: it.pic, options: opts(it.c, pickOthers(pool, it.c, 2)), answer: it.c, tag: tagOf(it.c) };
    });
  }

  const LEVELS = [
    /* ================= 拼音岛 ================= */
    {
      code: 'P01', world: 'P', name: '单韵母', icon: '🐓',
      learn: [['a', '啊', '张大嘴巴'], ['o', '喔', '圆圆嘴巴'], ['e', '鹅', '扁扁嘴巴'], ['i', '衣', '牙齿对齐'], ['u', '乌', '嘴巴突出'], ['ü', '迂', '鱼儿吐泡']],
      bank: listenLetters(['a', 'o', 'e', 'i', 'u', 'ü'], l => l === 'ü' ? 'P01-b' : 'P01-a', { 'ü': ['u', 'i'], u: ['ü', 'o'] })
    },
    {
      code: 'P02', world: 'P', name: '声调四声', icon: '🎵',
      learn: [['mā', '妈', '一声平'], ['má', '麻', '二声扬'], ['mǎ', '马', '三声拐弯'], ['mà', '骂', '四声降']],
      bank: listenSyllables([['mā', '妈'], ['má', '麻'], ['mǎ', '马'], ['mà', '骂'], ['bā', '八'], ['bá', '拔'], ['bǎ', '把'], ['bà', '爸'],
        ['yī', '衣'], ['yí', '姨'], ['yǐ', '椅'], ['yì', '意'], ['wū', '乌'], ['wú', '无'], ['wǔ', '五'], ['wù', '雾']],
        (py, i) => (i % 4 === 1 || i % 4 === 2) ? 'P02-b' : 'P02-a', 4)
    },
    {
      code: 'P03', world: 'P', name: '声母 b p m f', icon: '📻',
      learn: [['b', '玻', '右下半圆'], ['p', '坡', '右上半圆'], ['m', '摸', '两个门洞'], ['f', '佛', '一根拐棍']],
      bank: listenLetters(['b', 'p', 'm', 'f'], l => (l === 'b' || l === 'p') ? 'P03-b' : 'P03-a', { b: ['p', 'd'], p: ['b', 'q'], m: ['n', 'f'], f: ['t', 'm'] })
    },
    {
      code: 'P04', world: 'P', name: '声母 d t n l', icon: '☂️',
      learn: [['d', '得', '左下半圆'], ['t', '特', '伞把朝上'], ['n', '讷', '一个门洞'], ['l', '勒', '一根小棍']],
      bank: listenLetters(['d', 't', 'n', 'l'], l => (l === 'n' || l === 'l') ? 'P04-b' : 'P04-a', { n: ['l', 'm'], l: ['n', 'i'], d: ['b', 't'], t: ['f', 'd'] })
    },
    {
      code: 'P05', world: 'P', name: '声母 g k h', icon: '🪑',
      learn: [['g', '哥', '像个 9 字'], ['k', '科', '一挺机枪'], ['h', '喝', '一把椅子']],
      bank: listenLetters(['g', 'k', 'h'], l => l === 'g' ? 'P05-b' : 'P05-a', { g: ['q', 'k'], k: ['h', 'g'], h: ['n', 'k'] })
    },
    {
      code: 'P06', world: 'P', name: '声母 j q x', icon: '❌',
      learn: [['j', '基', '竖弯加点'], ['q', '欺', '像个 9 字'], ['x', '希', '一个叉叉']],
      bank: listenLetters(['j', 'q', 'x'], () => 'P06-a', { q: ['g', 'j'], j: ['q', 'x'], x: ['k', 'j'] })
        .concat(listenSyllables([['jī', '鸡'], ['qī', '七'], ['xī', '西'], ['jú', '菊'], ['qù', '去'], ['xū', '虚']], (py, i) => i >= 3 ? 'P06-b' : 'P06-a'))
    },
    {
      code: 'P09', world: 'P', name: 'b d p q 不打架', icon: '🛏️',
      learn: [['b', '玻', '右下半圆'], ['d', '得', '左下半圆'], ['p', '坡', '右上半圆'], ['q', '欺', '左上半圆']],
      bank: listenLetters(['b', 'd', 'p', 'q'], l => (l === 'b' || l === 'd') ? 'P09-a' : 'P09-b', { b: ['d', 'p'], d: ['b', 'q'], p: ['q', 'b'], q: ['p', 'd'] })
    },
    {
      code: 'P10', world: 'P', name: '两拼音节', icon: '🤝',
      learn: [['b-ā', '玻，啊，八', '前音轻短'], ['m-ā', '摸，啊，妈', '后音重'], ['bā', '八', '两音相连'], ['mā', '妈', '猛一碰']],
      bank: listenSyllables([['bā', '八'], ['pā', '趴'], ['mā', '妈'], ['fā', '发'], ['dā', '搭'], ['tā', '他'], ['lā', '拉'], ['nà', '那'],
        ['gē', '哥'], ['kē', '科'], ['hē', '喝'], ['dì', '弟'], ['lù', '路'], ['hú', '湖'], ['nǐ', '你'], ['kǔ', '苦']], () => 'P10-a', 4)
    },

    /* ================= 识字林 ================= */
    {
      code: 'Z01', world: 'Z', name: '一二三到十', icon: '🔟',
      learn: '一二三四五六七八九十'.split('').map((c, i) => [c, c, String(i + 1)]),
      bank: findChar('一二三四五六七八九十'.split('').map(c => ({ c })), () => 'Z01-a')
        .concat('一二三四五六七八九十'.split('').map((c, i) => () => {
          const cs = '一二三四五六七八九十'.split('');
          return { ask: '数一数，是几？点出这个字', speak: '一共有几个？', show: row(FRUIT[i % 8], i + 1), options: opts(c, pickOthers(cs, c, 2)), answer: c, tag: 'Z01-b' };
        }))
    },
    {
      code: 'Z02', world: 'Z', name: '笔画', icon: '✏️',
      learn: [['一', '横', '横像扁担'], ['丨', '竖', '竖像柱子'], ['丿', '撇', '撇像滑梯'], ['丶', '点', '点像雨滴'], ['㇕', '横折', '先横再折']],
      bank: [['一', '横'], ['丨', '竖'], ['丿', '撇'], ['丶', '点'], ['㇕', '横折']].map(([c, n]) => () =>
        ({ ask: '听一听，点出这一笔', speak: n, options: opts(c, pickOthers(['一', '丨', '丿', '丶', '㇕'], c, 2)), answer: c, tag: n === '撇' ? 'Z02-b' : 'Z02-a' }))
    },
    {
      code: 'Z03', world: 'Z', name: '人口耳目手足', icon: '👂',
      learn: [['人', '人', '🧍'], ['口', '口', '👄'], ['耳', '耳', '👂'], ['目', '目', '👁️'], ['手', '手', '✋'], ['足', '足', '🦶']],
      bank: findChar([{ c: '人', pic: '🧍', say: '人' }, { c: '口', pic: '👄', say: '嘴巴，口' }, { c: '耳', pic: '👂', say: '耳朵，耳' },
        { c: '目', pic: '👁️', say: '眼睛，目' }, { c: '手', pic: '✋', say: '手' }, { c: '足', pic: '🦶', say: '脚，足' }],
        c => c === '目' ? 'Z03-b' : 'Z03-a', { '目': ['日', '口'] })
    },
    {
      code: 'Z04', world: 'Z', name: '日月水火山石田土', icon: '⛰️',
      learn: [['日', '日', '☀️'], ['月', '月', '🌙'], ['水', '水', '💧'], ['火', '火', '🔥'], ['山', '山', '⛰️'], ['石', '石', '🪨'], ['田', '田', '🌾'], ['土', '土', '🟫']],
      bank: findChar([{ c: '日', pic: '☀️', say: '太阳，日' }, { c: '月', pic: '🌙', say: '月亮，月' }, { c: '水', pic: '💧' }, { c: '火', pic: '🔥' },
        { c: '山', pic: '⛰️' }, { c: '石', pic: '🪨', say: '石头，石' }, { c: '田', pic: '🌾', say: '田地，田' }, { c: '土', pic: '🟫', say: '泥土，土' }],
        c => (c === '田' || c === '土' || c === '日') ? 'Z04-b' : 'Z04-a', { '田': ['日', '目'], '土': ['士', '工'], '日': ['目', '田'] })
    },
    {
      code: 'Z05', world: 'Z', name: '上下左右大小', icon: '🧭',
      learn: [['上', '上', '👆'], ['下', '下', '👇'], ['左', '左', '👈'], ['右', '右', '👉'], ['大', '大', '🐘'], ['小', '小', '🐭'], ['多', '多', '🍬🍬🍬'], ['少', '少', '🍬']],
      bank: findChar([{ c: '上', pic: '👆' }, { c: '下', pic: '👇' }, { c: '左', pic: '👈' }, { c: '右', pic: '👉' },
        { c: '大', pic: '🐘', say: '大象的大' }, { c: '小', pic: '🐭', say: '小老鼠的小' }, { c: '多', pic: '🍬🍬🍬🍬' }, { c: '少', pic: '🍬' }],
        c => (c === '左' || c === '右') ? 'Z05-b' : 'Z05-a', { '左': ['右', '在'], '右': ['左', '石'] })
    },

    /* ================= 数字城 ================= */
    {
      code: 'S01', world: 'S', name: '数一数', icon: '🍎',
      learn: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [String(n), String(n), row('🍎', n)]),
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const n = rand(1, 10), e = ANIMAL[rand(0, 7)];
        return { ask: '数一数，有几个？', speak: '点着数一数，一共有几个？', show: row(e, n), options: opts(String(n), pickOthers(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].filter(x => Math.abs(x - n) <= 3), String(n), 2)), answer: String(n), tag: 'S01-a' };
      }).concat(Array.from({ length: 4 }, () => () => {
        const n = rand(1, 10);
        return { ask: '听一听，点出这个数', speak: String(n), options: opts(String(n), pickOthers(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], String(n), 2)), answer: String(n), tag: 'S01-b' };
      }))
    },
    {
      code: 'S02', world: 'S', name: '写数字', icon: '✍️', game: 'trace',
      learn: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [String(n), String(n), ['铅笔', '铅笔', '小鸭子', '耳朵', '小旗子', '秤钩', '哨子', '镰刀', '葫芦', '勺子'][n]]),
      bank: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => () => ({ trace: 'digit:' + n, ask: `用手指描一描数字 ${n}`, speak: `描一描，${n}`, tag: (n === 6 || n === 9) ? 'S02-a' : 'S02-b' }))
    },
    {
      code: 'S03', world: 'S', name: '比大小', icon: '🐊',
      learn: [['>', '大于', '5 > 3'], ['<', '小于', '2 < 4'], ['=', '等于', '3 = 3']],
      bank: Array.from({ length: 8 }, () => () => {
        const a = rand(1, 10), b = Math.random() < .2 ? a : rand(1, 10);
        const ans = a > b ? '>' : a < b ? '<' : '=';
        return { ask: '鳄鱼嘴朝着大的数', speak: `${a} 和 ${b}，中间填什么？`, show: `${a} ○ ${b}`, options: ['>', '<', '='], answer: ans, tag: 'S03-a' };
      }).concat(Array.from({ length: 4 }, () => () => {
        let a = rand(1, 6), b = rand(1, 6); if (a === b) b = a + 1;
        const e = FRUIT[rand(0, 7)];
        return { ask: '哪一边多？', speak: '哪一边多？', options: shuffle([row(e, a), row(e, b)]), answer: row(e, Math.max(a, b)), tag: 'S03-b', wide: true };
      }))
    },
    {
      code: 'S04', world: 'S', name: '分与合', icon: '🧩',
      learn: [['5', '5 可以分成 2 和 3', '2 + 3'], ['5', '5 也可以分成 1 和 4', '1 + 4'], ['4', '4 可以分成 2 和 2', '2 + 2']],
      bank: Array.from({ length: 10 }, () => () => {
        const t = rand(3, 10), a = rand(1, t - 1), b = t - a;
        return { ask: `${t} 分成 ${a} 和几？`, speak: `${t} 可以分成 ${a} 和几？`, show: `<span class="dots">${row('●', a)}</span> <span class="dots q">${row('○', b)}</span>`, options: opts(String(b), pickOthers(['1', '2', '3', '4', '5', '6', '7', '8', '9'], String(b), 2)), answer: String(b), tag: 'S04-a' };
      })
    },
    {
      code: 'S05', world: 'S', name: '加法', icon: '➕',
      learn: [['2 + 3', '2 加 3 等于 5', '🍎🍎 + 🍎🍎🍎'], ['4 + 1', '4 加 1 等于 5', '🐟🐟🐟🐟 + 🐟']],
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const a = rand(1, 6), b = rand(1, Math.min(4, 10 - a)), e = FRUIT[rand(0, 7)];
        return { ask: `${a} + ${b} = ?`, speak: `${a} 加 ${b} 等于几？`, show: i < 5 ? `${row(e, a)} ➕ ${row(e, b)}` : `${a} + ${b}`, options: opts(String(a + b), pickOthers(['2', '3', '4', '5', '6', '7', '8', '9', '10'], String(a + b), 2)), answer: String(a + b), tag: i < 5 ? 'S05-a' : 'S05-b' };
      })
    },
    {
      code: 'S06', world: 'S', name: '减法', icon: '➖',
      learn: [['5 − 2', '5 减 2 等于 3', '🍎🍎🍎🍎🍎 吃掉 🍎🍎'], ['4 − 1', '4 减 1 等于 3', '🐦🐦🐦🐦 飞走 🐦']],
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const a = rand(3, 10), b = rand(1, a - 1), e = ANIMAL[rand(0, 7)];
        return { ask: `${a} − ${b} = ?`, speak: `${a} 减 ${b} 等于几？`, show: i < 5 ? `${row(e, a - b)}<s>${row(e, b)}</s>` : `${a} − ${b}`, options: opts(String(a - b), pickOthers(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], String(a - b), 2)), answer: String(a - b), tag: i < 5 ? 'S06-a' : 'S06-b' };
      })
    },

    /* ================= 画画园 ================= */
    {
      code: 'H01', world: 'H', name: '画线条', icon: '〰️', game: 'trace',
      learn: [['—', '直线', '像小路'], ['〰', '曲线', '像波浪'], ['⋀⋀', '折线', '像山峰'], ['🌀', '螺旋', '像蜗牛']],
      bank: ['straight', 'wave', 'zigzag', 'spiral', 'loop', 'wave', 'zigzag', 'straight'].map(t => () => ({ trace: 'line:' + t, ask: '用手指从绿点开始描', speak: '从绿色的点开始，慢慢描', tag: 'H01-a' }))
    },
    {
      code: 'H02', world: 'H', name: '画形状', icon: '🔺', game: 'trace',
      learn: [['○', '圆形', '没有角'], ['△', '三角形', '三个角'], ['□', '正方形', '四边一样长'], ['▭', '长方形', '两长两短']],
      bank: ['circle', 'triangle', 'square', 'rect', 'circle', 'triangle'].map(t => () => ({ trace: 'shape:' + t, ask: '从绿点出发，回到绿点', speak: { circle: '描一个圆形', triangle: '描一个三角形', square: '描一个正方形', rect: '描一个长方形' }[t], tag: 'H02-a' }))
    },
    {
      code: 'H03', world: 'H', name: '点点连线', icon: '🏠', game: 'trace',
      learn: [['·→·', '找起点', '先找绿点'], ['🏠', '连一连', '点对点连起来']],
      bank: ['line', 'corner', 'square', 'triangle', 'zig', 'house', 'arrow', 'star'].map(t => () => ({ trace: 'dots:' + t, ask: '照着虚线，把点连起来', speak: '从绿点开始，把点连起来', tag: 'H03-a' }))
    }
  ];

  const WORLDS = {
    P: { name: '拼音岛', icon: '🏝️', game: 'defense', color: '#3b82f6', bg: 'linear-gradient(#bfe3ff,#e8f6ff)' },
    Z: { name: '识字林', icon: '🌳', game: 'balloon', color: '#22a55b', bg: 'linear-gradient(#c8f0d4,#f1fff4)' },
    S: { name: '数字城', icon: '🏰', game: 'train', color: '#f08a24', bg: 'linear-gradient(#ffe0bd,#fff6ea)' },
    H: { name: '画画园', icon: '🎨', game: 'trace', color: '#9b5de5', bg: 'linear-gradient(#e7d7fb,#faf5ff)' }
  };

  /* 弱项名称，从打印卡数据里取 */
  const TAGS = {};
  (window.POINTS || []).forEach(p => Object.assign(TAGS, p.weak));

  window.LEARN = { LEVELS, WORLDS, TAGS, SND, shuffle };
})();

/*
 * 学习机关卡数据
 * 每个区分三段：warm 热身（已经会的）/ now 大班冲刺（跟上卷子）/ next 一年级预备
 *
 * 每关 = learn 学一学（[大字, 念的话, 小提示]）+ bank 题库（函数数组，每次调用生成一道题）
 * 选择题：{ ask, speak, show, options, answer, py, tag }
 * 键盘题：{ ask, speak, show, answer, input: 'pad', tag }        进阶数学都用键盘，不能靠猜
 * 描一描：{ trace: 'letter:b' | 'digit:6' | 'line:wave' | 'shape:circle' | 'dots:house', tag }
 * 关卡可选：game（默认用所在区的玩法）、speed（守卫战小怪兽走多久，毫秒）、count（每局题数）
 *
 * 平板念单个拼音字母会念成英文，所以拼音都用同音汉字来念。
 */
(function () {
  const SND = {
    a: '啊', o: '喔', e: '鹅', i: '衣', u: '乌', 'ü': '迂',
    b: '玻', p: '坡', m: '摸', f: '佛', d: '得', t: '特', n: '讷', l: '勒',
    g: '哥', k: '科', h: '喝', j: '基', q: '欺', x: '希',
    zh: '知', ch: '吃', sh: '诗', r: '日', z: '资', c: '刺', s: '丝'
  };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOthers = (pool, answer, n) => shuffle(pool.filter(x => x !== answer)).slice(0, n);
  const opts = (answer, others) => shuffle([answer, ...others]);
  const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const any = a => a[rand(0, a.length - 1)];
  const FRUIT = ['🍎', '🍓', '🍊', '🍌', '🍇', '🍑', '🍐', '🍉'];
  const ANIMAL = ['🐟', '🐤', '🐸', '🐶', '🐱', '🐰', '🐼', '🐞'];
  const row = (e, n) => Array(n).fill(e).join('');
  const M = s => s.replace(/-/g, '−');                       // 显示用减号
  const SAYOP = s => s.replace(/\+/g, ' 加 ').replace(/[-−]/g, ' 减 ').replace(/=/g, ' 等于 ').replace(/□/g, '方框').replace(/\?/g, '几');
  const BOX = '<span class="box">□</span>';
  const numsAround = (ans, lo, hi) => { const pool = []; for (let v = Math.max(lo, ans - 3); v <= Math.min(hi, ans + 3); v++) pool.push(String(v)); return pool; };

  /* ---------- 拼音题 ---------- */
  function listenLetters(letters, tagOf, confuse) {
    return letters.map(l => () => {
      const pool = (confuse && confuse[l]) ? confuse[l] : letters;
      const n = Math.min(3, pool.filter(x => x !== l).length);
      return { ask: '听一听，点出这个音', speak: `${SND[l]}，${SND[l]}`, reveal: SND[l], options: opts(l, pickOthers(pool, l, n)), answer: l, py: true, tag: tagOf(l) };
    });
  }
  /* 听音节：groups 每组 4 个容易混的音节 [拼音, 发音汉字]；answers 只出哪些（默认全部） */
  function listenGroups(groups, tagOf, onlyIf) {
    const out = [];
    groups.forEach(g => g.forEach(([py, ch]) => {
      if (onlyIf && !onlyIf(py)) return;
      out.push(() => ({ ask: '听一听，点出这个音', speak: `${ch}，${ch}`, reveal: ch, options: shuffle(g.map(x => x[0])), answer: py, py: true, tag: tagOf(py) }));
    }));
    return out;
  }
  function findChar(items, tagOf, confuse, n) {
    return items.map(it => () => {
      const pool = (confuse && confuse[it.c]) || items.map(x => x.c);
      return { ask: it.ask || '听一听，点出这个字', speak: it.say || it.c, reveal: it.say || it.c, show: it.pic, options: opts(it.c, pickOthers(pool, it.c, Math.min(n || 2, pool.length - 1))), answer: it.c, tag: tagOf(it.c) };
    });
  }

  /* ---------- 算式工具：所有中间结果都在 0–10 ---------- */
  function chain(ops, lo, hi, minB) {     // ops 如 '+-'，返回 [a, b, c..., 结果]
    for (let k = 0; k < 500; k++) {
      const nums = [rand(lo, hi)]; let v = nums[0], ok = true;
      for (const op of ops) { const b = rand(op === '-' ? 1 : (minB || 0), 9); v = op === '+' ? v + b : v - b; nums.push(b); if (v < 0 || v > 10) { ok = false; break; } }
      if (ok) return nums.concat(v);
    }
    return null;
  }
  const show3 = (n, ops) => M(`${n[0]} ${ops[0]} ${n[1]}${ops[1] ? ` ${ops[1]} ${n[2]}` : ''}`);
  function exprFor(v) {                    // 一个结果等于 v 的随机算式
    const forms = ['+', '-', '+-', '-+', '++', '--'];
    for (let k = 0; k < 200; k++) {
      const ops = any(forms), n = chain(ops, 0, 10);
      if (n && n[n.length - 1] === v) return { e: show3(n, ops), v };
    }
    return { e: `${v} + 0`, v };
  }
  /* 分解树 */
  const tree = (t, l, r) => `<div class="tree"><b>${t}</b><i>${l}</i><i>${r}</i></div>`;
  const tree2 = (t, a, x, b, c) => `<div class="tree t2"><b>${t}</b><i>${a}</i><i>${x}</i><i class="s">${b}</i><i class="s">${c}</i></div>`;
  const Q = '<em>?</em>';

  /* 钟表 */
  function clockSVG(h, m) {
    const ang = (deg, len) => { const r = (deg - 90) * Math.PI / 180; return [100 + len * Math.cos(r), 100 + len * Math.sin(r)]; };
    const [hx, hy] = ang(((h % 12) + m / 60) * 30, 46), [mx, my] = ang(m * 6, 70);
    let nums = ''; for (let i = 1; i <= 12; i++) { const [x, y] = ang(i * 30, 80); nums += `<text x="${x}" y="${y + 7}" text-anchor="middle" font-size="20" font-weight="700" fill="#3a2e3d">${i}</text>`; }
    return `<svg class="clock" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" fill="#fff" stroke="#f08a24" stroke-width="7"/>${nums}
      <line x1="100" y1="100" x2="${hx}" y2="${hy}" stroke="#3a2e3d" stroke-width="9" stroke-linecap="round"/>
      <line x1="100" y1="100" x2="${mx}" y2="${my}" stroke="#ef5b5b" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="100" r="7" fill="#3a2e3d"/></svg>`;
  }
  const timeLabel = (h, m) => m ? `${h}时半` : `${h}时`;

  /* 应用题故事（emoji 代替图片） */
  const STORIES = [
    { ops: '-+', pic: '🍑', t: (a, b, c) => `🧺 里有 ${a} 个🍑，🐷 拿走了 ${b} 个，🐵 又拿来 ${c} 个，🧺 里现在有几个🍑？` },
    { ops: '+-', pic: '🐸', t: (a, b, c) => `荷叶上有 ${a} 只🐸，又游来了 ${b} 只，过了一会儿又游走了 ${c} 只，荷叶上还剩几只？` },
    { ops: '++', pic: '🍭', t: (a, b, c) => `小明有 ${a} 根🍭，妈妈给他 ${b} 根，爸爸又给他 ${c} 根，小明现在有几根？` },
    { ops: '--', pic: '🐠', t: (a, b, c) => `奶奶买了 ${a} 条🐠，被🐱吃掉 ${b} 条，又送走 ${c} 条，还剩几条？` },
    { ops: '++', pic: '🚗', t: (a, b, c) => `停车场里有 ${a} 辆🚗，开来了 ${b} 辆，又开来了 ${c} 辆，现在一共有几辆？` },
    { ops: '-+', pic: '🐦', t: (a, b, c) => `树上有 ${a} 只🐦，飞走了 ${b} 只，又飞来了 ${c} 只，树上现在有几只？` },
    { ops: '+-', pic: '🎈', t: (a, b, c) => `小红有 ${a} 个🎈，又买了 ${b} 个，飞走了 ${c} 个，还剩几个？` },
    { ops: '--', pic: '🍰', t: (a, b, c) => `桌上有 ${a} 块🍰，弟弟吃了 ${b} 块，妹妹吃了 ${c} 块，还剩几块？` }
  ];

  const LEVELS = [
    /* ======================= 拼音岛 ======================= */
    { code: 'P01', world: 'P', stage: 'warm', name: '单韵母', icon: '🐓',
      learn: [['a', '啊', '张大嘴巴'], ['o', '喔', '圆圆嘴巴'], ['e', '鹅', '扁扁嘴巴'], ['i', '衣', '牙齿对齐'], ['u', '乌', '嘴巴突出'], ['ü', '迂', '鱼儿吐泡']],
      bank: listenLetters(['a', 'o', 'e', 'i', 'u', 'ü'], l => l === 'ü' ? 'P01-b' : 'P01-a', { 'ü': ['u', 'i', 'e'], u: ['ü', 'o', 'a'] }) },
    { code: 'P02', world: 'P', stage: 'warm', name: '声调四声', icon: '🎵',
      learn: [['mā', '妈', '一声平'], ['má', '麻', '二声扬'], ['mǎ', '马', '三声拐弯'], ['mà', '骂', '四声降']],
      bank: listenGroups([[['mā', '妈'], ['má', '麻'], ['mǎ', '马'], ['mà', '骂']], [['bā', '八'], ['bá', '拔'], ['bǎ', '把'], ['bà', '爸']],
        [['yī', '衣'], ['yí', '姨'], ['yǐ', '椅'], ['yì', '意']], [['wū', '乌'], ['wú', '无'], ['wǔ', '五'], ['wù', '雾']]],
        py => /[áǎíǐúǔ]/.test(py) ? 'P02-b' : 'P02-a') },
    { code: 'P03', world: 'P', stage: 'warm', name: '声母 b p m f', icon: '📻',
      learn: [['b', '玻', '右下半圆'], ['p', '坡', '右上半圆'], ['m', '摸', '两个门洞'], ['f', '佛', '一根拐棍']],
      bank: listenLetters(['b', 'p', 'm', 'f'], l => (l === 'b' || l === 'p') ? 'P03-b' : 'P03-a', { b: ['p', 'd', 'q'], p: ['b', 'q', 'd'], m: ['n', 'f', 'h'], f: ['t', 'm', 'l'] }) },
    { code: 'P04', world: 'P', stage: 'warm', name: '声母 d t n l', icon: '☂️',
      learn: [['d', '得', '左下半圆'], ['t', '特', '伞把朝上'], ['n', '讷', '一个门洞'], ['l', '勒', '一根小棍']],
      bank: listenLetters(['d', 't', 'n', 'l'], l => (l === 'n' || l === 'l') ? 'P04-b' : 'P04-a', { n: ['l', 'm', 'h'], l: ['n', 'i', 't'], d: ['b', 't', 'q'], t: ['f', 'd', 'l'] }) },
    { code: 'P05', world: 'P', stage: 'warm', name: '声母 g k h', icon: '🪑',
      learn: [['g', '哥', '像个 9 字'], ['k', '科', '一挺机枪'], ['h', '喝', '一把椅子']],
      bank: listenLetters(['g', 'k', 'h'], l => l === 'g' ? 'P05-b' : 'P05-a', { g: ['q', 'k', 'h'], k: ['h', 'g', 'x'], h: ['n', 'k', 'f'] }) },
    { code: 'P06', world: 'P', stage: 'warm', name: '声母 j q x', icon: '❌',
      learn: [['j', '基', '竖弯加点'], ['q', '欺', '像个 9 字'], ['x', '希', '一个叉叉']],
      bank: listenLetters(['j', 'q', 'x'], () => 'P06-a', { q: ['g', 'j', 'p'], j: ['q', 'x', 'i'], x: ['k', 'j', 'q'] })
        .concat(listenGroups([[['jī', '鸡'], ['qī', '七'], ['xī', '西'], ['jú', '菊']], [['qù', '去'], ['xū', '虚'], ['jú', '菊'], ['qī', '七']]], py => /[úùū]/.test(py) ? 'P06-b' : 'P06-a')) },
    { code: 'P09', world: 'P', stage: 'warm', name: 'b d p q 不打架', icon: '🛏️',
      learn: [['b', '玻', '右下半圆'], ['d', '得', '左下半圆'], ['p', '坡', '右上半圆'], ['q', '欺', '左上半圆']],
      bank: listenLetters(['b', 'd', 'p', 'q'], l => (l === 'b' || l === 'd') ? 'P09-a' : 'P09-b', { b: ['d', 'p', 'q'], d: ['b', 'q', 'p'], p: ['q', 'b', 'd'], q: ['p', 'd', 'b'] }) },
    { code: 'P10', world: 'P', stage: 'warm', name: '两拼音节', icon: '🤝',
      learn: [['b-ā', '玻，啊，八', '前音轻短'], ['m-ā', '摸，啊，妈', '后音重'], ['bā', '八', '两音相连'], ['mā', '妈', '猛一碰']],
      bank: listenGroups([[['bā', '八'], ['pā', '趴'], ['mā', '妈'], ['fā', '发']], [['dā', '搭'], ['tā', '他'], ['lā', '拉'], ['nà', '那']],
        [['gē', '哥'], ['kē', '科'], ['hē', '喝'], ['dì', '弟']], [['lù', '路'], ['hú', '湖'], ['nǐ', '你'], ['kǔ', '苦']]], () => 'P10-a') },

    { code: 'P07', world: 'P', stage: 'now', name: '翘舌音 zh ch sh r', icon: '👅', speed: 13000,
      learn: [['zh', '知', '翘起舌头'], ['ch', '吃', '翘舌送气'], ['sh', '诗', '翘舌吹风'], ['r', '日', '翘舌发声']],
      bank: listenLetters(['zh', 'ch', 'sh', 'r'], () => 'P07-a', { zh: ['z', 'ch', 'j'], ch: ['c', 'sh', 'q'], sh: ['s', 'zh', 'x'], r: ['l', 'sh', 'n'] }) },
    { code: 'P08', world: 'P', stage: 'now', name: '平舌音 z c s', icon: '🦷', speed: 13000,
      learn: [['z', '资', '舌尖抵门牙'], ['c', '刺', '舌尖送气'], ['s', '丝', '舌尖吹风'], ['zh-z', '知，资', '翘舌和平舌']],
      bank: listenLetters(['z', 'c', 's'], () => 'P08-a', { z: ['zh', 'c', 's'], c: ['ch', 'z', 'q'], s: ['sh', 'c', 'x'] })
        .concat(listenGroups([[['zhī', '知'], ['zī', '资'], ['chī', '吃'], ['cì', '刺']], [['shī', '诗'], ['sī', '丝'], ['zhī', '知'], ['sì', '四']]], () => 'P08-b')) },
    { code: 'P11', world: 'P', stage: 'now', name: '整体认读音节', icon: '🧩', speed: 13000,
      learn: [['zhi chi shi ri', '知，吃，诗，日', '直接读'], ['zi ci si', '资，刺，丝', '不用拼'], ['yi wu yu', '衣，乌，鱼', '整体认读'], ['ye yue yuan', '叶，月，圆', ''], ['yin yun ying', '音，云，鹰', '']],
      bank: listenGroups([[['zhi', '知'], ['chi', '吃'], ['shi', '诗'], ['ri', '日']], [['zi', '资'], ['ci', '刺'], ['si', '丝'], ['shi', '诗']],
        [['yi', '衣'], ['wu', '乌'], ['yu', '鱼'], ['ye', '叶']], [['yue', '月'], ['yuan', '圆'], ['yun', '云'], ['yin', '音']], [['ying', '鹰'], ['yin', '音'], ['yun', '云'], ['yu', '鱼']]], () => 'P11-a') },
    { code: 'P12', world: 'P', stage: 'now', name: '复韵母 ai ei ui ao ou iu', icon: '🌈', speed: 13000,
      learn: [['ai', '爱', '先 a 后 i'], ['ei', '诶', '先 e 后 i'], ['ui', '威', 'u 加 i'], ['ao', '奥', '先 a 后 o'], ['ou', '欧', '先 o 后 u'], ['iu', '优', 'i 加 u']],
      bank: listenGroups([[['lái', '来'], ['léi', '雷'], ['láo', '劳'], ['lóu', '楼']], [['hǎo', '好'], ['hǒu', '吼'], ['hǎi', '海'], ['hēi', '黑']],
        [['guì', '贵'], ['gòu', '够'], ['gài', '盖'], ['gāo', '高']], [['liù', '六'], ['lèi', '累'], ['lài', '赖'], ['lòu', '漏']],
        [['duì', '对'], ['dōu', '都'], ['dài', '带'], ['dào', '到']]], py => /ui|iu|uì|iù/.test(py.normalize('NFD').replace(/[̀-ͯ]/g, '')) ? 'P12-b' : 'P12-a') },
    { code: 'P13', world: 'P', stage: 'now', name: '复韵母 ie üe er', icon: '🍃', speed: 13000,
      learn: [['ie', '耶', '先 i 后 e'], ['üe', '约', '先 ü 后 e'], ['er', '儿', '卷起舌头']],
      bank: listenGroups([[['xiè', '谢'], ['xué', '学'], ['jiě', '姐'], ['jué', '觉']], [['yè', '叶'], ['yuè', '月'], ['ér', '儿'], ['èr', '二']], [['qié', '茄'], ['què', '雀'], ['liè', '猎'], ['lüè', '略']]], () => 'P13-a') },
    { code: 'P14', world: 'P', stage: 'now', name: '前鼻韵母 an en in un ün', icon: '👃', speed: 13000,
      learn: [['an', '安', '舌尖顶上牙'], ['en', '恩', '前鼻音'], ['in', '因', ''], ['un', '温', ''], ['ün', '晕', '']],
      bank: listenGroups([[['shān', '山'], ['shāng', '伤'], ['mén', '门'], ['méng', '萌']], [['xīn', '心'], ['xīng', '星'], ['chūn', '春'], ['chōng', '冲']],
        [['yún', '云'], ['yíng', '赢'], ['fàn', '饭'], ['fàng', '放']], [['bīn', '宾'], ['bīng', '冰'], ['fēn', '分'], ['fēng', '风']]], () => 'P14-a', py => !/ng$/.test(py)) },
    { code: 'P15', world: 'P', stage: 'now', name: '后鼻韵母 ang eng ing ong', icon: '🔔', speed: 13000,
      learn: [['ang', '昂', '舌根往后缩'], ['eng', '鞥', '后鼻音'], ['ing', '英', ''], ['ong', '翁', '']],
      bank: listenGroups([[['shān', '山'], ['shāng', '伤'], ['mén', '门'], ['méng', '萌']], [['xīn', '心'], ['xīng', '星'], ['chūn', '春'], ['chōng', '冲']],
        [['yún', '云'], ['yíng', '赢'], ['fàn', '饭'], ['fàng', '放']], [['bīn', '宾'], ['bīng', '冰'], ['fēn', '分'], ['fēng', '风']], [['táng', '糖'], ['tán', '谈'], ['hóng', '红'], ['dēng', '灯']]], () => 'P15-a', py => /ng$/.test(py)) },
    { code: 'P17', world: 'P', stage: 'now', name: '三拼音节', icon: '🔗', speed: 13000,
      learn: [['h-u-ā', '喝，乌，啊，花', '声介合母三碰'], ['g-u-ā', '哥，乌，啊，瓜', ''], ['x-i-ǎo', '希，衣，袄，小', ''], ['huā', '花', '连起来读']],
      bank: listenGroups([[['huā', '花'], ['hā', '哈'], ['guā', '瓜'], ['kuā', '夸']], [['xiǎo', '小'], ['jiǎo', '脚'], ['niǎo', '鸟'], ['xǎo', '']].filter(x => x[1]),
        [['jiā', '家'], ['xiā', '虾'], ['qià', '恰'], ['jā', '']].filter(x => x[1]), [['kuài', '快'], ['guài', '怪'], ['huài', '坏'], ['kài', '']].filter(x => x[1]),
        [['guāng', '光'], ['huáng', '黄'], ['shuǐ', '水'], ['shuō', '说']]], () => 'P17-a') },

    { code: 'P18', world: 'P', stage: 'next', name: '读拼音找图', icon: '🐱', speed: 22000,
      learn: [['māo', '猫', '🐱'], ['gǒu', '狗', '🐶'], ['yú', '鱼', '🐟'], ['niǎo', '鸟', '🐦'], ['huā', '花', '🌸'], ['chuán', '船', '⛵']],
      bank: [['māo', '猫', '🐱'], ['gǒu', '狗', '🐶'], ['yú', '鱼', '🐟'], ['niǎo', '鸟', '🐦'], ['mǎ', '马', '🐴'], ['niú', '牛', '🐮'], ['yáng', '羊', '🐑'], ['huā', '花', '🌸'],
        ['shù', '树', '🌳'], ['chē', '车', '🚗'], ['chuán', '船', '⛵'], ['xīng', '星', '⭐'], ['yuè', '月', '🌙'], ['yǔ', '雨', '🌧️'], ['huǒ', '火', '🔥'], ['shuǐ', '水', '💧']].map((it, i, all) => () =>
        ({ ask: '自己读一读拼音，它是什么？', speak: '自己读一读拼音，找到它', reveal: it[1], show: `<span class="py big">${it[0]}</span>`, options: opts(it[2], pickOthers(all.map(x => x[2]), it[2], 2)), answer: it[2], tag: 'P18-a' })) },
    { code: 'P19', world: 'P', stage: 'next', name: '读词语', icon: '🍎', speed: 22000,
      learn: [['píng guǒ', '苹果', '🍎'], ['xióng māo', '熊猫', '🐼'], ['fēi jī', '飞机', '✈️'], ['tài yáng', '太阳', '☀️']],
      bank: [['píng guǒ', '苹果', '🍎'], ['xiāng jiāo', '香蕉', '🍌'], ['xióng māo', '熊猫', '🐼'], ['fēi jī', '飞机', '✈️'], ['tài yáng', '太阳', '☀️'], ['bái yún', '白云', '☁️'],
        ['dà xiàng', '大象', '🐘'], ['huǒ chē', '火车', '🚂'], ['xī guā', '西瓜', '🍉'], ['cǎo méi', '草莓', '🍓'], ['hú dié', '蝴蝶', '🦋'], ['tù zi', '兔子', '🐰']].map((it, i, all) => () =>
        ({ ask: '自己读一读，这个词是什么？', speak: '自己读一读，找到这个词', reveal: it[1], show: `<span class="py big">${it[0]}</span>`, options: opts(it[2], pickOthers(all.map(x => x[2]), it[2], 2)), answer: it[2], tag: 'P19-a' })) },
    { code: 'P20', world: 'P', stage: 'next', name: '声调标在哪', icon: '🎯', speed: 18000,
      learn: [['hǎo', '有 a 不放过', '标在 a 上'], ['duō', '没 a 找 o e', '标在 o 上'], ['duì', 'i u 并列标在后', '标在 i 上'], ['liù', 'i u 并列标在后', '标在 u 上']],
      bank: [['hǎo', 'haǒ', '好'], ['duì', 'dùi', '对'], ['liù', 'lìu', '六'], ['xiè', 'xìe', '谢'], ['guā', 'gūa', '瓜'], ['māo', 'maō', '猫'], ['lèi', 'leì', '累'], ['yuè', 'yùe', '月'],
        ['shuǐ', 'shǔi', '水'], ['qiú', 'qíu', '球'], ['tóu', 'toú', '头'], ['huā', 'hūa', '花']].map(it => () =>
        ({ ask: `「${it[2]}」的声调标对了吗？点标对的那个`, speak: `${it[2]}，声调标在哪里？`, reveal: it[2], options: shuffle([it[0], it[1]]), answer: it[0], py: true, tag: 'P20-a' })) },

    /* ======================= 识字林 ======================= */
    { code: 'Z01', world: 'Z', stage: 'warm', name: '一二三到十', icon: '🔟',
      learn: '一二三四五六七八九十'.split('').map((c, i) => [c, c, String(i + 1)]),
      bank: findChar('一二三四五六七八九十'.split('').map(c => ({ c })), () => 'Z01-a', null, 3)
        .concat('一二三四五六七八九十'.split('').map((c, i) => () => {
          const cs = '一二三四五六七八九十'.split('');
          return { ask: '数一数，是几？点出这个字', speak: '一共有几个？', show: row(FRUIT[i % 8], i + 1), options: opts(c, pickOthers(cs, c, 3)), answer: c, tag: 'Z01-b' };
        })) },
    { code: 'Z02', world: 'Z', stage: 'warm', name: '笔画', icon: '✏️',
      learn: [['一', '横', '横像扁担'], ['丨', '竖', '竖像柱子'], ['丿', '撇', '撇像滑梯'], ['丶', '点', '点像雨滴'], ['㇕', '横折', '先横再折']],
      bank: [['一', '横'], ['丨', '竖'], ['丿', '撇'], ['丶', '点'], ['㇕', '横折'], ['㇏', '捺']].map(([c, n]) => () =>
        ({ ask: '听一听，点出这一笔', speak: n, options: opts(c, pickOthers(['一', '丨', '丿', '丶', '㇕', '㇏'], c, 3)), answer: c, tag: n === '撇' ? 'Z02-b' : 'Z02-a' })) },
    { code: 'Z03', world: 'Z', stage: 'warm', name: '人口耳目手足', icon: '👂',
      learn: [['人', '人', '🧍'], ['口', '口', '👄'], ['耳', '耳', '👂'], ['目', '目', '👁️'], ['手', '手', '✋'], ['足', '足', '🦶']],
      bank: findChar([{ c: '人', pic: '🧍', say: '人' }, { c: '口', pic: '👄', say: '嘴巴，口' }, { c: '耳', pic: '👂', say: '耳朵，耳' },
        { c: '目', pic: '👁️', say: '眼睛，目' }, { c: '手', pic: '✋', say: '手' }, { c: '足', pic: '🦶', say: '脚，足' }], c => c === '目' ? 'Z03-b' : 'Z03-a', { '目': ['日', '口', '耳'] }, 3) },
    { code: 'Z04', world: 'Z', stage: 'warm', name: '日月水火山石田土', icon: '⛰️',
      learn: [['日', '日', '☀️'], ['月', '月', '🌙'], ['水', '水', '💧'], ['火', '火', '🔥'], ['山', '山', '⛰️'], ['石', '石', '🪨'], ['田', '田', '🌾'], ['土', '土', '🟫']],
      bank: findChar([{ c: '日', pic: '☀️', say: '太阳，日' }, { c: '月', pic: '🌙', say: '月亮，月' }, { c: '水', pic: '💧' }, { c: '火', pic: '🔥' },
        { c: '山', pic: '⛰️' }, { c: '石', pic: '🪨', say: '石头，石' }, { c: '田', pic: '🌾', say: '田地，田' }, { c: '土', pic: '🟫', say: '泥土，土' }],
        c => (c === '田' || c === '土' || c === '日') ? 'Z04-b' : 'Z04-a', { '田': ['日', '目', '由'], '土': ['士', '工', '上'], '日': ['目', '田', '白'] }, 3) },
    { code: 'Z05', world: 'Z', stage: 'warm', name: '上下左右大小', icon: '🧭',
      learn: [['上', '上', '👆'], ['下', '下', '👇'], ['左', '左', '👈'], ['右', '右', '👉'], ['大', '大', '🐘'], ['小', '小', '🐭'], ['多', '多', '🍬🍬🍬'], ['少', '少', '🍬']],
      bank: findChar([{ c: '上', pic: '👆' }, { c: '下', pic: '👇' }, { c: '左', pic: '👈' }, { c: '右', pic: '👉' },
        { c: '大', pic: '🐘', say: '大象的大' }, { c: '小', pic: '🐭', say: '小老鼠的小' }, { c: '多', pic: '🍬🍬🍬🍬' }, { c: '少', pic: '🍬' }],
        c => (c === '左' || c === '右') ? 'Z05-b' : 'Z05-a', { '左': ['右', '在', '石'], '右': ['左', '石', '有'] }, 3) },

    { code: 'Z06', world: 'Z', stage: 'now', name: '家人', icon: '👨‍👩‍👧',
      learn: [['爸', '爸爸', '👨'], ['妈', '妈妈', '👩'], ['爷', '爷爷', '👴'], ['奶', '奶奶', '👵'], ['哥', '哥哥', '👦'], ['姐', '姐姐', '👧'], ['弟', '弟弟', '👶'], ['妹', '妹妹', '🎀']],
      bank: findChar([{ c: '爸', say: '爸爸的爸', pic: '👨' }, { c: '妈', say: '妈妈的妈', pic: '👩' }, { c: '爷', say: '爷爷的爷', pic: '👴' }, { c: '奶', say: '奶奶的奶', pic: '👵' },
        { c: '哥', say: '哥哥的哥' }, { c: '姐', say: '姐姐的姐' }, { c: '弟', say: '弟弟的弟' }, { c: '妹', say: '妹妹的妹' }], () => 'Z06-a', null, 3) },
    { code: 'Z07', world: 'Z', stage: 'now', name: '动物', icon: '🐮',
      learn: [['牛', '牛', '🐮'], ['羊', '羊', '🐑'], ['马', '马', '🐴'], ['鸟', '鸟', '🐦'], ['鱼', '鱼', '🐟'], ['虫', '虫', '🐛'], ['猫', '猫', '🐱'], ['狗', '狗', '🐶']],
      bank: findChar([{ c: '牛', pic: '🐮' }, { c: '羊', pic: '🐑' }, { c: '马', pic: '🐴' }, { c: '鸟', pic: '🐦' }, { c: '鱼', pic: '🐟' }, { c: '虫', pic: '🐛' }, { c: '猫', pic: '🐱' }, { c: '狗', pic: '🐶' }],
        () => 'Z07-a', { '鸟': ['马', '乌', '鱼'], '牛': ['午', '羊', '生'] }, 3) },
    { code: 'Z08', world: 'Z', stage: 'now', name: '颜色和天气', icon: '🌦️',
      learn: [['红', '红色', '🟥'], ['黄', '黄色', '🟨'], ['蓝', '蓝色', '🟦'], ['白', '白色', '⬜'], ['天', '天空', '🌤️'], ['云', '白云', '☁️'], ['雨', '下雨', '🌧️'], ['风', '刮风', '🌬️']],
      bank: findChar([{ c: '红', pic: '🟥', say: '红色的红' }, { c: '黄', pic: '🟨', say: '黄色的黄' }, { c: '蓝', pic: '🟦', say: '蓝色的蓝' }, { c: '白', pic: '⬜', say: '白色的白' },
        { c: '天', pic: '🌤️', say: '天空的天' }, { c: '云', pic: '☁️', say: '白云的云' }, { c: '雨', pic: '🌧️', say: '下雨的雨' }, { c: '风', pic: '🌬️', say: '刮风的风' }], () => 'Z08-a', { '白': ['日', '百', '自'], '天': ['大', '夫', '太'] }, 3) },
    { code: 'Z09', world: 'Z', stage: 'now', name: '长得像的字', icon: '👯',
      learn: [['人 入', '人，入', '撇捺谁长'], ['大 太 天', '大，太，天', '多一点、多一横'], ['日 目', '日，目', '差一横'], ['土 士', '土，士', '下横长是土'], ['木 本', '木，本', '多一横']],
      bank: findChar([{ c: '入', say: '入口的入' }, { c: '人', say: '大人的人' }, { c: '太', say: '太阳的太' }, { c: '天', say: '天空的天' }, { c: '大', say: '大小的大' },
        { c: '目', say: '目光的目' }, { c: '日', say: '日出的日' }, { c: '士', say: '战士的士' }, { c: '土', say: '泥土的土' }, { c: '本', say: '本子的本' }, { c: '木', say: '木头的木' }],
        () => 'Z09-a', { '入': ['人', '八'], '人': ['入', '八'], '太': ['大', '天', '犬'], '天': ['大', '太', '夫'], '大': ['太', '天', '犬'], '目': ['日', '田', '白'], '日': ['目', '曰', '白'], '士': ['土', '王', '干'], '土': ['士', '工', '王'], '本': ['木', '术', '禾'], '木': ['本', '术', '禾'] }, 3) },
    { code: 'Z10', world: 'Z', stage: 'now', name: '反义词', icon: '↔️',
      learn: [['大 ↔ 小', '大，小', ''], ['上 ↔ 下', '上，下', ''], ['多 ↔ 少', '多，少', ''], ['开 ↔ 关', '开，关', ''], ['来 ↔ 去', '来，去', ''], ['黑 ↔ 白', '黑，白', '']],
      bank: [['大', '小'], ['上', '下'], ['多', '少'], ['左', '右'], ['前', '后'], ['开', '关'], ['来', '去'], ['出', '入'], ['黑', '白'], ['长', '短']].flatMap((p, i, all) => [p, [p[1], p[0]]].map(([a, b]) => () =>
        ({ ask: `「${a}」的反义词是哪个？`, speak: `${a}的反义词是什么？`, reveal: b, show: `<span class="hz">${a}</span> ↔ ?`, options: opts(b, pickOthers(all.flat().filter(x => x !== a), b, 2)), answer: b, tag: 'Z10-a' }))) },

    { code: 'Z11', world: 'Z', stage: 'next', name: '一年级生字（一）', icon: '🎒',
      learn: [['天', '天空的天', ''], ['地', '大地的地', ''], ['你', '你好的你', ''], ['我', '我们的我', ''], ['他', '他们的他', ''], ['中', '中间的中', '']],
      bank: findChar([{ c: '天', say: '天空的天' }, { c: '地', say: '大地的地' }, { c: '你', say: '你好的你' }, { c: '我', say: '我们的我' }, { c: '他', say: '他们的他' }, { c: '中', say: '中间的中' },
        { c: '门', say: '大门的门' }, { c: '个', say: '一个的个' }, { c: '儿', say: '儿子的儿' }, { c: '子', say: '儿子的子' }, { c: '了', say: '好了的了' }, { c: '头', say: '头发的头' }],
        () => 'Z11-a', { '你': ['他', '们', '作'], '他': ['你', '也', '地'], '地': ['他', '也', '池'], '了': ['子', '小', '丁'], '子': ['了', '字', '于'] }, 3) },
    { code: 'Z12', world: 'Z', stage: 'next', name: '组词', icon: '🧱',
      learn: [['火车', '火车', '🚂'], ['大人', '大人', '🧑'], ['白云', '白云', '☁️'], ['小鸟', '小鸟', '🐦']],
      bank: [['火', '车', '火车', '🚂'], ['大', '人', '大人', '🧑'], ['山', '羊', '山羊', '🐐'], ['白', '云', '白云', '☁️'], ['小', '鸟', '小鸟', '🐦'], ['月', '亮', '月亮', '🌙'],
        ['上', '学', '上学', '🎒'], ['开', '门', '开门', '🚪'], ['下', '雨', '下雨', '🌧️'], ['口', '水', '口水', '💦'], ['大', '米', '大米', '🍚'], ['天', '上', '天上', '🌤️']].map((it, i, all) => () =>
        ({ ask: `「${it[0]}」后面加哪个字，变成「${it[2]}」？`, speak: `${it[2]}，${it[0]}后面是哪个字？`, reveal: it[2], show: `${it[3]} <span class="hz">${it[0]}</span>${BOX}`, options: opts(it[1], pickOthers([...new Set(all.map(x => x[1]))], it[1], 2)), answer: it[1], tag: 'Z12-a' })) },
    { code: 'Z13', world: 'Z', stage: 'next', name: '一（ ）什么', icon: '🔢',
      learn: [['一条鱼', '一条鱼', '🐟'], ['一头牛', '一头牛', '🐮'], ['一本书', '一本书', '📕'], ['一朵花', '一朵花', '🌸'], ['一只鸟', '一只鸟', '🐦'], ['一辆车', '一辆车', '🚗']],
      bank: [['条', '鱼', '🐟'], ['头', '牛', '🐮'], ['本', '书', '📕'], ['朵', '花', '🌸'], ['只', '鸟', '🐦'], ['辆', '车', '🚗'], ['支', '笔', '✏️'], ['张', '床', '🛏️'], ['个', '苹果', '🍎']].map((it, i, all) => () =>
        ({ ask: `一（ ）${it[1]}，填哪个字？`, speak: `一什么${it[1]}？`, reveal: `一${it[0]}${it[1]}`, show: `${it[2]} 一${BOX}${it[1]}`, options: opts(it[0], pickOthers(all.map(x => x[0]), it[0], 2)), answer: it[0], tag: 'Z13-a' })) },

    /* ======================= 数字城 ======================= */
    { code: 'S01', world: 'S', stage: 'warm', name: '数一数', icon: '🍎',
      learn: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [String(n), String(n), row('🍎', n)]),
      bank: Array.from({ length: 10 }, () => () => {
        const n = rand(3, 10), e = ANIMAL[rand(0, 7)];
        return { ask: '数一数，有几个？', speak: '点着数一数，一共有几个？', show: row(e, n), options: opts(String(n), pickOthers(numsAround(n, 1, 10), String(n), 2)), answer: String(n), tag: 'S01-a' };
      }) },
    { code: 'S02', world: 'S', stage: 'warm', name: '写数字', icon: '✍️', game: 'trace',
      learn: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [String(n), String(n), ['鸡蛋', '铅笔', '小鸭子', '耳朵', '小旗子', '秤钩', '哨子', '镰刀', '葫芦', '勺子'][n]]),
      bank: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => () => ({ trace: 'digit:' + n, ask: `用手指描一描数字 ${n}`, speak: `描一描，${n}`, tag: (n === 6 || n === 9) ? 'S02-a' : 'S02-b' })) },
    { code: 'S03', world: 'S', stage: 'warm', name: '比大小', icon: '🐊',
      learn: [['>', '大于', '5 > 3'], ['<', '小于', '2 < 4'], ['=', '等于', '3 = 3']],
      bank: Array.from({ length: 8 }, () => () => {
        const a = rand(0, 10), b = Math.random() < .2 ? a : rand(0, 10), ans = a > b ? '>' : a < b ? '<' : '=';
        return { ask: '开口朝着大的数', speak: `${a} 和 ${b}，中间填什么？`, show: `${a} ○ ${b}`, options: ['>', '<', '='], answer: ans, tag: 'S03-a' };
      }) },
    { code: 'S04', world: 'S', stage: 'warm', name: '分与合', icon: '🧩',
      learn: [['5', '5 可以分成 2 和 3', '2 和 3'], ['10', '10 可以分成 6 和 4', '6 和 4']],
      bank: Array.from({ length: 10 }, () => () => {
        const t = rand(3, 10), a = rand(1, t - 1), b = t - a;
        return { ask: `${t} 可以分成 ${a} 和几？`, speak: `${t} 可以分成 ${a} 和几？`, show: tree(t, a, Q), options: opts(String(b), pickOthers(numsAround(b, 0, 10), String(b), 2)), answer: String(b), tag: 'S04-a' };
      }) },
    { code: 'S05', world: 'S', stage: 'warm', name: '10 以内加法', icon: '➕',
      learn: [['2 + 3', '2 加 3 等于 5', '🍎🍎 + 🍎🍎🍎'], ['6 + 4', '6 加 4 等于 10', '凑成 10']],
      bank: Array.from({ length: 10 }, () => () => {
        const a = rand(0, 10), b = rand(0, 10 - a);
        return { ask: `${a} + ${b} = ?`, speak: `${a} 加 ${b} 等于几？`, show: `${a} + ${b} = ?`, input: 'pad', answer: String(a + b), tag: 'S05-a' };
      }) },
    { code: 'S06', world: 'S', stage: 'warm', name: '10 以内减法', icon: '➖',
      learn: [['9 − 4', '9 减 4 等于 5', '想：4 加几等于 9'], ['10 − 3', '10 减 3 等于 7', '']],
      bank: Array.from({ length: 10 }, () => () => {
        const a = rand(1, 10), b = rand(0, a);
        return { ask: M(`${a} - ${b} = ?`), speak: `${a} 减 ${b} 等于几？`, show: M(`${a} - ${b} = ?`), input: 'pad', answer: String(a - b), tag: 'S06-a' };
      }) },

    { code: 'S07', world: 'S', stage: 'now', name: '组成与分解', icon: '🌲',
      learn: [['3 和 4', '3 和 4 组成 7', '组成 7'], ['9', '9 可以分成 5 和 4，4 又可以分成 1 和 3', '一层一层分'], ['凑十', '3 和 7 凑成 10', '1和9 2和8 3和7 4和6 5和5']],
      bank: [
        () => { const a = rand(1, 9), b = rand(1, 10 - a); return { ask: `${a} 和 ${b} 组成几？`, speak: `${a} 和 ${b} 组成几？`, show: tree(Q, a, b), input: 'pad', answer: String(a + b), tag: 'S07-a' }; },
        () => { const t = rand(5, 10), a = rand(1, t - 1); return { ask: `${t} 可以分成 ${a} 和几？`, speak: `${t} 可以分成 ${a} 和几？`, show: tree(t, a, Q), input: 'pad', answer: String(t - a), tag: 'S07-a' }; },
        () => { const a = rand(1, 9); return { ask: `凑十：${a} 和几合成 10？`, speak: `${a} 和几凑成 10？`, show: tree(10, a, Q), input: 'pad', answer: String(10 - a), tag: 'S07-b' }; },
        () => { const t = rand(6, 10), a = rand(1, t - 3), x = t - a, b = rand(1, x - 1); return { ask: `${t} 分成 ${a} 和 □，□ 又分成 ${b} 和几？`, speak: `${t} 分成 ${a} 和方框，方框又分成 ${b} 和几？`, show: tree2(t, a, BOX, b, Q), input: 'pad', answer: String(x - b), tag: 'S07-c' }; },
        () => { const a = rand(1, 4), b = rand(1, 4), c = rand(1, 3), x = b + c, t = a + x; return { ask: `最上面是几？`, speak: `${b} 和 ${c} 合成方框，${a} 和方框合成几？`, show: tree2(Q, a, BOX, b, c), input: 'pad', answer: String(t), tag: 'S07-c' }; }
      ],
      count: 8 },
    { code: 'S08', world: 'S', stage: 'now', name: '比多比少', icon: '⚖️',
      learn: [['2 比 6 少 4', '2 比 6 少 4', '6 − 2 = 4'], ['比 6 多 3', '比 6 多 3 的数是 9', '6 + 3 = 9'], ['比8大比10小', '比 8 大、比 10 小的数是 9', '夹在中间']],
      bank: [
        () => { const a = rand(1, 7), b = rand(a + 1, 10); return { ask: `${a} 比 ${b} 少几？`, speak: `${a} 比 ${b} 少几？`, show: `${row('🍎', a)}<br>${row('🍐', b)}`, showClass: 'rows', input: 'pad', answer: String(b - a), tag: 'S08-a' }; },
        () => { const b = rand(1, 7), a = rand(b + 1, 10); return { ask: `${a} 比 ${b} 多几？`, speak: `${a} 比 ${b} 多几？`, show: `${row('🐟', a)}<br>${row('🐤', b)}`, showClass: 'rows', input: 'pad', answer: String(a - b), tag: 'S08-a' }; },
        () => { const a = rand(1, 8), b = rand(1, 10 - a); return { ask: `比 ${a} 多 ${b} 的数是几？`, speak: `比 ${a} 多 ${b} 的数是几？`, input: 'pad', answer: String(a + b), tag: 'S08-b' }; },
        () => { const a = rand(3, 10), b = rand(1, a - 1); return { ask: `比 ${a} 少 ${b} 的数是几？`, speak: `比 ${a} 少 ${b} 的数是几？`, input: 'pad', answer: String(a - b), tag: 'S08-b' }; },
        () => { const a = rand(1, 7), b = rand(1, 10 - a); return { ask: `（  ）比 ${a} 多 ${b}`, speak: `几比 ${a} 多 ${b}？`, input: 'pad', answer: String(a + b), tag: 'S08-b' }; },
        () => { const a = rand(0, 8); return { ask: `比 ${a} 大、比 ${a + 2} 小的数是几？`, speak: `比 ${a} 大，比 ${a + 2} 小的数是几？`, input: 'pad', answer: String(a + 1), tag: 'S08-c' }; }
      ], count: 8 },
    { code: 'S09', world: 'S', stage: 'now', name: '连加连减', icon: '🚃',
      learn: [['4 + 3 + 2', '先算 4 加 3 等于 7，再算 7 加 2 等于 9', '从左往右算'], ['10 − 3 − 2', '先算 10 减 3 等于 7，再算 7 减 2 等于 5', '一步一步']],
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const ops = i % 2 ? '--' : '++', n = chain(ops, ops === '--' ? 5 : 1, ops === '--' ? 10 : 5), e = show3(n, ops);
        return { ask: `${e} = ?`, speak: `${SAYOP(e)}等于几？`, show: `${e} = ?`, input: 'pad', answer: String(n[3]), revealSay: n[3], tag: ops === '++' ? 'S09-a' : 'S09-b' };
      }) },
    { code: 'S10', world: 'S', stage: 'now', name: '加减混合', icon: '🔀',
      learn: [['8 − 5 + 2', '先算 8 减 5 等于 3，再算 3 加 2 等于 5', '从左往右'], ['4 + 6 − 8', '先算 4 加 6 等于 10，再算 10 减 8 等于 2', '']],
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const ops = i % 2 ? '+-' : '-+', n = chain(ops, 2, 10), e = show3(n, ops);
        return { ask: `${e} = ?`, speak: `${SAYOP(e)}等于几？`, show: `${e} = ?`, input: 'pad', answer: String(n[3]), tag: 'S10-a' };
      }) },
    { code: 'S11', world: 'S', stage: 'now', name: '填 + 还是 −', icon: '❓',
      learn: [['10 ○ 5 ○ 3 = 8', '10 减 5 加 3 等于 8', '一个一个试'], ['5 ○ 2 ○ 3 = 10', '5 加 2 加 3 等于 10', '']],
      bank: Array.from({ length: 8 }, () => () => {
        const combos = ['++', '+-', '-+', '--'];
        for (let k = 0; k < 300; k++) {
          const ops = any(combos), n = chain(ops, 1, 10); if (!n) continue;
          const r = n[3];
          const ok = combos.filter(o => { let v = n[0]; for (let j = 0; j < 2; j++) { v = o[j] === '+' ? v + n[j + 1] : v - n[j + 1]; if (v < 0 || v > 10) return false; } return v === r; });
          if (ok.length === 1) {
            const lab = o => M(o.split('').join('  '));
            return { ask: '圆圈里填 + 还是 −？', speak: `${n[0]}，${n[1]}，${n[2]}，结果是 ${r}，中间填加号还是减号？`, show: `${n[0]} ○ ${n[1]} ○ ${n[2]} = ${r}`, options: combos.map(lab), answer: lab(ops), wide: true, tag: 'S11-a' };
          }
        }
      }) },
    { code: 'S12', world: 'S', stage: 'now', name: '算式比大小', icon: '🐊',
      learn: [['9 − 1 + 2 ○ 6', '先算左边等于 10，10 大于 6', '先算再比'], ['4 + 3 ○ 2 + 2', '7 大于 4', '两边都算']],
      bank: Array.from({ length: 10 }, (_, i) => () => {
        const lops = any(['+-', '-+', '++', '--', '+', '-']), ln = chain(lops, 1, 10), L = ln[ln.length - 1], left = show3(ln, lops);
        let right, R;
        if (i % 2) { const rops = any(['+', '-']); let rn; do { rn = chain(rops, 0, 10); } while (Math.random() < .5 && rn[2] !== L && Math.random() < .3); right = show3(rn, rops); R = rn[2]; }
        else { R = Math.random() < .2 ? L : rand(0, 10); right = String(R); }
        const ans = L > R ? '>' : L < R ? '<' : '=';
        return { ask: '先算一算，再比大小', speak: `${SAYOP(left)}，和${SAYOP(right)}比，填什么？`, show: `${left} ○ ${right}`, options: ['>', '<', '='], answer: ans, tag: 'S12-a' };
      }) },
    { code: 'S13', world: 'S', stage: 'now', name: '看图列式应用题', icon: '📖',
      learn: [['拿走、吃掉', '拿走、吃掉、飞走、游走，用减法', '−'], ['又来、又买', '又拿来、又游来、又给，用加法', '+'], ['一步一步', '先算前两个数，再算第三个', '从左往右']],
      bank: STORIES.flatMap(st => [
        () => { const n = chain(st.ops, 3, 10, 1), text = st.t(n[0], n[1], n[2]); return { ask: text, speak: text, show: row(st.pic, n[0]), showClass: 'story', input: 'pad', answer: String(n[3]), tag: 'S13-a' }; },
        () => {
          const n = chain(st.ops, 3, 10, 1), text = st.t(n[0], n[1], n[2]), right = show3(n, st.ops);
          const wrongs = ['++', '+-', '-+', '--'].filter(o => o !== st.ops).map(o => show3(n, o));
          return { ask: text + ' 选出正确的算式', speak: text + '。哪个算式是对的？', showClass: 'story', options: opts(right, shuffle(wrongs).slice(0, 2)), answer: right, wide: true, tag: 'S13-b' };
        }]) },
    { code: 'S14', world: 'S', stage: 'now', name: '方框里填几', icon: '⬜',
      learn: [['5 − 3 + □ = 7', '5 减 3 等于 2，2 加几等于 7？加 5', '先算知道的'], ['5 + □ + 3 = 10', '5 加 3 等于 8，8 加 2 等于 10', '三角形每边加起来是 10']],
      bank: [
        () => { const a = rand(2, 10), b = rand(0, a), x = a - b, r = rand(x, 10); return { e: `${a} - ${b} + □ = ${r}`, ans: r - x }; },
        () => { const box = rand(2, 10), b = rand(0, box), c = rand(0, 10 - (box - b)); return { e: `□ - ${b} + ${c} = ${box - b + c}`, ans: box }; },
        () => { const a = rand(0, 9), box = rand(0, 10 - a), c = rand(0, a + box); return { e: `${a} + □ - ${c} = ${a + box - c}`, ans: box }; },
        () => { const a = rand(0, 8), c = rand(0, 10 - a); return { e: `${a} + □ + ${c} = 10`, ans: 10 - a - c }; },
        () => { const a = rand(1, 9), box = rand(0, 10 - a); return { e: `${a} + □ = ${a + box}`, ans: box }; },
        () => { const a = rand(2, 10), box = rand(0, a); return { e: `${a} - □ = ${a - box}`, ans: box }; }
      ].map(g => () => { const { e, ans } = g(); const show = M(e).replace('□', BOX); return { ask: '方框里填几？', speak: `${SAYOP(M(e))}，方框里填几？`, show, input: 'pad', answer: String(ans), tag: 'S14-a' }; }),
      count: 8 },
    { code: 'S15', world: 'S', stage: 'now', name: '图形代换', icon: '🔺',
      learn: [['▲ = 7  ● = 6', '三角形是 7，圆形是 6', '先把图形换成数'], ['▲ − ● + ■ = 10', '7 减 6 等于 1，1 加几等于 10？加 9，所以方块是 9', '再算']],
      bank: [
        () => { const t = rand(3, 9), c = rand(1, t), r = rand(t - c, 10), s = r - (t - c);
          return { ask: '■ 是几？', speak: `三角形是 ${t}，圆形是 ${c}，三角形减圆形加方块等于 ${r}，方块是几？`, show: `<span class="shp t">▲</span>=${t}　<span class="shp c">●</span>=${c}<br><span class="shp t">▲</span> − <span class="shp c">●</span> + <span class="shp s">■</span> = ${r}`, showClass: 'shapes', input: 'pad', answer: String(s), tag: 'S15-a' }; },
        () => { const c = rand(2, 9), s = rand(1, 9), t = rand(Math.max(0, c + s - 10), Math.min(c, 9)), r = c - t + s;
          return { ask: '▲ 是几？', speak: `圆形是 ${c}，方块是 ${s}，圆形减三角形加方块等于 ${r}，三角形是几？`, show: `<span class="shp c">●</span>=${c}　<span class="shp s">■</span>=${s}<br><span class="shp c">●</span> − <span class="shp t">▲</span> + <span class="shp s">■</span> = ${r}`, showClass: 'shapes', input: 'pad', answer: String(t), tag: 'S15-a' }; },
        () => { const t = rand(2, 7), c = rand(1, 10 - t), s = rand(0, t + c);
          return { ask: '算一算', speak: `三角形是 ${t}，圆形是 ${c}，方块是 ${s}，三角形加圆形减方块等于几？`, show: `<span class="shp t">▲</span>=${t}　<span class="shp c">●</span>=${c}　<span class="shp s">■</span>=${s}<br><span class="shp t">▲</span> + <span class="shp c">●</span> − <span class="shp s">■</span> = ?`, showClass: 'shapes', input: 'pad', answer: String(t + c - s), tag: 'S15-a' }; }
      ], count: 6 },
    { code: 'S16', world: 'S', stage: 'now', name: '狐狸钓鱼', icon: '🦊', game: 'fishing',
      learn: [['= 8', '找出所有等于 8 的算式', '每条鱼都算一算'], ['4 + 2 + 2', '4 加 2 加 2 等于 8', '是 8 就钓上来']],
      rounds: () => Array.from({ length: 4 }, (_, i) => {
        const t = rand(4, 10), good = [exprFor(t), exprFor(t), exprFor(t)], bad = [];
        while (bad.length < 3) { const v = rand(0, 10); if (v !== t) bad.push(exprFor(v)); }
        return { target: t, items: shuffle(good.concat(bad)), who: i % 2 ? '🐻' : '🦊', fish: i % 2 ? '⚽' : '🐟', tag: 'S16-a' };
      }) },
    { code: 'S17', world: 'S', stage: 'now', name: '口算火箭', icon: '🚀', game: 'rocket', seconds: 60,
      learn: [['60 秒', '60 秒里，看你能算对几道题', '又快又准'], ['10 道 ⭐⭐', '算对 10 道得两颗星', ''], ['15 道 ⭐⭐⭐', '算对 15 道得三颗星', '']],
      make: () => {
        const ops = any(['+', '-', '+', '-', '++', '--', '+-', '-+']), n = chain(ops, 0, 10), e = show3(n, ops);
        return { ask: `${e} = ?`, answer: String(n[n.length - 1]), speak: SAYOP(e), tag: 'S17-a' };
      } },

    { code: 'S18', world: 'S', stage: 'next', name: '11 – 20 认数', icon: '🔟',
      learn: [['13', '1 个十和 3 个一是 13', '十位 1，个位 3'], ['17', '17 里有 1 个十和 7 个一', ''], ['20', '2 个十是 20', '']],
      bank: [
        () => { const n = rand(1, 9); return { ask: `1 个十和 ${n} 个一是几？`, speak: `1 个十和 ${n} 个一是几？`, show: `<span class="ten">10</span> ${row('●', n)}`, input: 'pad', answer: String(10 + n), tag: 'S18-a' }; },
        () => { const n = rand(11, 19); return { ask: `${n} 里面有几个一？`, speak: `${n} 里面有 1 个十和几个一？`, input: 'pad', answer: String(n - 10), tag: 'S18-a' }; },
        () => { const n = rand(10, 19); return { ask: `${n} 后面是几？`, speak: `${n} 后面是几？`, input: 'pad', answer: String(n + 1), tag: 'S18-b' }; },
        () => { const n = rand(12, 20); return { ask: `${n} 前面是几？`, speak: `${n} 前面是几？`, input: 'pad', answer: String(n - 1), tag: 'S18-b' }; },
        () => { const n = rand(1, 9); return { ask: `十位是 1，个位是 ${n}，这个数是几？`, speak: `十位上是 1，个位上是 ${n}，这个数是几？`, input: 'pad', answer: String(10 + n), tag: 'S18-a' }; }
      ], count: 8 },
    { code: 'S19', world: 'S', stage: 'next', name: '20 以内不进位加减', icon: '🧮',
      learn: [['12 + 5', '个位 2 加 5 等于 7，所以等于 17', '个位和个位算'], ['18 − 6', '个位 8 减 6 等于 2，所以等于 12', '']],
      bank: [
        () => { const n = rand(0, 9); return { e: `10 + ${n}`, a: 10 + n }; },
        () => { const x = rand(1, 8), y = rand(1, 9 - x); return { e: `1${x} + ${y}`, a: 10 + x + y }; },
        () => { const x = rand(2, 9), y = rand(1, x); return { e: `1${x} - ${y}`, a: 10 + x - y }; },
        () => { const x = rand(1, 9); return { e: `1${x} - ${x}`, a: 10 }; },
        () => { const x = rand(1, 9); return { e: `1${x} - 10`, a: x }; }
      ].map(g => () => { const { e, a } = g(); return { ask: `${M(e)} = ?`, speak: `${SAYOP(M(e))}等于几？`, show: `${M(e)} = ?`, input: 'pad', answer: String(a), tag: 'S19-a' }; }), count: 8 },
    { code: 'S20', world: 'S', stage: 'next', name: '凑十法 进位加', icon: '🔟',
      learn: [['9 + 4', '9 和 1 凑成 10，4 分成 1 和 3，10 加 3 等于 13', '看大数，分小数'], ['8 + 5', '8 和 2 凑成 10，5 分成 2 和 3，10 加 3 等于 13', '凑成十，再加几']],
      bank: [
        () => { const a = rand(6, 9), b = rand(11 - a, 9); return { ask: `${a} + ${b}：${a} 和几凑成 10？`, speak: `${a} 加 ${b}，${a} 和几凑成 10？`, show: `${a} + ${b}`, input: 'pad', answer: String(10 - a), tag: 'S20-a' }; },
        () => { const a = rand(6, 9), b = rand(11 - a, 9); return { ask: `${a} + ${b} = ?`, speak: `${a} 加 ${b} 等于几？`, show: `${a} + ${b} = ?<br><small>${a} + ${10 - a} = 10，10 + ${b - (10 - a)} = ?</small>`, input: 'pad', answer: String(a + b), tag: 'S20-b' }; },
        () => { const a = rand(6, 9), b = rand(11 - a, 9); return { ask: `${b} + ${a} = ?`, speak: `${b} 加 ${a} 等于几？`, show: `${b} + ${a} = ?`, input: 'pad', answer: String(a + b), tag: 'S20-b' }; }
      ], count: 8 },
    { code: 'S21', world: 'S', stage: 'next', name: '破十法 退位减', icon: '✂️',
      learn: [['13 − 5', '13 分成 10 和 3，10 减 5 等于 5，5 加 3 等于 8', '先用 10 减'], ['15 − 7', '10 减 7 等于 3，3 加 5 等于 8', '']],
      bank: [
        () => { const u = rand(1, 8), b = rand(u + 1, 9), n = 10 + u; return { ask: `${n} − ${b}：先算 10 − ${b} = ?`, speak: `${n} 减 ${b}，先算 10 减 ${b} 等于几？`, show: `${n} − ${b}`, input: 'pad', answer: String(10 - b), tag: 'S21-a' }; },
        () => { const u = rand(1, 8), b = rand(u + 1, 9), n = 10 + u; return { ask: `${n} − ${b} = ?`, speak: `${n} 减 ${b} 等于几？`, show: `${n} − ${b} = ?<br><small>10 − ${b} = ${10 - b}，${10 - b} + ${u} = ?</small>`, input: 'pad', answer: String(n - b), tag: 'S21-b' }; },
        () => { const u = rand(1, 8), b = rand(u + 1, 9), n = 10 + u; return { ask: `${n} − ${b} = ?`, speak: `${n} 减 ${b} 等于几？`, show: `${n} − ${b} = ?`, input: 'pad', answer: String(n - b), tag: 'S21-b' }; }
      ], count: 8 },
    { code: 'S22', world: 'S', stage: 'next', name: '认识钟表', icon: '⏰',
      learn: [['3时', '分针指着 12，时针指着 3，就是 3 时', '整时'], ['3时半', '分针指着 6，时针在 3 和 4 中间，就是 3 时半', '半时'], ['短针', '短的是时针，长的是分针', '']],
      bank: Array.from({ length: 8 }, (_, i) => () => {
        const h = rand(1, 12), m = i % 2 ? 30 : 0, right = timeLabel(h, m);
        const others = [...new Set([timeLabel(h, m ? 0 : 30), timeLabel(h % 12 + 1, m), timeLabel(h === 1 ? 12 : h - 1, m ? 0 : 30)])].filter(x => x !== right).slice(0, 2);
        return { ask: '现在是几时？', speak: '看一看，现在是几时？', reveal: right, show: clockSVG(h, m), showClass: 'clockwrap', options: opts(right, others), answer: right, wide: true, tag: m ? 'S22-b' : 'S22-a' };
      }) },

    /* ======================= 画画园 ======================= */
    { code: 'H01', world: 'H', stage: 'warm', name: '画线条', icon: '〰️', game: 'trace',
      learn: [['—', '直线', '像小路'], ['〰', '曲线', '像波浪'], ['⋀⋀', '折线', '像山峰'], ['🌀', '螺旋', '像蜗牛']],
      bank: ['straight', 'wave', 'zigzag', 'spiral', 'loop', 'wave', 'zigzag', 'straight'].map(t => () => ({ trace: 'line:' + t, ask: '用手指从绿点开始描', speak: '从绿色的点开始，慢慢描', tag: 'H01-a' })) },
    { code: 'H02', world: 'H', stage: 'warm', name: '画形状', icon: '🔺', game: 'trace',
      learn: [['○', '圆形', '没有角'], ['△', '三角形', '三个角'], ['□', '正方形', '四边一样长'], ['▭', '长方形', '两长两短']],
      bank: ['circle', 'triangle', 'square', 'rect', 'circle', 'triangle'].map(t => () => ({ trace: 'shape:' + t, ask: '从绿点出发，回到绿点', speak: { circle: '描一个圆形', triangle: '描一个三角形', square: '描一个正方形', rect: '描一个长方形' }[t], tag: 'H02-a' })) },
    { code: 'H03', world: 'H', stage: 'warm', name: '点点连线', icon: '🏠', game: 'trace',
      learn: [['·→·', '找起点', '先找绿点'], ['🏠', '连一连', '点对点连起来']],
      bank: ['line', 'corner', 'square', 'triangle', 'zig', 'house', 'arrow', 'star'].map(t => () => ({ trace: 'dots:' + t, ask: '照着虚线，把点连起来', speak: '从绿点开始，把点连起来', tag: 'H03-a' })) },
    { code: 'H04', world: 'H', stage: 'now', name: '写韵母', icon: '🅰️', game: 'trace',
      learn: [['a', '啊', '中格'], ['o', '喔', '中格'], ['e', '鹅', '中格'], ['i', '衣', '中格加一点'], ['u', '乌', '中格'], ['ü', '迂', '两点不能忘']],
      bank: ['a', 'o', 'e', 'i', 'u', 'ü'].map(l => () => ({ trace: 'letter:' + l, ask: '在四线格里描一描', speak: `描一描，${SND[l]}，${SND[l]}`, tag: 'H04-a' })) },
    { code: 'H05', world: 'H', stage: 'now', name: '写声母（一）', icon: '🅱️', game: 'trace',
      learn: [['b', '玻', '上格加中格'], ['p', '坡', '中格加下格'], ['d', '得', '上格加中格'], ['q', '欺', '中格加下格'], ['m', '摸', '中格'], ['n', '讷', '中格']],
      bank: ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l'].map(l => () => ({ trace: 'letter:' + l, ask: '在四线格里描一描', speak: `描一描，${SND[l]}`, tag: 'H05-a' })) },
    { code: 'H06', world: 'H', stage: 'next', name: '写声母（二）', icon: '✒️', game: 'trace',
      learn: [['g', '哥', '中格加下格'], ['k', '科', '上格加中格'], ['h', '喝', '上格加中格'], ['j', '基', '中格加下格'], ['q', '欺', '中格加下格'], ['x', '希', '中格']],
      bank: ['g', 'k', 'h', 'j', 'q', 'x'].map(l => () => ({ trace: 'letter:' + l, ask: '在四线格里描一描', speak: `描一描，${SND[l]}`, tag: 'H06-a' })) }
  ];

  const WORLDS = {
    P: { name: '拼音岛', icon: '🏝️', game: 'defense', color: '#3b82f6', bg: 'linear-gradient(#bfe3ff,#e8f6ff)' },
    Z: { name: '识字林', icon: '🌳', game: 'balloon', color: '#22a55b', bg: 'linear-gradient(#c8f0d4,#f1fff4)' },
    S: { name: '数字城', icon: '🏰', game: 'train', color: '#f08a24', bg: 'linear-gradient(#ffe0bd,#fff6ea)' },
    H: { name: '画画园', icon: '🎨', game: 'trace', color: '#9b5de5', bg: 'linear-gradient(#e7d7fb,#faf5ff)' }
  };
  const STAGES = [
    { key: 'warm', name: '热身', note: '已经会的，玩一玩' },
    { key: 'now', name: '大班冲刺', note: '跟上卷子的难度' },
    { key: 'next', name: '一年级预备', note: '提前学一点' }
  ];

  /* 弱项名称（小怪兽） */
  const TAGS = {};
  (window.POINTS || []).forEach(p => Object.assign(TAGS, p.weak));
  Object.assign(TAGS, {
    'S05-a': '10 以内加法算不对', 'S06-a': '10 以内减法算不对',
    'P07-a': '翘舌音分不清', 'P08-a': '平舌音分不清', 'P08-b': '平舌翘舌混', 'P11-a': '整体认读音节不熟', 'P12-a': '复韵母读不准', 'P12-b': 'ui/iu 分不清',
    'P13-a': 'ie üe er 读不准', 'P14-a': '前鼻韵母读不准', 'P15-a': '后鼻韵母读不准', 'P17-a': '三拼音节拼不好', 'P18-a': '读不出拼音', 'P19-a': '读不出词语', 'P20-a': '标调位置不会',
    'Z06-a': '家人的字不认识', 'Z07-a': '动物的字不认识', 'Z08-a': '颜色天气字不认识', 'Z09-a': '形近字弄混', 'Z10-a': '反义词不会', 'Z11-a': '一年级生字不认识', 'Z12-a': '组词不会', 'Z13-a': '量词用不对',
    'S07-a': '数的组成不熟', 'S07-b': '凑十不熟', 'S07-c': '两层分解不会', 'S08-a': '比多比少算不对', 'S08-b': '比几多几的数不会', 'S08-c': '比大比小夹中间不会',
    'S09-a': '连加不熟', 'S09-b': '连减不熟', 'S10-a': '加减混合不熟', 'S11-a': '填加减号不会', 'S12-a': '算式比大小不会', 'S13-a': '应用题算不对', 'S13-b': '应用题列式不会',
    'S14-a': '方框填数不会', 'S15-a': '图形代换不会', 'S16-a': '找等于几的算式出错', 'S17-a': '口算速度慢',
    'S18-a': '11–20 组成不会', 'S18-b': '11–20 数序不熟', 'S19-a': '20 以内不进位加减不熟', 'S20-a': '凑十法第一步不会', 'S20-b': '进位加算不对', 'S21-a': '破十法第一步不会', 'S21-b': '退位减算不对',
    'S22-a': '整时认不准', 'S22-b': '半时认不准', 'H04-a': '韵母书写不熟', 'H05-a': '声母书写不熟', 'H06-a': '声母书写不熟'
  });

  window.LEARN = { LEVELS, WORLDS, STAGES, TAGS, SND, shuffle };
})();

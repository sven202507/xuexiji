/* 描红、画图区域生成器。用法：SVG.make('py:b d') → <svg> 字符串 */
(function () {
  const INK = '#333', RED = '#f2a7a7', GUIDE = '#9bb7e0', TRACE = '#9a9a9a', START = '#2e9b5b';

  // 拼音：课本体单层 ɑ
  const PY_A = { 'a': 'ɑ', 'ā': 'ɑ̄', 'á': 'ɑ́', 'ǎ': 'ɑ̌', 'à': 'ɑ̀' };
  function pyText(s) { return s.replace(/[aāáǎà]/g, c => PY_A[c]); }

  function svg(w, h, body, cls) {
    return `<svg class="drill ${cls || ''}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }
  const dashed = `fill="none" stroke="${TRACE}" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round"`;
  const startDot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${START}"/>`;

  /* 四线三格：每个字母先描一个，后面空一格自己写 */
  function pinyin(arg) {
    const letters = arg.trim().split(/\s+/);
    const cell = 32, w = letters.length * cell * 2 + 8, h = 58;
    const ys = [8, 22, 36, 50];
    let b = ys.map((y, i) => `<line x1="2" y1="${y}" x2="${w - 2}" y2="${y}" stroke="${GUIDE}" stroke-width="${i === 2 ? 1.2 : 0.8}"/>`).join('');
    letters.forEach((l, i) => {
      const x = 4 + i * cell * 2 + cell / 2;
      b += `<text x="${x}" y="36" font-family="PinyinTB, DejaVu Sans" font-size="25" text-anchor="middle" fill="${RED}">${pyText(l)}</text>`;
    });
    return svg(w, h, b, 'py-grid');
  }

  /* 田字格（浅红色字用来描红）：第一排描红，第二排（或同排）空格自己写 */
  function tianzi(arg) {
    const chars = arg.trim().split(/\s+/);
    const s = 40, gap = 6;
    const box = (x, y, ch) => {
      let g = `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="none" stroke="${GUIDE}" stroke-width="1"/>`;
      g += `<line x1="${x}" y1="${y + s / 2}" x2="${x + s}" y2="${y + s / 2}" stroke="${GUIDE}" stroke-width="0.6" stroke-dasharray="2 2"/>`;
      g += `<line x1="${x + s / 2}" y1="${y}" x2="${x + s / 2}" y2="${y + s}" stroke="${GUIDE}" stroke-width="0.6" stroke-dasharray="2 2"/>`;
      if (ch) g += `<text x="${x + s / 2}" y="${y + s * 0.8}" font-family="Noto Sans CJK SC, sans-serif" font-size="${s * 0.78}" text-anchor="middle" fill="${RED}">${ch}</text>`;
      return g;
    };
    let b = '', w, h;
    if (chars.length <= 3) {
      chars.forEach((c, i) => { b += box(4 + i * 2 * (s + gap), 4, c) + box(4 + (i * 2 + 1) * (s + gap), 4, ''); });
      w = chars.length * 2 * (s + gap) + 2; h = s + 8;
    } else {
      chars.forEach((c, i) => { b += box(4 + i * (s + gap), 4, c) + box(4 + i * (s + gap), s + 10, ''); });
      w = chars.length * (s + gap) + 2; h = 2 * s + 14;
    }
    return svg(w, h, b, 'tz-grid');
  }

  /* 控笔线条 */
  function line(type) {
    const w = 300, h = 56, y = 28;
    let d = '', sx = 14, sy = y;
    if (type === 'straight') d = `M14 ${y} H286`;
    if (type === 'wave') { d = `M14 ${y}`; for (let x = 14; x < 280; x += 34) d += ` q17 -22 34 0`; }
    if (type === 'zigzag') { d = `M14 ${y + 14}`; for (let x = 14, up = true; x < 280; x += 22, up = !up) d += ` l22 ${up ? -28 : 28}`; sy = y + 14; }
    if (type === 'loop') { d = `M14 ${y + 12}`; for (let x = 14; x < 270; x += 30) d += ` c18 0 22 -26 8 -26 c-14 0 -8 26 22 26`; sy = y + 12; }
    if (type === 'spiral') {
      const cx = 150, cy = 28; const pts = [];
      for (let t = 0; t <= Math.PI * 6; t += 0.12) { const r = 2 + t * 1.25; pts.push([cx + r * 2.6 * Math.cos(t), cy + r * Math.sin(t)]); }
      d = 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
      sx = pts[0][0]; sy = pts[0][1];
    }
    return svg(w, h, `<path d="${d}" ${dashed}/>${startDot(sx, sy)}`, 'line-drill');
  }

  /* 基本形状：一排三个，越往右虚线越淡 */
  function shape(type) {
    const w = 300, h = 66; let b = '';
    [0, 1, 2].forEach(i => {
      const cx = 50 + i * 100, cy = 33, op = [1, 0.7, 0.4][i];
      const st = `fill="none" stroke="${TRACE}" stroke-opacity="${op}" stroke-width="1.6" stroke-dasharray="4 3"`;
      if (type === 'circle') b += `<circle cx="${cx}" cy="${cy}" r="25" ${st}/>` + startDot(cx, cy - 25);
      if (type === 'triangle') b += `<path d="M${cx} ${cy - 26} L${cx + 28} ${cy + 24} L${cx - 28} ${cy + 24} Z" ${st}/>` + startDot(cx, cy - 26);
      if (type === 'square') b += `<rect x="${cx - 25}" y="${cy - 25}" width="50" height="50" ${st}/>` + startDot(cx - 25, cy - 25);
      if (type === 'rect') b += `<rect x="${cx - 38}" y="${cy - 20}" width="76" height="40" ${st}/>` + startDot(cx - 38, cy - 20);
    });
    return svg(w, h, b, 'shape-drill');
  }

  /* 点阵照样画：左边示范，右边照着画。坐标为 5 列 × 4 行 */
  const DOTS = {
    line: [[[0, 1], [4, 1]]],
    vline: [[[2, 0], [2, 3]]],
    corner: [[[0, 0], [0, 3], [3, 3]]],
    square: [[[1, 0], [3, 0], [3, 2], [1, 2], [1, 0]]],
    triangle: [[[2, 0], [4, 3], [0, 3], [2, 0]]],
    zig: [[[0, 3], [1, 0], [2, 3], [3, 0], [4, 3]]],
    house: [[[0, 1], [2, 0], [4, 1], [4, 3], [0, 3], [0, 1], [4, 1]]],
    arrow: [[[0, 2], [3, 2]], [[2, 1], [3, 2], [2, 3]]],
    star: [[[2, 0], [3, 3], [0, 1], [4, 1], [1, 3], [2, 0]]],
    boat: [[[0, 2], [4, 2], [3, 3], [1, 3], [0, 2]], [[2, 2], [2, 0], [3, 1], [2, 1]]]
  };
  function dots(name) {
    const pat = DOTS[name] || DOTS.line, step = 22, w = 300, h = 84;
    const grid = (ox, oy, sample) => {
      let g = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) g += `<circle cx="${ox + c * step}" cy="${oy + r * step}" r="2.6" fill="${INK}"/>`;
      if (sample) pat.forEach(pl => { g += `<polyline points="${pl.map(p => (ox + p[0] * step) + ',' + (oy + p[1] * step)).join(' ')}" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`; });
      const s = pat[0][0]; g += `<circle cx="${ox + s[0] * step}" cy="${oy + s[1] * step}" r="5" fill="none" stroke="${START}" stroke-width="2"/>`;
      return g;
    };
    const b = grid(24, 9, true) + `<text x="150" y="48" font-size="18" text-anchor="middle" fill="${TRACE}">→</text>` + grid(188, 9, false);
    return svg(w, h, b, 'dots-drill');
  }

  window.SVG = {
    pyText,
    make(spec) {
      const i = spec.indexOf(':'), kind = spec.slice(0, i), arg = spec.slice(i + 1);
      if (kind === 'py') return pinyin(arg);
      if (kind === 'tr') return tianzi(arg);
      if (kind === 'line') return line(arg);
      if (kind === 'shape') return shape(arg);
      if (kind === 'dots') return dots(arg);
      return '';
    }
  };
})();

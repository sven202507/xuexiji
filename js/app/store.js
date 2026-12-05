/* 学习进度：保存在这台平板的浏览器里 */
(function () {
  const KEY = 'xuexiji.app.v1';
  const DAY = 864e5;
  const blank = () => ({
    levels: {},        // code → { stars, plays, done }
    weak: {},          // tag → { level, errors, since }   小怪兽
    review: [],        // { q, level, box, due }           复习队列（1天/3天/7天）
    cards: [],         // 已收集的关卡卡片 code
    keys: 0,           // 宝箱钥匙
    rewards: [],       // 已打开的奖励卡 id
    stickers: 0,
    log: [],           // { day, level, mode, errors, total }
    settings: { rate: 0.85, sound: true, restMin: 20 }
  });
  let s;
  try { s = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { s = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 存不了就只在本次有效 */ } };
  const today = () => new Date().toISOString().slice(0, 10);
  const BOX_DAYS = [1, 3, 7];

  /* 一局结束：记录星星、弱项、错题 */
  function finishRound(level, mode, results, starsOverride) {
    const errors = results.filter(r => !r.ok).length, total = results.length;
    const stars = starsOverride || (errors <= 1 ? 3 : errors <= 3 ? 2 : 1);
    s.log.push({ day: today(), level, mode, errors, total });
    if (s.log.length > 300) s.log = s.log.slice(-300);

    let firstClear = false;
    if (mode === 'play') {
      const L = s.levels[level] || { stars: 0, plays: 0 };
      if (!L.done) firstClear = true;
      L.stars = Math.max(L.stars, stars); L.plays++; L.done = true;
      s.levels[level] = L;
      if (firstClear) { s.keys++; if (!s.cards.includes(level)) s.cards.push(level); }
    }
    s.stickers++;

    // 统计每个弱项错几次：同一弱项错 2 次以上 → 小怪兽
    const byTag = {};
    results.forEach(r => { if (r.tag) { byTag[r.tag] = byTag[r.tag] || { n: 0, wrong: 0 }; byTag[r.tag].n++; if (!r.ok) byTag[r.tag].wrong++; } });
    Object.entries(byTag).forEach(([tag, v]) => {
      if (v.wrong >= 2) s.weak[tag] = { level, errors: v.wrong, since: today() };
      else if (mode !== 'play' && v.wrong === 0 && s.weak[tag]) delete s.weak[tag];   // 打怪兽 / 复习全对 → 怪兽打败
    });

    // 错题进复习队列（描一描不进）
    results.filter(r => !r.ok && r.q && !r.q.trace).forEach(r => {
      const key = JSON.stringify([r.q.answer, r.q.speak]);
      if (!s.review.some(x => x.key === key)) s.review.push({ key, q: r.q, level, box: 0, due: Date.now() + DAY * BOX_DAYS[0] });
    });
    save();
    return { stars, errors, total, firstClear };
  }

  function dueReviews() { return s.review.filter(x => x.due <= Date.now()); }
  function reviewResult(key, ok) {
    const it = s.review.find(x => x.key === key); if (!it) return;
    if (ok) {
      it.box++;
      if (it.box >= BOX_DAYS.length) s.review = s.review.filter(x => x !== it);   // 毕业
      else it.due = Date.now() + DAY * BOX_DAYS[it.box];
    } else { it.box = 0; it.due = Date.now() + DAY; }
    save();
  }

  function minutesToday() { return s.log.filter(x => x.day === today()).length; }

  window.Store = {
    get: () => s, save, finishRound, dueReviews, reviewResult, minutesToday,
    openReward(id) { if (s.keys > 0 && !s.rewards.includes(id)) { s.keys--; s.rewards.push(id); save(); return true; } return false; },
    reset() { s = blank(); save(); }
  };
})();

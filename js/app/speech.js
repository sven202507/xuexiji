/* 语音朗读（系统自带的中文语音）和简单音效（不需要任何音频文件） */
(function () {
  const synth = window.speechSynthesis;
  let voice = null, rate = 0.85, enabled = true;

  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices();
    voice = vs.find(v => /zh[-_]CN/i.test(v.lang) && /Ting|Xiaoxiao|Yaoyao|Huihui|普通话|Mandarin|Chinese/i.test(v.name))
      || vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

  /* 念一句话；返回 Promise，念完（或超时）才继续 */
  function say(text, opt) {
    opt = opt || {};
    const sub = document.getElementById('subtitle');
    if (sub && !opt.silentText) { sub.textContent = text; sub.classList.add('on'); clearTimeout(sub._t); sub._t = setTimeout(() => sub.classList.remove('on'), 2600); }
    if (!synth || !enabled || !text) return Promise.resolve();
    return new Promise(resolve => {
      if (!opt.queue) synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN'; if (voice) u.voice = voice;
      u.rate = opt.rate || rate; u.pitch = 1.1;
      let done = false; const fin = () => { if (!done) { done = true; resolve(); } };
      u.onend = fin; u.onerror = fin;
      setTimeout(fin, 900 + text.length * 450);
      synth.speak(u);
    });
  }
  function stop() { if (synth) synth.cancel(); }

  /* 音效：用 WebAudio 合成 */
  let ctx = null;
  function tone(freqs, dur, type, gain) {
    if (!enabled) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const t0 = ctx.currentTime;
      freqs.forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.value = f;
        const s = t0 + i * dur * 0.8;
        g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(gain || 0.18, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
        o.connect(g).connect(ctx.destination); o.start(s); o.stop(s + dur + 0.05);
      });
    } catch (e) { /* 没有声音也能玩 */ }
  }
  const sfx = {
    tap: () => tone([660], 0.08, 'triangle', 0.08),
    good: () => tone([660, 880, 1320], 0.14, 'triangle'),
    oops: () => tone([330, 260], 0.16, 'sine', 0.12),
    pop: () => tone([900, 1400], 0.07, 'square', 0.06),
    win: () => tone([523, 659, 784, 1047, 1319], 0.16, 'triangle'),
    card: () => tone([784, 988, 1175, 1568], 0.12, 'sine')
  };

  /* 第一次点屏幕时解锁声音（平板浏览器要求） */
  function unlock() {
    tone([1], 0.01, 'sine', 0.0001);
    if (synth) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); }
  }

  window.Voice = {
    say, stop, sfx, unlock,
    hasVoice: () => !!voice,
    setRate: r => { rate = r; }, setEnabled: v => { enabled = v; if (!v) stop(); }
  };
})();

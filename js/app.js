/* JARVIS — personal assistant PWA. All data stays on the phone (localStorage). $0: no AI API, no server. */
(function () {
  'use strict';
  var KEY = 'jarvis.v1', DAY = 864e5;
  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function dkey(t) { return new Date(t == null ? Date.now() : t).toLocaleDateString('en-CA'); }
  function dayStart(t) { var d = new Date(t == null ? Date.now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function fmtT(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); if (h === 12 && !m) return 'noon'; if (!h && !m) return 'midnight'; return (h % 12 || 12) + (m ? ':' + ('0' + m).slice(-2) : '') + (h < 12 ? 'am' : 'pm'); }
  var WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function plural(n, w, pl) { return n + ' ' + (n === 1 ? w : (pl || w + 's')); }
  function andList(a) { a = a.filter(Boolean); return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  /* "call my mum" -> "call your mum" (JARVIS speaks to you, not as you) */
  function pron(t) {
    var M = { my: 'your', me: 'you', i: 'you', "i'm": "you're", 'im': "you're", "i've": "you've", "i'll": "you'll", "i'd": "you'd", myself: 'yourself', mine: 'yours', am: 'are', our: 'your', us: 'you', we: 'you' };
    return String(t || '').replace(/\b(my|me|i|i'm|im|i've|i'll|i'd|myself|mine|our|us|we)\b/gi, function (w) { return M[w.toLowerCase()] || w; }).replace(/\byou am\b/g, 'you are');
  }
  /* "remind you to call…" vs "remind you about the dentist" */
  function remTo(t) { return /^(the|a|an|your|his|her|their|its|this|that|tomorrow's|today's)\b|^\w+'s\b/i.test(t) || /^(meeting|appointment|dentist|doctor|birthday|bday|deadline|exam|interview|flight|bill|rent|party|wedding|match|class|lecture|event)\b/i.test(t) ? 'about ' + t : 'to ' + t.replace(/^to /, ''); }
  function nameCase(t) { return String(t || '').replace(/\b(with|to|from|for|call|email|text|message|tell|meet|see|ask) ([a-z])([a-z]+)\b/g, function (m0, p, a, b) { var w = a + b; return /^(the|a|an|my|your|me|you|him|her|them|it|us|work|home|lunch|dinner|bed|gym|class|school|office|everyone|team|client|clients|mum|dad|mom|boss|bank|doctor|dentist)$/.test(w) ? m0 : p + ' ' + a.toUpperCase() + b; }); }
  function fmtD(t) {
    var d = dayStart(t), today = dayStart();
    if (d === today) return 'today'; if (d === today + DAY) return 'tomorrow'; if (d === today - DAY) return 'yesterday';
    var x = new Date(t), diff = Math.round((d - today) / DAY);
    if (diff > 1 && diff < 7) return WD[x.getDay()];
    return WD[x.getDay()] + ' ' + x.getDate() + ' ' + MN[x.getMonth()] + (x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : '');
  }
  function when(t) { var d = fmtD(t); return (/^(today|tomorrow|yesterday)$/.test(d) ? d : 'on ' + d) + ' at ' + fmtT(t); }
  function lkr(n) { return 'Rs ' + Math.round(n).toLocaleString('en-LK'); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

  /* ---------- state ---------- */
  var DEF = { name: '', title: 'Sir', chat: [], rems: [], tasks: [], habits: [{ id: 'gym', name: 'Gym', icon: '🏋️' }, { id: 'read', name: 'Read 20 min', icon: '📖' }, { id: 'quran', name: 'Quran', icon: '📗' }], hlog: {}, water: {}, waterGoal: 8, pray: {}, mood: [], sleep: [], spend: [], journal: [], goals: [], topic: '', sent: {}, voice: true, rate: 1, voiceName: '', budget: 0, lastBrief: '', onboard: false, contacts: [], xp: 0, freezes: 1, frozen: {}, nudgeH: 20, lang: 'en-GB', convo: true, mailApp: 'gmail', lastFired: null, gcid: '', gmail: '', neural: false, fx: true, kvoice: 'bm_george', kspeed: 1.05, ai: { provider: 'gemini', key: '', model: '', base: '', mode: 'smart' }, facts: [] };
  var S;
  function load() {
    var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    S = Object.assign(JSON.parse(JSON.stringify(DEF)), raw && typeof raw === 'object' ? raw : {});
    ['chat', 'rems', 'tasks', 'habits', 'mood', 'sleep', 'spend', 'journal', 'goals', 'contacts', 'facts'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
    if (!S.ai || typeof S.ai !== 'object') S.ai = { provider: 'gemini', key: '', model: '', base: '', mode: 'smart' };
    ['hlog', 'water', 'pray', 'sent', 'frozen'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; });
    if (!S.topic) S.topic = 'jarvis-' + Array.from(crypto.getRandomValues(new Uint8Array(12))).map(function (b) { return (b % 36).toString(36); }).join('');
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage full — export a backup'); } }

  /* ---------- voice out (free, built into the phone) ---------- */
  var synth = window.speechSynthesis, voices = [];
  function loadVoices() {
    if (!synth) return; voices = synth.getVoices();
  }
  function bestVoice() {
    if (!voices.length) loadVoices();
    if (S.voiceName) { var v = voices.find(function (x) { return x.name === S.voiceName; }); if (v) return v; }
    var gb = voices.filter(function (x) { return /en[-_]GB/i.test(x.lang); });
    return gb.find(function (x) { return /male|daniel|arthur|george|oliver|rishi|uk english male|gbb|gbd|rjs/i.test(x.name) && !/female/i.test(x.name); }) || gb[0] || voices.find(function (x) { return /^en/i.test(x.lang); }) || null;
  }
  /* ---------- JARVIS neural voice: Kokoro on-device + radio/AI filter ---------- */
  var kw = null, kReady = false, kPct = 0, kQueue = [], kPlaying = false, kGen = 0, kId = 0, kSrc = null, kCb = {};
  function kInit() {
    if (kw || !window.Worker) return;
    try { kw = new Worker('js/tts-worker.js?v=7', { type: 'module' }); } catch (e) { kw = null; return; }
    kw.onmessage = function (e) {
      var d = e.data;
      if (d.type === 'progress') { kPct = d.pct; var el = $('#kst'); if (el) el.textContent = 'downloading ' + kPct + '%'; }
      else if (d.type === 'ready') { kReady = true; var el2 = $('#kst'); if (el2) el2.textContent = 'ready ✓'; if (!S.kAnnounced) { S.kAnnounced = true; save(); speak('Voice systems online, ' + T() + '. How do I sound?'); } }
      else if (d.type === 'error') { kw = null; S.neural = false; save(); toast('Could not load the JARVIS voice: ' + d.msg); }
      else if (d.type === 'audio' || d.type === 'genfail') { var cb = kCb[d.id]; delete kCb[d.id]; if (cb) cb(d); }
    };
    kw.postMessage({ type: 'load' });
  }
  function kGenerate(text) { return new Promise(function (res) { var id = ++kId; kCb[id] = res; kw.postMessage({ type: 'gen', id: id, text: text, voice: S.kvoice, speed: S.kspeed }); }); }
  function fxChain(ctx, src) {
    if (!S.fx) { src.connect(ctx.destination); return; }
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 140;
    var pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 3200; pres.Q.value = 0.9; pres.gain.value = 4;
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3;
    // short modulated delay = the faint metallic "AI" shimmer
    var dl = ctx.createDelay(0.05); dl.delayTime.value = 0.011; var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.35; lg.gain.value = 0.002; lfo.connect(lg); lg.connect(dl.delayTime); lfo.start();
    var wet = ctx.createGain(); wet.gain.value = 0.22;
    // tiny room
    var rv = ctx.createDelay(0.2); rv.delayTime.value = 0.06; var fb = ctx.createGain(); fb.gain.value = 0.18; var rvw = ctx.createGain(); rvw.gain.value = 0.12; rv.connect(fb); fb.connect(rv);
    src.connect(hp); hp.connect(pres); pres.connect(lp); lp.connect(comp);
    lp.connect(dl); dl.connect(wet); wet.connect(comp); lp.connect(rv); rv.connect(rvw); rvw.connect(comp);
    comp.connect(ctx.destination);
    src.onended = function () { try { lfo.stop(); } catch (e) {} };
  }
  function kPlayNext(gen) {
    if (gen !== kGen) return;
    if (!kQueue.length) { kPlaying = false; spokeDone(); return; }
    kPlaying = true;
    var job = kQueue.shift();
    job.then(function (d) {
      if (gen !== kGen) return;
      if (d.type !== 'audio') return kPlayNext(gen);
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var buf = actx.createBuffer(1, d.pcm.length, d.sr); buf.copyToChannel(d.pcm, 0);
      var src = actx.createBufferSource(); src.buffer = buf; fxChain(actx, src); kSrc = src;
      document.body.classList.add('speaking');
      src.onended = (function (o) { return function () { if (o) o(); kPlayNext(gen); }; })(src.onended);
      src.start();
    });
  }
  function kStop() { kGen++; kQueue = []; kPlaying = false; if (kSrc) try { kSrc.stop(); } catch (e) {} kSrc = null; }
  function spokeDone() { document.body.classList.remove('speaking'); if (relisten) { relisten = false; setTimeout(function () { if (!listening && view === 'talk') listen(); }, 250); } }
  function speakText(text) { return text.replace(/<[^>]+>/g, ' ').replace(/[•·]/g, ',').replace(/Rs (\d)/g, '$1 rupees').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\uFE0F]/gu, '').replace(/\bJARVIS\b/g, 'Jarvis').replace(/\s+/g, ' ').trim(); }
  function speak(text) {
    if (!S.voice) return;
    if (S.neural && kReady && kw) {
      if (synth) synth.cancel(); kStop();
      var gen = kGen, parts = speakText(text).match(/[^.!?;]+[.!?;]*/g) || [];
      var chunks = []; parts.forEach(function (p) { p = p.trim(); if (!p) return; if (chunks.length && (chunks[chunks.length - 1] + ' ' + p).length < 160) chunks[chunks.length - 1] += ' ' + p; else chunks.push(p); });
      chunks.slice(0, 8).forEach(function (c) { kQueue.push(kGenerate(c)); });
      kPlayNext(gen); return;
    }
    if (!synth) return;
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(speakText(text));
      var v = bestVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = S.rate || 1; u.pitch = 0.9;
      u.onstart = function () { document.body.classList.add('speaking'); };
      u.onend = u.onerror = spokeDone;
      synth.speak(u);
    } catch (e) {}
  }

  /* ---------- voice in (free Web Speech API) ---------- */
  var relisten = false, pend = null, lastSnap = null;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, listening = false;
  function listen() {
    if (!SR) { toast('Voice input needs Chrome on Android. You can type instead.'); $('#inp').focus(); return; }
    if (listening) { try { rec.stop(); } catch (e) {} return; }
    if (synth) synth.cancel(); kStop();
    rec = new SR(); rec.lang = S.lang || 'en-GB'; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
    var final = '', alts = [];
    rec.onstart = function () { listening = true; document.body.classList.add('listening'); setLive('Listening…'); beep(880); };
    rec.onresult = function (e) {
      var interim = ''; final = '';
      for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) { final += e.results[i][0].transcript; alts = Array.from(e.results[i]).map(function (a) { return a.transcript; }); } else interim += e.results[i][0].transcript; }
      setLive(final || interim);
    };
    rec.onerror = function (e) { if (e.error === 'not-allowed') toast('Microphone blocked. Allow mic access for this site in Chrome settings.'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Voice error: ' + e.error); };
    rec.onend = function () { listening = false; document.body.classList.remove('listening'); setLive(''); if (final.trim()) handle(bestAlt(final.trim(), alts)); };
    try { rec.start(); } catch (e) { listening = false; }
  }
  /* speech engines return several guesses; take the first one that is an actual command */
  function bestAlt(first, alts) {
    if (pend || alts.length < 2) return first;
    if (JP.parse(first).intent !== 'unknown') return first;
    for (var i = 1; i < alts.length; i++) { var a = alts[i].trim(); if (a && JP.parse(a).intent !== 'unknown') return a; }
    return first;
  }
  function setLive(t) { var el = $('#live'); if (el) el.textContent = t; }
  var actx;
  function beep(f) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); var o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(.08, actx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .18); o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + .2); } catch (e) {} }

  /* ---------- reminders → phone push via ntfy.sh (free) ---------- */
  var WINDOW = 3 * DAY - 10 * 60e3; // ntfy.sh allows scheduling up to 3 days ahead
  function seq(rid, t) { return 'j' + rid + '-' + Math.floor(t / 60e3).toString(36); }
  function ntfy(path, opts) { return fetch('https://ntfy.sh/' + S.topic + path, opts).then(function (r) { if (!r.ok) throw new Error('ntfy ' + r.status); return r; }); }
  var syncing = false;
  function syncPush() {
    if (syncing || !S.pushOn || !navigator.onLine) return Promise.resolve();
    syncing = true; S.nudgeSig = S.nudgeSig || {};
    var now = Date.now(), want = {}, jobs = [];
    S.rems.forEach(function (r) {
      if (r.off) return;
      JP.occurrences(r, now + 15e3, now + WINDOW).slice(0, 40).forEach(function (t) { if (r.habit && habitDoneOn(r.habit, dkey(t))) return; want[seq(r.id, t)] = { t: t, r: r }; });
    });
    // Duolingo-style "streak at risk" nudge each evening, skipped once today's habits are done
    if (S.habits.length && S.nudgeH != null) for (var dd = 0; dd < 3; dd++) { var nt = dayStart(now + dd * DAY) + S.nudgeH * 3600e3; if (nt > now + 15e3 && nt < now + WINDOW && !(dd === 0 && allHabitsDone())) want['jn' + dkey(nt).replace(/-/g, '')] = { t: nt, nudge: true }; }
    // keep-alive: if JARVIS isn't opened for ~3 days, remind to open it so recurring reminders keep flowing
    if (S.rems.some(function (r) { return r.recur && !r.off; })) { var ka = now + WINDOW - 60e3; want['jkeep'] = { t: ka, keep: true }; }
    Object.keys(S.sent).forEach(function (k) { if (!want[k] && S.sent[k] > now) jobs.push(function () { return ntfy('/' + k, { method: 'DELETE' }).then(function () { delete S.sent[k]; }); }); else if (S.sent[k] <= now) delete S.sent[k]; });
    Object.keys(want).forEach(function (k) {
      var w = want[k], body = w.keep ? 'Open me once so I can keep your recurring reminders running, ' + S.title + '.' : w.nudge ? nudgeText() : w.r.text;
      if (S.sent[k] === w.t && (!w.nudge || S.nudgeSig[k] === body)) return;
      if (w.nudge) S.nudgeSig[k] = body;
      jobs.push(function () {
        return ntfy('/' + k, { method: 'POST', body: body, headers: { 'Title': w.keep ? 'JARVIS — check in' : w.nudge ? 'JARVIS — streak at risk' : w.r.alarm ? 'JARVIS ALARM' : 'JARVIS', 'At': String(Math.floor(w.t / 1000)), 'Tags': w.keep ? 'robot' : w.nudge ? 'fire' : w.r.alarm ? 'rotating_light,alarm_clock' : 'bell', 'Priority': w.keep ? '3' : (w.r && w.r.alarm) ? '5' : '4', 'Click': location.href.split('#')[0] } })
          .then(function () { S.sent[k] = w.t; });
      });
    });
    var i = 0, errs = 0;
    function next() { if (i >= jobs.length) return Promise.resolve(); return jobs[i++]().catch(function () { errs++; }).then(next); }
    return next().then(function () { syncing = false; save(); updPushBadge(errs); }, function () { syncing = false; });
  }
  function updPushBadge(errs) { var el = $('#pushst'); if (el) el.textContent = errs ? 'sync issue — will retry' : 'synced ' + fmtT(Date.now()); }

  /* in-app alerts while JARVIS is open */
  var fired = {};
  function tick() {
    var now = Date.now();
    S.rems.forEach(function (r) {
      if (r.off) return;
      JP.occurrences(r, now - 60e3, now).forEach(function (t) {
        var k = r.id + t; if (fired[k] || (r.done && r.done >= t)) return; fired[k] = 1; r.done = t;
        if (!r.recur) r.off = true;
        if (r.habit && habitDoneOn(r.habit, dkey())) return;
        S.lastFired = { text: r.text, alarm: !!r.alarm, t: now };
        say((r.alarm ? '⏰ ' : '🔔 ') + cap(r.text) + ', ' + S.title + '.', true, false, [{ l: 'Snooze 10 min', say: 'snooze' }]);
        if (r.alarm) ring(r.text); else if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        save(); render();
      });
    });
    if ($('#clock')) $('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  /* ---------- the brain ---------- */
  function T() { return S.title; }
  function findBy(arr, q, field) {
    q = (q || '').toLowerCase(); if (!q) return null; field = field || 'text';
    var words = q.split(/\s+/).filter(function (w) { return w.length > 2; });
    var best = null, bs = 0;
    arr.forEach(function (x) {
      var t = String(x[field]).toLowerCase(), sc = t === q ? 100 : t.indexOf(q) >= 0 ? 50 : 0;
      words.forEach(function (w) { if (t.indexOf(w) >= 0) sc += 10; });
      if (sc > bs) { bs = sc; best = x; }
    });
    return best;
  }
  function recurTxt(R) {
    if (!R) return '';
    var hm = fmtT(new Date(2000, 0, 1, R.h, R.m));
    return R.t === 'daily' ? 'every day at ' + hm : R.t === 'weekdays' ? 'every weekday at ' + hm : R.t === 'weekly' ? 'every ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][R.dow] + ' at ' + hm : 'every ' + (R.n === 1 ? 'hour' : R.n + ' hours');
  }
  function nextOcc(r) { var o = JP.occurrences(r, Date.now(), Date.now() + 400 * DAY); return o[0]; }
  function todayHabits() { var d = dkey(); return S.habits.map(function (h) { return { h: h, done: !!(S.hlog[d] && S.hlog[d][h.id]) }; }); }
  function streak(test) { var n = 0, t = Date.now(); if (!test(dkey(t))) t -= DAY; while (test(dkey(t)) && n < 999) { n++; t -= DAY; } return n; }
  function markHabit(id) { var d = dkey(); S.hlog[d] = S.hlog[d] || {}; S.hlog[d][id] = 1; }

  /* ---------- habits, Duolingo style ---------- */
  function habitDoneOn(id, d) { return !!(S.hlog[d] && S.hlog[d][id]); }
  function anyDone(d) { var l = S.hlog[d]; return !!(l && S.habits.some(function (h) { return l[h.id]; })); }
  function allHabitsDone(d) { d = d || dkey(); return S.habits.length > 0 && S.habits.every(function (h) { return habitDoneOn(h.id, d); }); }
  function dayOk(d) { return anyDone(d) || !!S.frozen[d]; }
  function bigStreak() { var n = 0, t = Date.now(); if (!dayOk(dkey(t))) t -= DAY; while (dayOk(dkey(t)) && n < 3650) { if (anyDone(dkey(t))) n++; t -= DAY; } return n; }
  function hStreak(id) { var n = 0, t = Date.now(); if (!habitDoneOn(id, dkey(t))) t -= DAY; while ((habitDoneOn(id, dkey(t)) || S.frozen[dkey(t)]) && n < 3650) { if (habitDoneOn(id, dkey(t))) n++; t -= DAY; } return n; }
  function hBest(id) { var keys = Object.keys(S.hlog).sort(), best = 0, run = 0, prev = null; keys.forEach(function (d) { if (!habitDoneOn(id, d)) return; run = prev && (new Date(d) - new Date(prev)) <= DAY * 1.1 ? run + 1 : 1; prev = d; if (run > best) best = run; }); return best; }
  var LV = [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200, 6600, 8200, 10000];
  function level() { var l = 1; LV.forEach(function (x, i) { if (S.xp >= x) l = i + 1; }); var cur = LV[l - 1], nx = LV[l] || cur + 2000; return { l: l, pct: Math.round((S.xp - cur) / (nx - cur) * 100), next: nx }; }
  function league() { var l = level().l; return l >= 12 ? 'Diamond' : l >= 9 ? 'Obsidian' : l >= 7 ? 'Ruby' : l >= 5 ? 'Gold' : l >= 3 ? 'Silver' : 'Bronze'; }
  /* use streak freezes for missed days (on open) */
  function applyFreezes() {
    var y = dayStart() - DAY, miss = [], t = y;
    while (!dayOk(dkey(t)) && miss.length < 3) { miss.push(dkey(t)); t -= DAY; }
    if (!miss.length || !anyDone(dkey(t))) return;
    if (miss.length <= S.freezes) { miss.forEach(function (d) { S.frozen[d] = 1; }); S.freezes -= miss.length; S.freezeMsg = '🧊 Streak freeze used for ' + miss.length + ' missed day' + (miss.length > 1 ? 's' : '') + '. Your streak survives, ' + T() + '. Freezes left: ' + S.freezes + '.'; }
  }
  function nudgeText() {
    var st = bigStreak(), left = S.habits.filter(function (h) { return !habitDoneOn(h.id, dkey()); }).map(function (h) { return h.name; });
    return st ? '🔥 Your ' + st + '-day streak ends at midnight. Still to do: ' + left.join(', ') + '.' : 'Start a streak today: ' + left.slice(0, 3).join(', ') + '.';
  }
  /* mark/unmark: returns reward text */
  function setHabit(id, on) {
    var d = dkey(), before = anyDone(d), wasAll = allHabitsDone(d);
    S.hlog[d] = S.hlog[d] || {};
    if (!!S.hlog[d][id] === on) return '';
    S.hlog[d][id] = on ? 1 : 0;
    var gain = 10 + (on && !wasAll && allHabitsDone(d) ? 20 : 0) + (on && !before ? 5 : 0);
    S.xp = Math.max(0, S.xp + (on ? gain : -10));
    if (!on) { syncPush(); return ''; }
    var st = bigStreak(), msg = '+' + gain + ' XP';
    if (!before) { if ([7, 14, 30, 50, 100, 365].indexOf(st) >= 0 && S.freezes < 2) { S.freezes++; msg += ' · 🧊 streak freeze earned'; } }
    celebrate(id, gain, st, !before, allHabitsDone(d) && !wasAll);
    syncPush();
    return msg;
  }
  function celebrate(id, gain, st, firstToday, perfect) {
    var h = S.habits.find(function (x) { return x.id === id; }) || { name: '' };
    if (navigator.vibrate) navigator.vibrate([20, 40, 60]);
    chime(perfect ? [523, 659, 784, 1047] : firstToday ? [523, 784, 1047] : [659, 988]);
    var o = document.createElement('div'); o.className = 'cele' + (firstToday || perfect ? ' big' : '');
    o.innerHTML = (firstToday || perfect ? '<div class="flame">🔥</div><div class="stn">' + st + '</div><div class="stl">day streak' + (perfect ? ' · perfect day!' : '') + '</div>' : '<div class="chk">✓</div><div class="stl">' + esc(h.name) + '</div>') + '<div class="xp">+' + gain + ' XP</div>' +
      Array.from({ length: 24 }, function (_, i) { return '<i style="--x:' + (Math.random() * 100) + '%;--d:' + (Math.random() * .6) + 's;--c:' + ['#3ee6ff', '#ffb52e', '#43f0a4', '#ff6b9a'][i % 4] + '"></i>'; }).join('');
    document.body.appendChild(o); o.addEventListener('click', function () { o.remove(); });
    setTimeout(function () { o.classList.add('out'); setTimeout(function () { o.remove(); }, 400); }, firstToday || perfect ? 2200 : 1100);
  }
  function chime(notes) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); notes.forEach(function (f, i) { var o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + i * .09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(.12, t0 + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + .35); o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + .4); }); } catch (e) {} }

  /* ---------- alarm ringing (while JARVIS is open) ---------- */
  var ringT = null;
  function ring(text) {
    stopRing();
    var o = document.createElement('div'); o.className = 'ringer'; o.id = 'ringer';
    o.innerHTML = '<div class="rt">' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</div><div class="rx">' + esc(cap(text)) + '</div>' + reactor(true) + '<div class="row2"><button class="btn" id="rsn">Snooze 10 min</button><button class="btn danger" id="rst">Stop</button></div><p class="mut c">Or say "snooze" / "stop"</p>';
    document.body.appendChild(o);
    o.querySelector('#rsn').onclick = function () { handle('snooze'); };
    o.querySelector('#rst').onclick = function () { handle('stop'); };
    var k = 0; ringT = setInterval(function () { chime([880, 660, 880, 660]); if (navigator.vibrate) navigator.vibrate([400, 200, 400]); if (++k > 60) stopRing(); }, 1500);
  }
  function stopRing() { if (ringT) clearInterval(ringT); ringT = null; var o = $('#ringer'); if (o) o.remove(); if (navigator.vibrate) navigator.vibrate(0); }

  /* ---------- connectors: Gmail, WhatsApp, Keep, Calendar, phone, Maps (deep links, $0, no logins) ---------- */
  function contact(name) { name = (name || '').toLowerCase().trim(); if (!name) return null; return S.contacts.find(function (c) { return c.name.toLowerCase() === name || (c.alias || []).indexOf(name) >= 0; }) || findBy(S.contacts, name, 'name'); }
  function waNum(p) { p = String(p).replace(/[^\d+]/g, ''); if (/^0\d{9}$/.test(p)) p = '94' + p.slice(1); return p.replace(/^\+/, ''); }
  function gcalDate(t, allDay) { var d = new Date(t); if (allDay) return d.toISOString().slice(0, 10).replace(/-/g, ''); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function link(url) { return url; }
  /* open now if we're still inside the user's tap; otherwise give a button (browsers block pop-ups from voice) */
  function openUrl(u) { try { if (navigator.userActivation && navigator.userActivation.isActive) { window.open(u, '_blank', 'noopener'); return true; } } catch (e) {} return false; }
  function shareNote(title, text) {
    if (navigator.share) return navigator.share({ title: title, text: text }).then(function () { return true; }, function () { return false; });
    return Promise.resolve(false);
  }

  var ACK = ['Done, {T}.', 'Noted, {T}.', 'Consider it done, {T}.', 'Logged, {T}.', 'As you wish, {T}.', 'Very good, {T}.'];
  function ack() { return pick(ACK).replace('{T}', T()); }

  function briefing() {
    var now = Date.now(), h = new Date().getHours(), parts = [];
    var g = h < 5 ? 'Burning the midnight oil, ' : h < 12 ? 'Good morning, ' : h < 17 ? 'Good afternoon, ' : 'Good evening, ';
    parts.push(g + T() + (S.name ? '' : '') + '. It is ' + fmtT(now) + '.');
    var upcoming = S.rems.filter(function (r) { return !r.off; }).map(function (r) { return { r: r, t: nextOcc(r) }; }).filter(function (x) { return x.t && x.t < dayStart() + DAY; }).sort(function (a, b) { return a.t - b.t; });
    parts.push(upcoming.length ? 'You have ' + plural(upcoming.length, 'reminder') + ' left today: ' + andList(upcoming.slice(0, 4).map(function (x) { return x.r.text + ' at ' + fmtT(x.t); })) + '.' : 'You have no more reminders today.');
    var open = S.tasks.filter(function (t) { return !t.done; }), due = open.filter(function (t) { return t.due && t.due < dayStart() + DAY; });
    if (open.length) parts.push(open.length + ' open task' + (open.length > 1 ? 's' : '') + (due.length ? ', ' + due.length + ' due today or overdue: ' + due.slice(0, 3).map(function (t) { return t.text; }).join(', ') : '') + '.');
    var pd = S.pray[dkey()] || {}, pc = PRAYERS.filter(function (p) { return pd[p]; }).length;
    if (pc < 5 && h >= 5) parts.push(pc + ' of 5 prayers logged.');
    var hb = todayHabits().filter(function (x) { return !x.done; });
    if (hb.length && h >= 9) parts.push('Habits still open: ' + hb.map(function (x) { return x.h.name; }).join(', ') + '.');
    var w = S.water[dkey()] || 0; if (h >= 11 && w < S.waterGoal) parts.push('Water: ' + w + ' of ' + S.waterGoal + ' glasses.');
    var sl = S.sleep.filter(function (x) { return x.d === dkey(); })[0];
    if (!sl && h < 12) parts.push('How many hours did you sleep? Say "I slept 7 hours".');
    var gl = S.goals.filter(function (x) { return !x.done && x.by; }).sort(function (a, b) { return a.by - b.by; })[0];
    if (gl) { var dl = Math.ceil((gl.by - now) / DAY); parts.push('Your goal "' + cap(gl.text) + '" is ' + (gl.pct || 0) + '% complete, with ' + plural(dl, 'day') + ' to go.'); }
    return parts.join(' ');
  }

  function weekStats(offset) {
    var end = dayStart() + DAY - offset * 7 * DAY, start = end - 7 * DAY, days = [];
    for (var t = start; t < end; t += DAY) days.push(dkey(t + 3600e3));
    var inR = function (x) { return x.t >= start && x.t < end; };
    var moods = S.mood.filter(inR), sleeps = S.sleep.filter(function (x) { return days.indexOf(x.d) >= 0; }), sp = S.spend.filter(inR);
    var avg = function (a, f) { return a.length ? a.reduce(function (s, x) { return s + f(x); }, 0) / a.length : null; };
    var prayers = days.reduce(function (s, d) { var p = S.pray[d] || {}; return s + PRAYERS.filter(function (k) { return p[k]; }).length; }, 0);
    var habits = {}; S.habits.forEach(function (h) { habits[h.name] = days.filter(function (d) { return S.hlog[d] && S.hlog[d][h.id]; }).length; });
    var cats = {}; sp.forEach(function (x) { cats[x.cat] = (cats[x.cat] || 0) + x.amt; });
    var water = avg(days.map(function (d) { return S.water[d] || 0; }), function (x) { return x; });
    return { mood: avg(moods, function (x) { return x.score; }), moodN: moods.length, sleep: avg(sleeps, function (x) { return x.h; }), sleepN: sleeps.length, spend: sp.reduce(function (s, x) { return s + x.amt; }, 0), cats: cats, prayers: prayers, habits: habits, water: water, tasksDone: S.tasks.filter(function (x) { return x.done && x.done >= start && x.done < end; }).length, journal: S.journal.filter(inR).length, days: days };
  }
  function review(focus) {
    var a = weekStats(0), b = weekStats(1), out = [];
    function cmp(x, y, unit, hiGood) { if (x == null) return ''; if (y == null) return ''; var d = x - y; if (Math.abs(d) < 0.25) return ' (about the same as last week)'; return ' (' + (d > 0 ? 'up ' : 'down ') + Math.abs(d).toFixed(1) + unit + ' on last week' + ((d > 0) === hiGood ? ' — nicely done' : '') + ')'; }
    if (!focus || focus === 'sleep') out.push(a.sleep != null ? 'Sleep averaged ' + a.sleep.toFixed(1) + ' hours over ' + plural(a.sleepN, 'night') + cmp(a.sleep, b.sleep, 'h', true) + '.' + (a.sleep < 6.5 ? ' That is below what you need, ' + T() + '. An earlier night would not go amiss.' : '') : 'No sleep logged this week.');
    if (!focus || focus === 'mood') out.push(a.mood != null ? 'Mood averaged ' + a.mood.toFixed(1) + ' out of 10' + cmp(a.mood, b.mood, '', true) + '.' : 'No mood check-ins this week.');
    if (focus) return out.join(' ');
    out.push('Prayers logged: ' + a.prayers + ' of 35.');
    var hk = Object.keys(a.habits); if (hk.length) out.push('Habits: ' + andList(hk.map(function (k) { return k + ' on ' + a.habits[k] + ' of 7 days'; })) + '.');
    out.push('Water averaged ' + (a.water || 0).toFixed(1) + ' glasses a day.');
    out.push('You finished ' + a.tasksDone + ' task' + (a.tasksDone === 1 ? '' : 's') + ' and wrote ' + a.journal + ' journal entr' + (a.journal === 1 ? 'y' : 'ies') + '.');
    var ck = Object.keys(a.cats).sort(function (x, y) { return a.cats[y] - a.cats[x]; });
    out.push('Spending: ' + lkr(a.spend) + (ck.length ? ', mostly ' + ck.slice(0, 2).map(function (k) { return k.toLowerCase() + ' (' + lkr(a.cats[k]) + ')'; }).join(' and ') : '') + (b.spend ? cmp(a.spend / 1000, b.spend / 1000, 'k rupees', false) : '') + '.');
    // correlation insight
    var pairs = S.mood.filter(function (m) { return m.t > Date.now() - 30 * DAY; }).map(function (m) { var s = S.sleep.filter(function (x) { return x.d === dkey(m.t); })[0]; return s ? [s.h, m.score] : null; }).filter(Boolean);
    if (pairs.length >= 5) {
      var lo = pairs.filter(function (p) { return p[0] < 7; }), hi = pairs.filter(function (p) { return p[0] >= 7; });
      if (lo.length && hi.length) { var ml = lo.reduce(function (s, p) { return s + p[1]; }, 0) / lo.length, mh = hi.reduce(function (s, p) { return s + p[1]; }, 0) / hi.length; if (mh - ml >= 1) out.push('Observation: on days after 7+ hours of sleep your mood runs ' + (mh - ml).toFixed(1) + ' points higher. I would protect the bedtime, ' + T() + '.'); }
    }
    var gs = S.goals.filter(function (g) { return !g.done; });
    if (gs.length) out.push('Goals: ' + andList(gs.map(function (g) { return '"' + cap(g.text) + '" is ' + (g.pct || 0) + '% complete'; })) + '.');
    var weakest = hk.sort(function (x, y) { return a.habits[x] - a.habits[y]; })[0];
    if (weakest && a.habits[weakest] < 4) out.push('Suggested focus for next week: ' + weakest + '. Shall I set a daily reminder for it?');
    return out.join(' ');
  }

  function dur(ms) { var m = Math.round(ms / 60e3), h = Math.floor(m / 60); return andList([h ? plural(h, 'hour') : '', m % 60 ? plural(m % 60, 'minute') : '']) || 'less than a minute'; }
  function habitIcon(n) { var M = [[/gym|workout|exercise|run|walk|push|lift|yoga|stretch/, '🏋️'], [/read|book/, '📖'], [/quran|surah|dua|dhikr|pray/, '📗'], [/water|drink/, '💧'], [/meditat|breath|mind/, '🧘'], [/sleep|bed/, '😴'], [/journal|write/, '✍️'], [/code|study|learn|course|language/, '🧠'], [/sugar|junk|smok|phone|social|scroll/, '🚫'], [/vitamin|pill|medic/, '💊'], [/clean|tidy|bed/, '🧹'], [/save|money|budget/, '💰']]; for (var i = 0; i < M.length; i++) if (M[i][0].test(n.toLowerCase())) return M[i][1]; return '⭐'; }
  function load2() { ['chat', 'rems', 'tasks', 'habits', 'mood', 'sleep', 'spend', 'journal', 'goals', 'contacts'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; }); ['hlog', 'water', 'pray', 'sent', 'frozen'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; }); }
  var CAN = [
    [/messag|whatsapp|text|sms/, 'Yes, ' + '{T}' + '. Say "WhatsApp mum saying I am on my way" and I will open WhatsApp with the message ready; you tap send. I cannot press send myself.', 'WhatsApp mum saying I am on my way'],
    [/email|mail|gmail|inbox/, 'Yes. Say "email Ushan saying the deck is ready" to draft it in Gmail, or "check my email" to open your inbox. I cannot read your emails aloud.', 'Check my email'],
    [/remind|alarm|wake|alert/, 'Certainly. "Remind me to call mum at 6pm", "wake me up at 5:30", or "remind me every day at 9pm to journal".', 'Wake me up at 5:30am'],
    [/habit|streak|track/, 'Yes. "New habit meditate every day at 7am", then "done meditate". See the Habits tab for streaks and XP.', 'My streaks'],
    [/note|keep|list/, 'Yes. "Add milk to my shopping list" or "keep note: …" sends it to Google Keep.', 'Add milk to my shopping list'],
    [/calendar|meeting|event|schedul/, 'Yes. "Meeting with Sahan tomorrow at 3" adds it to Google Calendar and reminds you 30 minutes before.', 'Meeting with Sahan tomorrow at 3pm'],
    [/call|phone|ring/, 'Yes. "Call mum". Save numbers with "save mum number 077…" or Settings → Contacts.', 'Call mum'],
    [/hear|listen|understand|talk/, 'Yes, {T}. Tap the reactor and speak, or type.', 'Help'],
    [/spend|money|expense|budget/, 'Yes. "Spent 1500 on lunch", then "how much did I spend this week".', 'How much did I spend this week'],
    [/music|play|song|youtube|spotify|quran|surah/, 'Yes. "Play Surah Rahman" opens it on YouTube.', 'Play Surah Rahman'],
    [/map|direction|navigat|where/, 'Yes. "Navigate to Galle Face" or "nearest mosque".', 'Nearest mosque']
  ];
  function canDo(q) {
    for (var i = 0; i < CAN.length; i++) if (CAN[i][0].test(q)) { acts = [{ l: 'Try: ' + CAN[i][2], say: CAN[i][2] }]; return CAN[i][1].replace('{T}', T()); }
    acts = [{ l: 'Show commands', say: 'help' }];
    return 'Not yet, ' + T() + '. I am not a full AI, so I only know set commands. Here is what I can do.';
  }
  var SUG = ['Remind me to … at 5pm', 'Wake me up at 6am', 'WhatsApp mum saying …', 'Email … saying …', 'Add task …', 'Done …', 'Spent 500 on …', 'I slept 7 hours', 'Briefing', 'My streaks', 'Add … to my shopping list', 'Call …', 'Help'];
  function suggest(text) {
    var w = JP.norm(text).split(' '), sc = SUG.map(function (c) { var cw = c.toLowerCase().split(/\W+/), n = 0; w.forEach(function (x) { if (x.length > 2 && cw.some(function (y) { return y.length > 2 && (y.indexOf(x.slice(0, 4)) === 0 || x.indexOf(y.slice(0, 4)) === 0); })) n++; }); return [n, c]; });
    var top = sc.filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 3).map(function (x) { return x[1]; });
    return top.length ? top : ['Help', 'Briefing'];
  }
  /* ---------- live Google connector (Gmail, Calendar, Tasks) ---------- */
  var G_INT = ['checkMail', 'mailQ', 'mailRead', 'mailMark', 'email', 'reply', 'calendar', 'calQ', 'keep', 'listQ', 'task', 'listTasks', 'briefing', 'greet'];
  var lastMail = [];
  function gConnect(fresh) {
    return JG.connect(S.gcid, S.gmail, fresh).then(function () { return JG.me().then(function (em) { S.gmail = em; save(); return em; }); });
  }
  function relDay(w) {
    var now = new Date(), t0 = dayStart(), dn = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    w = (w || 'today').toLowerCase().replace(/^(on|for) /, '');
    if (w === 'tomorrow') return [t0 + DAY, t0 + 2 * DAY, 'tomorrow'];
    if (/week/.test(w)) return [Date.now(), t0 + 7 * DAY, 'over the next 7 days'];
    var i = dn.indexOf(w.replace(/s$/, '')); if (i >= 0) { var df = (i - now.getDay() + 7) % 7 || 7; return [t0 + df * DAY, t0 + (df + 1) * DAY, 'on ' + cap(dn[i])]; }
    var pw = JP.parseWhen(w, now); if (pw) { var ds = dayStart(pw.date.getTime()); return [ds, ds + DAY, fmtD(ds).toLowerCase() === 'today' ? 'today' : 'on ' + fmtD(ds)]; }
    return [Date.now(), t0 + DAY, 'for the rest of today'];
  }
  function mailLine(m, i) { return (i + 1) + '. ' + m.from + ': ' + m.subject; }
  function gRun(r, text) {
    acts = null; setLive('Working…'); document.body.classList.add('thinking');
    gExec(r, text).then(function (out) {
      document.body.classList.remove('thinking'); setLive('');
      save(); render(); if (pend && S.convo) relisten = true; say(out, false, false, acts);
    });
  }
  function gExec(r, text) {
    var now = Date.now();
    var p;
    switch (r.intent) {
      case 'greet': case 'briefing':
        p = Promise.all([JG.mail('is:unread in:inbox category:primary', 3).catch(function () { return null; }), JG.events(Date.now(), dayStart() + DAY).catch(function () { return null; })]).then(function (x) {
          var b = briefing(), m = x[0], ev = x[1];
          if (ev) b += ev.length ? ' On your calendar: ' + ev.map(function (e) { return e.title + (e.allDay ? '' : ' at ' + fmtT(e.t)); }).join('; ') + '.' : ' Nothing else on your calendar today.';
          if (m) { lastMail = m.list; b += m.list.length ? ' You have ' + (m.total > 3 ? 'about ' + m.total : m.list.length) + ' unread email' + (m.list.length > 1 ? 's' : '') + ', latest from ' + m.list.slice(0, 2).map(function (q) { return q.from; }).join(' and ') + '.' : ' Inbox is clear.'; }
          return b;
        }); break;
      case 'checkMail':
        p = JG.mail('is:unread in:inbox category:primary', 5).then(function (m) { lastMail = m.list; if (!m.list.length) return 'No unread emails in your primary inbox, ' + T() + '.';
          acts = [{ l: 'Read the first', say: 'read the latest email' }, { l: 'Mark all read', say: 'mark all as read' }, { l: 'Open Gmail', u: 'https://mail.google.com/mail/u/0/#inbox' }];
          return 'You have ' + (m.total > 5 ? 'about ' + m.total + ' unread. The latest 5' : m.list.length + ' unread') + ': ' + m.list.map(mailLine).join('; ') + '.'; }); break;
      case 'mailQ':
        var q = r.from ? 'from:(' + r.from + ')' : r.q;
        p = JG.mail(q, 5).then(function (m) { lastMail = m.list; if (!m.list.length) return 'Nothing found for ' + (r.from ? 'emails from ' + r.from : '"' + r.q + '"') + ', ' + T() + '.';
          acts = [{ l: 'Read the first', say: 'read the latest email' }];
          return 'Found ' + m.list.length + (m.total > 5 ? ' of about ' + m.total : '') + ': ' + m.list.map(function (x, i) { return mailLine(x, i) + ' (' + fmtD(x.t) + ')' + (x.unread ? ' •new' : ''); }).join('; ') + '.'; }); break;
      case 'mailRead':
        p = (lastMail.length ? Promise.resolve({ list: lastMail }) : JG.mail('in:inbox category:primary', 1)).then(function (m) { var x = m.list[0]; if (!x) return 'Your inbox is empty, ' + T() + '.';
          JG.markRead([x.id]).catch(function () {}); lastMail = lastMail.slice(1);
          acts = [{ l: 'Reply…', say: 'reply to ' + x.from.split(' ')[0].toLowerCase() + ' saying …' }, { l: 'Open in Gmail', u: 'https://mail.google.com/mail/u/0/#inbox/' + x.thread }];
          S.lastMailFrom = { name: x.from, raw: x.fromRaw, thread: x.thread, subject: x.subject };
          return 'From ' + x.from + ', ' + fmtD(x.t).toLowerCase() + ': "' + x.subject + '". ' + x.snippet + (x.snippet.length > 150 ? '…' : ''); }); break;
      case 'mailMark':
        p = JG.mail('is:unread in:inbox', 50).then(function (m) { return JG.markRead(m.list.map(function (x) { return x.id; })).then(function () { return 'Marked ' + m.list.length + ' emails as read, ' + T() + '.'; }); }); break;
      case 'email': case 'reply':
        var body = cap(r.body || '') + (r.body && !/[.!?]$/.test(r.body) ? '.' : '');
        if (!body) { p = Promise.resolve('What should the email say, ' + T() + '? Try "email ' + r.to + ' saying …".'); break; }
        var lm = r.intent === 'reply' && S.lastMailFrom && S.lastMailFrom.name.toLowerCase().indexOf(r.to.toLowerCase()) >= 0 ? S.lastMailFrom : null;
        var c = contact(r.to);
        p = (/@/.test(r.to) ? Promise.resolve(r.to) : lm ? Promise.resolve((lm.raw.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0]) : c && c.email ? Promise.resolve(c.email) : JG.findEmail(r.to)).then(function (addr) {
          if (!addr) return 'I could not find an email address for ' + cap(r.to) + ' in your mail, ' + T() + '. Say "' + r.to + '\'s email is …" and I will remember it.';
          var subj = lm ? (/^re:/i.test(lm.subject) ? lm.subject : 'Re: ' + lm.subject) : cap(body.split(' ').slice(0, 7).join(' ').replace(/[.,!?]$/, ''));
          if (!c && !/@/.test(r.to)) storeContact(cap(r.to), null, addr);
          pend = { k: 'send', to: addr, subj: subj, body: body + (S.sig ? '\n\n' + S.sig : ''), thread: lm && lm.thread };
          acts = [{ l: '✓ Send', say: 'yes send it' }, { l: 'Cancel', say: 'cancel' }];
          return 'Draft to ' + addr + (lm ? ' (reply)' : '') + ': subject "' + subj + '", "' + body + '". Shall I send it, ' + T() + '?';
        }); break;
      case 'calQ':
        var rd = relDay(r.when);
        p = JG.events(rd[0], rd[1]).then(function (ev) { if (!ev.length) return 'Your calendar is clear ' + rd[2] + ', ' + T() + '.';
          return 'You have ' + ev.length + ' event' + (ev.length > 1 ? 's' : '') + ' ' + rd[2] + ': ' + ev.map(function (e) { return e.title + (e.allDay ? ' (all day)' : ' at ' + fmtT(e.t)) + (/week/.test(r.when) ? ' ' + fmtD(e.t) : '') + (e.where ? ', ' + e.where : ''); }).join('; ') + '.'; }); break;
      case 'calendar':
        p = JG.addEvent(cap(r.text), r.at, !r.hasTime, 60, r.recur).then(function (ev) { acts = [{ l: 'View in Calendar', u: ev.htmlLink }, { l: 'Undo', say: 'delete event ' + ev.id }];
          return 'Added to your Google Calendar: ' + cap(r.text) + ', ' + (r.hasTime ? when(r.at) : fmtD(r.at)) + '. Google will remind you 30 minutes before.'; }); break;
      case 'keep': case 'task':
        var list = r.intent === 'keep' ? (r.title || 'JARVIS notes') : null, title = r.intent === 'keep' ? cap(r.text) : cap(r.text);
        if (r.intent === 'task') { S.tasks.push({ id: uid(), text: r.text, due: r.due, created: now }); save(); }
        p = JG.addTask(title, r.intent === 'task' ? r.due : null, list).then(function () { return ack() + ' "' + title + '" added to ' + (list ? 'your Google Tasks list "' + list + '"' : 'Google Tasks' + (r.due ? ', due ' + fmtD(r.due) : '')) + '.'; }); break;
      case 'listQ':
        p = JG.tasks(r.list).then(function (ts) { return ts.length ? 'Your ' + r.list.toLowerCase() + ': ' + ts.map(function (t) { return t.title; }).join(', ') + '.' : 'Your ' + r.list.toLowerCase() + ' is empty, ' + T() + '.'; }); break;
      case 'listTasks':
        p = JG.tasks(null).then(function (ts) { var loc = S.tasks.filter(function (t) { return !t.done; }).map(function (t) { return t.text.toLowerCase(); }); var all = ts.map(function (t) { return t.title; }).filter(function (t) { return loc.indexOf(t.toLowerCase()) < 0; }).concat(S.tasks.filter(function (t) { return !t.done; }).map(function (t) { return t.text; }));
          return all.length ? 'Open tasks: ' + all.map(function (t, i) { return (i + 1) + '. ' + t; }).join('; ') + '.' : 'Your list is clear, ' + T() + '.'; }); break;
    }
    if (!p) return Promise.resolve(act(r, text));
    return p.then(function (out) { return out; }, function (e) {
      if (e && e.auth) { acts = (acts || []).concat([{ l: '🔑 Connect Google', g: 1, retry: text }]); return 'I need you to sign in to Google first, ' + T() + '. Tap Connect and I will carry on.'; }
      return 'Google returned an error, ' + T() + ': ' + (e && e.message || e);
    });
  }

  /* ---------- AI brain: chatbot-level understanding, drives the same actions ---------- */
  function aiOn() { return !!(S.ai && S.ai.key) && navigator.onLine; }
  var LOCAL_OK = ['stopAlarm', 'snooze', 'undo', 'water', 'pray', 'sleep', 'spend', 'habitDone', 'streak', 'listRems', 'listTasks', 'time', 'briefing', 'review', 'checkMail', 'mailRead', 'mailMark', 'listContacts', 'listGoals', 'open', 'greet', 'thanks', 'hear', 'spendQ', 'calQ', 'listQ'];
  function useLocal(r) {
    if (!aiOn()) return true;
    if (S.ai.mode === 'always') return ['stopAlarm', 'snooze', 'undo'].indexOf(r.intent) >= 0;
    return LOCAL_OK.indexOf(r.intent) >= 0 && !r.fuzzy && !r.guessed;
  }
  function aiCtx() {
    var d = new Date(), tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    var lines = ['Now: ' + d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ' (' + tz + ', ISO date ' + dkey() + ')'];
    if (S.facts.length) lines.push('Known facts about the user: ' + S.facts.slice(-40).join(' | '));
    lines.push('Habits: ' + (S.habits.map(function (h) { return h.name + (habitDoneOn(h.id, dkey()) ? ' (done today, ' : ' (not done, ') + hStreak(h.id) + 'd streak)'; }).join(', ') || 'none') + '. Overall streak ' + bigStreak() + ' days, level ' + level().l + ', ' + S.xp + ' XP.');
    var ot = S.tasks.filter(function (t) { return !t.done; }); lines.push('Open tasks: ' + (ot.slice(0, 12).map(function (t) { return t.text + (t.due ? ' (due ' + dkey(t.due) + ')' : ''); }).join('; ') || 'none'));
    var rs = S.rems.filter(function (q) { return !q.off; }).map(function (q) { return { q: q, t: nextOcc(q) }; }).filter(function (x) { return x.t; }).sort(function (a, b) { return a.t - b.t; });
    lines.push('Upcoming reminders: ' + (rs.slice(0, 10).map(function (x) { return x.q.text + ' ' + (x.q.recur ? recurTxt(x.q.recur) : when(x.t)) + (x.q.alarm ? ' [alarm]' : ''); }).join('; ') || 'none'));
    var pd = S.pray[dkey()] || {}; lines.push('Prayers logged today: ' + (PRAYERS.filter(function (k) { return pd[k]; }).join(', ') || 'none') + '. Water ' + (S.water[dkey()] || 0) + '/' + S.waterGoal + '. Spent this week ' + lkr(weekStats(0).spend) + '.');
    var gl = S.goals.filter(function (g) { return !g.done; }); if (gl.length) lines.push('Goals: ' + gl.map(function (g) { return g.text + ' ' + (g.pct || 0) + '%'; }).join('; '));
    if (S.contacts.length) lines.push('Saved contacts: ' + S.contacts.map(function (c) { return c.name; }).join(', '));
    lines.push('Google (Gmail/Calendar/Tasks): ' + (S.gcid && window.JG && JG.ready() ? 'connected as ' + S.gmail : S.gcid ? 'set up but signed out' : 'not connected (email/calendar actions will open the apps instead)'));
    var lm = S.lastMailFrom; if (lm) lines.push('Last email read: from ' + lm.name + ', subject "' + lm.subject + '"');
    return { title: T(), name: S.name, text: lines.join('\n') };
  }
  function tsOf(v) { if (v == null || v === '') return null; if (typeof v === 'number') return v; var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/); if (!m) { var t = Date.parse(v); return isNaN(t) ? null : t; } return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 9, m[5] ? +m[5] : 0).getTime(); }
  /* convert an AI action into the internal intent shape */
  function fromAI(a) {
    var r = Object.assign({}, a, { intent: a.type || a.intent }); delete r.type;
    if (r.intent === 'reminder') {
      r.at = tsOf(a.at); if (!r.at) return null;
      if (a.recur && a.recur.t) { var dt = new Date(r.at); r.recur = { t: a.recur.t, h: dt.getHours(), m: dt.getMinutes() }; if (a.recur.t === 'weekly') r.recur.dow = a.recur.dow != null ? +a.recur.dow : dt.getDay(); if (a.recur.t === 'hourly') r.recur.n = +a.recur.n || 1;
        if (r.recur.t !== 'hourly') { var occ = JP.occurrences({ at: dayStart(), recur: r.recur }, Date.now() + 30e3, Date.now() + 8 * DAY); if (occ[0]) r.at = occ[0]; } }
      else r.recur = null;
      r.text = a.text || (a.alarm ? 'Alarm' : 'Reminder'); r.alarm = !!a.alarm;
    }
    if (r.intent === 'task') { r.due = tsOf(a.due); r.text = a.text; }
    if (r.intent === 'calendar') { r.at = tsOf(a.at); r.hasTime = a.hasTime != null ? !!a.hasTime : /T\d/.test(String(a.at)); if (!r.at) return null; }
    if (r.intent === 'goal') r.by = tsOf(a.by);
    if (r.intent === 'spend') { r.amt = +a.amt; r.note = a.note || 'Misc'; r.cat = a.cat || JP.category(String(a.note || '')); }
    if (r.intent === 'sleep') r.hours = +a.hours;
    if (r.intent === 'mood') r.score = Math.max(1, Math.min(10, +a.score || 5));
    if (r.intent === 'water') r.n = +a.n || 1;
    if (r.intent === 'snooze') r.mins = +a.mins || 10;
    if (r.intent === 'pray') r.which = (a.which || []).map(function (x) { return String(x).toLowerCase(); }).filter(function (x) { return PRAYERS.indexOf(x) >= 0; });
    if (r.intent === 'addHabit') { r.h = a.h != null ? +a.h : null; r.m = +a.m || 0; }
    if (r.intent === 'goalProg') r.pct = Math.min(100, +a.pct || 0);
    if (r.intent === 'spendQ') r.range = a.range || 'week';
    if (r.intent === 'whatsapp') r.body = a.body || '';
    return r;
  }
  var MUT = ['reminder', 'cancelRem', 'task', 'done', 'addHabit', 'habitDone', 'delHabit', 'spend', 'sleep', 'mood', 'journal', 'water', 'pray', 'goal', 'goalProg', 'contact', 'remember', 'snooze', 'keep', 'calendar'];
  function runAction(r, text) {
    if (r.intent === 'remember') { if (r.fact) { S.facts.push(String(r.fact).slice(0, 200)); if (S.facts.length > 60) S.facts = S.facts.slice(-60); } return Promise.resolve(''); }
    if (r.intent === 'unknown' || !r.intent) return Promise.resolve('');
    if (G_INT.indexOf(r.intent) >= 0 && S.gcid && window.JG && (JG.ready() || ['greet', 'briefing', 'task', 'listTasks'].indexOf(r.intent) < 0)) return gExec(r, text);
    try { return Promise.resolve(act(r, text)); } catch (e) { return Promise.resolve('That failed: ' + e.message); }
  }
  var FETCH = ['checkMail', 'mailQ', 'mailRead', 'calQ', 'listQ', 'listTasks', 'listRems', 'spendQ', 'listGoals', 'streak', 'briefing', 'review', 'listContacts'];
  function aiHandle(text, fallback) {
    acts = null; setLive('Thinking…'); document.body.classList.add('thinking');
    var hist = S.chat.slice(0, -1).slice(-10), ctx = aiCtx();
    JA.ask(S.ai, text, ctx, hist).then(function (o) {
      var rs = o.actions.map(fromAI).filter(Boolean).slice(0, 5), outs = [], allActs = [];
      if (rs.some(function (r) { return MUT.indexOf(r.intent) >= 0; })) lastSnap = JSON.stringify(Object.assign({}, S, { chat: undefined }));
      var chain = Promise.resolve();
      rs.forEach(function (r) { chain = chain.then(function () { acts = null; return runAction(r, text); }).then(function (out) { if (out) outs.push(out); if (acts) allActs = allActs.concat(acts); }); });
      return chain.then(function () {
        acts = allActs.length ? allActs : null;
        // one data lookup -> let the AI phrase a natural answer to the actual question
        if (rs.length === 1 && FETCH.indexOf(rs[0].intent) >= 0 && outs[0] && !/sign in to Google|error/i.test(outs[0]) && !/^(briefing|review)$/.test(rs[0].intent)) return JA.answer(S.ai, text, outs[0], ctx).catch(function () { return outs[0]; });
        var lead = (o.reply || '').trim();
        if (!rs.length) return lead || 'Very good, ' + T() + '.';
        return (outs.length && lead && !/^(done|ok|okay|certainly|of course|right away)[,.! ]/i.test(lead) && lead.length < 140 && outs.join(' ').indexOf(lead) < 0 ? lead + ' ' : '') + outs.join(' ');
      }).then(function (out) {
        document.body.classList.remove('thinking'); setLive('');
        if (o.ask && !rs.length && S.convo) relisten = true;
        save(); render(); say(out, false, false, acts);
        if (rs.some(function (r) { return ['reminder', 'cancelRem', 'snooze', 'habitDone', 'addHabit', 'delHabit', 'done'].indexOf(r.intent) >= 0; })) syncPush();
      });
    }).catch(function (e) {
      document.body.classList.remove('thinking'); setLive('');
      var msg = e && e.status === 429 ? 'AI quota reached for now' : e && (e.status === 400 || e.status === 401 || e.status === 403) ? 'AI key problem (' + e.message.slice(0, 80) + ')' : 'AI unreachable';
      var out; try { out = fallback(); } catch (er) { out = ''; }
      save(); render(); say((out || 'I did not catch that, ' + T() + '.') + ' [' + msg + ', used offline mode]', false, false, acts);
    });
  }
  function help() {
    return 'At your service, ' + T() + '. Tap the reactor and talk, or type. For example:<br>' +
      '• "Remind me to call mum at 6pm" / "every day at 9pm to journal"<br>• "Add task finish the proposal by Friday", "done proposal"<br>' +
      '• "Spent 1500 on lunch", "how much did I spend this week"<br>• "I slept 7 hours", "feeling great", "mood 6 tired"<br>' +
      '• "Journal: …", "prayed fajr and dhuhr", "drank 2 glasses of water", "went to the gym"<br>' +
      '• "New goal: run a 10k by March", "goal 10k to 40%"<br>• "Briefing", "weekly review", "cancel reminder call mum"<br>' +
      '• Alarms: "wake me up at 5:30", "alarm every weekday at 6am", "snooze", "stop"<br>• Habits: "new habit meditate every day at 7am", "done meditate", "my streaks"<br>' +
      '• With the AI brain on (Settings), just talk normally: questions, advice, plans, or several things at once.<br>' +
      '• Apps: "WhatsApp mum saying I\'m on my way", "email Ushan about the deck", "check my email", "add milk to my shopping list", "meeting with Sahan tomorrow at 3", "call mum", "navigate to Galle Face", "play Surah Rahman"<br>• Mistake? Say "undo".';
  }

  var READ = ['hear', 'small', 'can', 'greet', 'thanks', 'help', 'time', 'listRems', 'listTasks', 'spendQ', 'listGoals', 'briefing', 'review', 'streak', 'listContacts', 'checkMail', 'open', 'search', 'maps', 'play', 'call', 'email', 'whatsapp', 'keep', 'calendar', 'unknown', 'undo', 'remNoTime', 'calNoTime', 'stopAlarm'];
  var acts = null;
  function handle(text) {
    say(text, false, true);
    var r = JP.parse(text), out;
    // follow-up answers: "when?" -> "at 5pm"
    if (pend && (r.intent === 'unknown' || r.guessed || r.intent === 'time')) {
      var w = JP.parseWhen(pend.text ? 'x ' + JP.norm(text) : JP.norm(text), new Date());
      if (pend.k === 'rem' && w) r = { intent: 'reminder', text: pend.text, at: w.date.getTime(), recur: w.recur, alarm: pend.alarm };
      else if (pend.k === 'cal' && w) r = { intent: 'calendar', text: pend.text, at: w.date.getTime(), hasTime: w.hasTime };
      else if (pend.k === 'rem' && !w && /^(no|cancel|never ?mind|forget it)/i.test(text)) r = { intent: 'thanks' };
    }
    if (pend && pend.k === 'send') {
      var pd = pend; pend = null;
      if (/^(yes|yeah|yep|sure|send|send it|yes send it|go ahead|do it|ok|okay|confirm|affirmative)\b/i.test(JP.norm(text))) {
        JG.send(pd.to, pd.subj, pd.body, pd.thread).then(function () { say('Sent to ' + pd.to + ', ' + T() + '.'); }, function (e) { say(e && e.auth ? 'Google sign-in expired. Tap Connect in Settings and try again.' : 'Sending failed: ' + e.message); });
        return;
      }
      if (/^(no|cancel|don't|stop|never ?mind)/i.test(text)) { say('Draft discarded, ' + T() + '.'); return; }
    }
    var dm = JP.norm(text).match(/^delete event (\S+)$/); if (dm && window.JG) { JG.delEvent(dm[1]).then(function () { say('Event removed, ' + T() + '.'); }, function (e) { say('Could not remove it: ' + e.message); }); return; }
    var hadPend = pend; pend = null; acts = null;
    if (!useLocal(r) && !(hadPend && hadPend.k !== 'send' && ['reminder', 'calendar', 'thanks'].indexOf(r.intent) >= 0) && window.JA) { aiHandle(text, function () { return act(r, text); }); return; }
    if (READ.indexOf(r.intent) < 0) lastSnap = JSON.stringify(Object.assign({}, S, { chat: undefined }));
    if (G_INT.indexOf(r.intent) >= 0 && S.gcid && window.JG && (JG.ready() || ['greet', 'briefing', 'task', 'listTasks'].indexOf(r.intent) < 0)) { gRun(r, text); return; }
    try { out = act(r, text); } catch (e) { out = 'My apologies, ' + T() + ', something went wrong: ' + e.message; }
    if (r.fuzzy && out) out = '(Heard "' + text + '".) ' + out;
    save(); render();
    if (pend && S.convo) relisten = true;
    say(out, false, false, acts);
    if (['reminder', 'cancelRem', 'undo', 'snooze', 'habitDone', 'addHabit', 'delHabit'].indexOf(r.intent) >= 0) syncPush();
  }

  function act(r, text) {
    var now = Date.now(), x;
    switch (r.intent) {
      case 'greet': return briefing();
      case 'hear': return pick(['Loud and clear, ' + T() + '.', 'I hear you perfectly, ' + T() + '.', 'Right here, ' + T() + '. Always listening when you tap the reactor.']) + ' What can I do for you?';
      case 'small':
        return r.k === 'how' ? pick(['All systems operational, ' + T() + '. And yourself?', 'Running at peak efficiency, ' + T() + '. How can I help?']) :
          r.k === 'who' ? 'I was built for you by Hermes, ' + T() + '. Just A Rather Very Intelligent System.' :
          r.k === 'bye' ? 'Good night, ' + T() + '. I will keep watch.' + (S.rems.some(function (q) { return !q.off; }) ? ' Your reminders are queued.' : '') :
          r.k === 'sorry' ? 'My apologies, ' + T() + '. Try rephrasing, or say "help" for the commands I know. Say "undo" if I did something wrong.' :
          'Very good, ' + T() + '.';
      case 'can': return canDo(r.q);
      case 'thanks': return pick(['Always a pleasure, ' + T() + '.', 'Happy to help, ' + T() + '.', 'Of course, ' + T() + '.']);
      case 'help': return help();
      case 'time': return 'It is ' + fmtT(now) + ' on ' + new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + T() + '.';
      case 'reminder':
        if (!r.text) return 'What should I remind you about, ' + T() + '?';
        if (!r.recur && r.at < now) return 'That time has already passed, ' + T() + '. When should I remind you?';
        r.text = nameCase(pron(r.text)); x = { id: uid(), text: r.text, at: r.at, recur: r.recur || null, alarm: !!r.alarm, created: now };
        S.rems.push(x);
        if (r.alarm) return 'Alarm set for ' + (r.recur ? recurTxt(r.recur) : when(r.at)) + (r.text !== 'Alarm' && r.text !== 'Wake up' ? ': ' + r.text : '') + ', ' + T() + '. ' + (r.at - now < 864e5 && !r.recur ? 'That\'s in ' + dur(r.at - now) + '. ' : '') + (S.pushOn ? 'It will ring at full volume through ntfy.' : 'Set up phone alerts in Settings so it rings even when I\'m closed.');
        return ack() + ' I\'ll remind you ' + remTo(r.text) + ' ' + (r.recur ? recurTxt(r.recur) : when(r.at)) + '.' + (r.guessed ? ' I took that as a reminder; say "undo" if it wasn\'t.' : '') + (S.pushOn ? '' : ' Phone alerts aren\'t set up yet, so I can only alert you while I\'m open. You can switch them on in Settings.');
      case 'remNoTime': pend = { k: 'rem', text: r.text || (r.alarm ? 'Alarm' : 'Reminder'), alarm: r.alarm }; return r.alarm ? 'For what time, ' + T() + '?' : 'When should I remind you to ' + (r.text || 'do that') + ', ' + T() + '?';
      case 'stopAlarm': if (ringT) { stopRing(); return pick(['Alarm off. Good morning, ' + T() + '.', 'Silenced, ' + T() + '.']); } if (synth) synth.cancel(); return 'Standing by, ' + T() + '.';
      case 'snooze':
        stopRing();
        var lf = S.lastFired; if (!lf || now - lf.t > 3 * 3600e3) return 'There is nothing to snooze, ' + T() + '.';
        S.rems.push({ id: uid(), text: lf.text, at: now + r.mins * 60e3, recur: null, alarm: lf.alarm, created: now }); S.lastFired = null;
        return 'Snoozed. I\'ll ' + (lf.alarm ? 'ring' : 'remind you') + ' again at ' + fmtT(now + r.mins * 60e3) + '.';
      case 'undo':
        if (!lastSnap) return 'There is nothing to undo, ' + T() + '.';
        var keepChat = S.chat; S = Object.assign(JSON.parse(lastSnap), { chat: keepChat }); load2(); lastSnap = null; return 'Done, ' + T() + '. I\'ve reversed your last change.';
      case 'contact':
        x = contact(r.name); if (!x || x.name.toLowerCase() !== r.name.toLowerCase()) { x = { id: uid(), name: cap(r.name) }; S.contacts.push(x); }
        if (r.phone) x.phone = r.phone; if (r.email) x.email = r.email;
        x.name = cap(x.name); return ack() + ' I\'ve saved ' + x.name + ' (' + andList([x.phone, x.email]) + '). Now you can say "WhatsApp ' + x.name + ' saying …".';
      case 'listContacts': return S.contacts.length ? 'Contacts: ' + S.contacts.map(function (c) { return c.name + ' (' + [c.phone, c.email].filter(Boolean).join(', ') + ')'; }).join('; ') + '.' : 'No contacts saved. Say "save mum\'s number 077…" or use Settings → Contacts.';
      case 'checkMail':
        acts = [{ l: 'Open Gmail', u: 'https://mail.google.com/mail/u/0/#inbox' }];
        return openUrl(acts[0].u) ? 'Opening your inbox, ' + T() + '.' : 'Your inbox, ' + T() + '. Tap to open Gmail.';
      case 'email':
        var ec = /@/.test(r.to) ? { name: r.to, email: r.to } : contact(r.to), em = ec && ec.email || '';
        var subj = r.body ? cap(r.body.split(' ').slice(0, 7).join(' ')) : '', body = r.body ? cap(r.body) + (/[.!?]$/.test(r.body) ? '' : '.') : '';
        var gm = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(em) + '&su=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
        acts = [{ l: 'Open in Gmail', u: gm }, { l: 'Other mail app', u: 'mailto:' + encodeURIComponent(em) + '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body) }];
        openUrl(gm);
        return 'I\'ve drafted the email' + (em ? ' to ' + em : '') + (r.body ? ': "' + body + '"' : '') + '. Tap below to review and send it, ' + T() + '.' + (em || ec ? '' : ' I don\'t have ' + cap(r.to) + '\'s address yet; say "' + cap(r.to) + '\'s email is …" and I\'ll remember it.');
      case 'whatsapp': case 'call':
        var wc = contact(r.to), ph = wc && wc.phone;
        if (/^\+?\d[\d -]{7,}$/.test(r.to)) ph = r.to;
        if (r.intent === 'call') {
          if (!ph) { acts = [{ l: 'Pick contact', pick: 'call:' + r.to }]; return 'I don\'t have a number for ' + cap(r.to) + ', ' + T() + '. Tap below to pick them from your contacts, or say "save ' + cap(r.to) + '\'s number, 077…".'; }
          acts = [{ l: '📞 Call ' + (wc ? wc.name : ph), u: 'tel:' + ph }, { l: 'WhatsApp call', u: 'https://wa.me/' + waNum(ph) }]; openUrl('tel:' + ph);
          return 'Calling ' + (wc ? wc.name : ph) + ', ' + T() + '.';
        }
        var txt = r.body ? cap(r.body) : '';
        if (!ph) { acts = [{ l: 'Pick contact', pick: 'wa:' + r.to + '|' + txt }, { l: 'Open WhatsApp (choose chat)', u: 'https://wa.me/?text=' + encodeURIComponent(txt) }]; return 'Your message is ready' + (txt ? ': "' + txt + '"' : '') + '. I don\'t have ' + cap(r.to) + '\'s number yet, so tap "Pick contact" (I\'ll remember it next time) or choose the chat in WhatsApp.'; }
        var wu = r.sms ? 'sms:' + ph + '?body=' + encodeURIComponent(txt) : 'https://wa.me/' + waNum(ph) + '?text=' + encodeURIComponent(txt);
        acts = [{ l: r.sms ? 'Send SMS' : 'Send on WhatsApp', u: wu }]; openUrl(wu);
        return 'Your ' + (r.sms ? 'text' : 'WhatsApp message') + ' to ' + cap(wc.name) + ' is ready' + (txt ? ': "' + txt + '"' : '') + '. Just tap send, ' + T() + '.';
      case 'keep':
        x = r.title || 'From JARVIS';
        acts = [{ l: 'Save to Keep', share: x + '\n' + r.text }, { l: 'Open Keep', u: 'https://keep.google.com/' }];
        S.journal.push({ id: uid(), text: '[Keep] ' + r.text, t: now });
        return '"' + cap(r.text) + '" is ready for Keep. Tap "Save to Keep" and choose Keep from the share menu. I\'ve also saved a copy in your journal.';
      case 'calendar':
        var allDay = !r.hasTime, st = gcalDate(r.at, allDay), en = gcalDate(allDay ? r.at + DAY : r.at + 3600e3, allDay);
        var gc = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(cap(r.text)) + '&dates=' + st + '/' + en + (r.recur ? '&recur=' + encodeURIComponent('RRULE:FREQ=' + (r.recur.t === 'weekly' ? 'WEEKLY' : 'DAILY')) : '');
        acts = [{ l: 'Add to Google Calendar', u: gc }]; openUrl(gc);
        if (r.hasTime && r.at - 30 * 60e3 > now) S.rems.push({ id: uid(), text: cap(r.text) + ' in 30 minutes', at: r.at - 30 * 60e3, recur: null, created: now });
        return '"' + cap(nameCase(r.text)) + '", ' + (allDay ? fmtD(r.at) : when(r.at)) + '. Tap below to add it to Google Calendar.' + (r.hasTime ? ' I\'ll also remind you 30 minutes beforehand.' : '');
      case 'calNoTime': pend = { k: 'cal', text: r.text }; return 'When is ' + r.text + ', ' + T() + '?';
      case 'maps':
        x = r.dir ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(r.q) : 'https://www.google.com/maps/search/' + encodeURIComponent(r.q);
        acts = [{ l: 'Open Maps', u: x }]; openUrl(x); return (r.dir ? 'Here is the route to ' + r.q : / near me$/.test(r.q) ? 'Finding the nearest ' + r.q.replace(/ near me$/, '') : 'Here is ' + r.q + ' on the map') + ', ' + T() + '.';
      case 'play':
        x = r.on === 'spotify' ? 'https://open.spotify.com/search/' + encodeURIComponent(r.q) : 'https://www.youtube.com/results?search_query=' + encodeURIComponent(r.q);
        acts = [{ l: 'Play on ' + (r.on === 'spotify' ? 'Spotify' : 'YouTube'), u: x }]; openUrl(x); return 'Queuing up ' + r.q + ', ' + T() + '.';
      case 'search':
        x = 'https://www.google.com/search?q=' + encodeURIComponent(r.q); acts = [{ l: 'Search Google', u: x }]; openUrl(x); return 'Looking up "' + r.q + '", ' + T() + '.';
      case 'open':
        x = { whatsapp: 'https://wa.me/', keep: 'https://keep.google.com/', calendar: 'https://calendar.google.com/', gmail: 'https://mail.google.com/', youtube: 'https://www.youtube.com/', spotify: 'https://open.spotify.com/', maps: 'https://www.google.com/maps', instagram: 'https://www.instagram.com/', facebook: 'https://www.facebook.com/', linkedin: 'https://www.linkedin.com/', chatgpt: 'https://chatgpt.com/', x: 'https://x.com/', twitter: 'https://x.com/' }[r.app];
        acts = [{ l: 'Open ' + cap(r.app), u: x }]; openUrl(x); return 'Opening ' + cap(r.app) + ', ' + T() + '.';
      case 'streak':
        var lv = level(); return '🔥 You\'re on a ' + plural(bigStreak(), 'day').replace(' days', '-day').replace(' day', '-day') + ' streak. Level ' + lv.l + ' (' + league() + ' league), ' + S.xp + ' XP and ' + plural(S.freezes, 'streak freeze') + '. ' + 'Streaks: ' + andList(S.habits.map(function (h) { return h.name + ' ' + plural(hStreak(h.id), 'day'); })) + '.';
      case 'delHabit':
        x = findBy(S.habits, r.name, 'name'); if (!x) return 'No habit called "' + r.name + '".';
        S.habits = S.habits.filter(function (h) { return h !== x; }); S.rems = S.rems.filter(function (q) { return q.habit !== x.id; }); return 'Stopped tracking ' + x.name + '. Say "undo" if that was a mistake.';
      case 'listRems':
        x = S.rems.filter(function (r) { return !r.off; });
        return x.length ? 'You have ' + plural(x.length, 'reminder') + ': ' + x.map(function (r) { return cap(r.text) + ', ' + (r.recur ? recurTxt(r.recur) : when(nextOcc(r) || r.at)); }).join('; ') + '.' : 'You have no active reminders, ' + T() + '.';
      case 'cancelRem':
        x = findBy(S.rems.filter(function (r) { return !r.off; }), r.q);
        if (!x) return 'I could not find a reminder matching "' + r.q + '".';
        x.off = true; return 'Cancelled your reminder ' + remTo(x.text) + ', ' + T() + '.';
      case 'task':
        S.tasks.push({ id: uid(), text: r.text, due: r.due, t: now });
        var nOpen = S.tasks.filter(function (t) { return !t.done; }).length;
        return ack() + ' I\'ve added "' + cap(r.text) + '" to your tasks' + (r.due ? ', due ' + fmtD(r.due) : '') + '. You now have ' + plural(nOpen, 'open task') + '.' + (r.timed ? ' Want a reminder too? Say "remind me to ' + r.text + ' ' + when(r.due) + '".' : '');
      case 'listTasks':
        x = S.tasks.filter(function (t) { return !t.done; });
        return x.length ? 'You have ' + plural(x.length, 'open task') + ': ' + x.map(function (t, i) { return (i + 1) + '. ' + cap(t.text) + (t.due ? ' (due ' + fmtD(t.due) + ')' : ''); }).join('; ') + '.' : 'Your task list is clear, ' + T() + '. Impressive.';
      case 'done':
        x = findBy(S.tasks.filter(function (t) { return !t.done; }), r.q);
        if (!x) { var hb = findBy(S.habits, r.q, 'name'); if (hb) { var rw2 = setHabit(hb.id, true); return ack() + ' ' + hb.name + ' done. ' + rw2 + ' 🔥 ' + hStreak(hb.id) + '-day streak.'; } return 'I could not find a task matching "' + r.q + '".'; }
        x.done = now; var left = S.tasks.filter(function (t) { return !t.done; }).length; return pick(['Excellent work, ' + T() + '.', 'Splendid.', 'One less thing to worry about.']) + ' "' + cap(x.text) + '" is done. ' + (left ? plural(left, 'task') + ' to go.' : 'That clears your list.');
      case 'spend':
        x = { id: uid(), amt: r.amt, note: r.note, cat: r.cat, t: r.yesterday ? now - DAY : now };
        S.spend.push(x);
        var wk = weekStats(0).spend;
        return ack() + ' ' + lkr(r.amt) + ' on ' + pron(r.note) + ', filed under ' + r.cat + '. You\'ve spent ' + lkr(wk) + ' this week.' + (S.budget && wk > S.budget ? ' That is over your weekly budget of ' + lkr(S.budget) + ', ' + T() + '.' : '');
      case 'spendQ':
        var from = r.range === 'today' ? dayStart() : r.range === 'month' ? new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime() : now - 7 * DAY;
        x = S.spend.filter(function (s) { return s.t >= from; }); var tot = x.reduce(function (s, e) { return s + e.amt; }, 0), c = {};
        x.forEach(function (e) { c[e.cat] = (c[e.cat] || 0) + e.amt; });
        return 'You\'ve spent ' + lkr(tot) + (r.range === 'today' ? ' today' : r.range === 'month' ? ' this month' : ' in the last 7 days') + (tot ? ': ' + andList(Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return lkr(c[k]) + ' on ' + k.toLowerCase(); })) : '') + '.';
      case 'sleep':
        if (!(r.hours > 0 && r.hours < 20)) return 'That does not look right, ' + T() + '. Try "I slept 7 hours".';
        S.sleep = S.sleep.filter(function (s) { return s.d !== dkey(); }); S.sleep.push({ d: dkey(), h: r.hours, t: now });
        return ack() + ' ' + plural(r.hours, 'hour') + ' of sleep. ' + (r.hours < 6 ? 'Running a little low, ' + T() + '. Go easy on the caffeine.' : r.hours >= 7.5 ? 'Well rested. Excellent.' : 'Respectable.');
      case 'mood':
        S.mood.push({ score: r.score, note: r.note, t: now });
        return (r.score <= 3 ? 'I\'m sorry to hear that, ' + T() + '. Would it help to write it down? Say "journal" and tell me about it.' : r.score >= 8 ? 'Glad to hear it, ' + T() + '.' : 'Noted, ' + T() + '.') + ' Mood ' + r.score + '/10 logged.';
      case 'journal':
        S.journal.push({ id: uid(), text: r.text, t: now });
        return 'Entry saved to your journal, ' + T() + '. ' + 'You have ' + plural(S.journal.length, 'entry', 'entries') + ' so far.';
      case 'goal':
        S.goals.push({ id: uid(), text: r.text, by: r.by, pct: 0, t: now });
        return 'A worthy objective. Goal set: ' + cap(pron(r.text)) + (r.by ? ', by ' + fmtD(r.by) : '') + '. Update me with "goal ' + r.text.split(' ').slice(-1)[0] + ' to 20%".';
      case 'goalProg':
        x = findBy(S.goals, r.q); if (!x) return 'No goal matching "' + r.q + '".';
        x.pct = r.pct; if (r.pct >= 100) x.done = now;
        return r.pct >= 100 ? 'Goal achieved: ' + x.text + '. Congratulations, ' + T() + '.' : ack() + ' "' + cap(x.text) + '" is now ' + r.pct + '% complete.';
      case 'listGoals':
        return S.goals.length ? 'Your goals: ' + S.goals.map(function (g) { return g.text + ' ' + (g.pct || 0) + '%' + (g.by ? ' (by ' + new Date(g.by).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ')' : ''); }).join('; ') + '.' : 'No goals yet. Say "new goal: …".';
      case 'pray':
        var d = dkey(); S.pray[d] = S.pray[d] || {}; r.which.forEach(function (p) { S.pray[d][p] = 1; });
        var n = PRAYERS.filter(function (p) { return S.pray[d][p]; }).length;
        return 'Logged ' + andList(r.which.map(cap)) + '. That\'s ' + n + ' of 5 prayers today.' + (n === 5 ? ' All five, ' + T() + '. MashaAllah.' : '');
      case 'water':
        S.water[dkey()] = (S.water[dkey()] || 0) + r.n; x = S.water[dkey()];
        return 'That\'s ' + x + ' of ' + plural(S.waterGoal, 'glass', 'glasses') + ' today.' + (x >= S.waterGoal ? ' Hydration target met.' : '');
      case 'habitDone':
        x = S.habits.find(function (h) { return h.id === r.name; }) || findBy(S.habits, r.name, 'name');
        if (!x) { x = { id: r.name, name: cap(r.name), icon: '✅' }; S.habits.push(x); }
        var rw = setHabit(x.id, true);
        return ack() + ' ' + x.name + ' done. ' + (rw || 'Already ticked today.') + ' 🔥 ' + hStreak(x.id) + '-day streak.' + (allHabitsDone() ? ' That\'s every habit done today.' : '');
      case 'addHabit':
        var nh = { id: uid(), name: cap(r.name), icon: habitIcon(r.name) }; S.habits.push(nh);
        if (r.h != null) S.rems.push({ id: uid(), text: 'Time to ' + r.name + ' 🔥 keep your streak', at: JP.parseWhen('every day at ' + r.h + ':' + (r.m < 10 ? '0' : '') + r.m, new Date()).date.getTime(), recur: { t: 'daily', h: r.h, m: r.m }, habit: nh.id, created: now });
        return 'New habit: ' + nh.icon + ' ' + nh.name + '. +10 XP every day you do it' + (r.h != null ? ', and I will nudge you daily at ' + fmtT(new Date(2000, 0, 1, r.h, r.m)) : '') + '. Say "done ' + r.name + '" or tick it on the Habits tab.';
      case 'briefing': return briefing();
      case 'review': return review(r.focus);
      default:
        var sug = suggest(text);
        acts = sug.map(function (x) { return { l: x, say: x }; }).concat([{ l: 'Save as note', say: 'journal: ' + text }]);
        return 'I\'m afraid I didn\'t understand "' + text + '", ' + T() + '.' + (sug.length ? ' Did you mean one of these?' : ' Say "help" to see what I can do.');
    }
  }

  function polish(t) {
    return String(t).replace(/([.!?])"\./g, '$1"').replace(/\.\./g, '.').replace(/ ,/g, ',').replace(/\s{2,}/g, ' ').replace(/(^|[.!?] )([a-z])/g, function (m0, p, c) { return p + c.toUpperCase(); }).trim();
  }
  function say(text, alert, user, a) {
    if (!user && text) text = polish(text);
    S.chat.push({ u: !!user, x: text, t: Date.now(), a: a || undefined });
    if (S.chat.length > 120) S.chat = S.chat.slice(-120);
    save();
    if (!user) speak(text);
    if (alert && navigator.serviceWorker && Notification.permission === 'granted') navigator.serviceWorker.ready.then(function (reg) { reg.showNotification('JARVIS', { body: text, icon: 'icons/icon-192.png', tag: 'jv' + Date.now() }); });
    if (view === 'talk') renderChat();
  }

  /* ---------- UI ---------- */
  var view = 'talk';
  function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }
  function reactor(big) {
    return '<button class="reactor' + (big ? ' big' : '') + '" id="mic" aria-label="Talk to JARVIS"><svg viewBox="-50 -50 100 100"><circle r="46" class="r0"/><circle r="38" class="r1"/>' +
      Array.from({ length: 10 }, function (_, i) { return '<rect x="-3" y="-35" width="6" height="11" rx="1" class="seg" transform="rotate(' + i * 36 + ')"/>'; }).join('') +
      '<circle r="20" class="r2"/><circle r="12" class="core"/></svg></button>';
  }
  function renderChat() {
    var box = $('#chat'); if (!box) return;
    var items = S.chat.slice(-40);
    box.innerHTML = items.length ? items.map(function (m, i) { return '<div class="msg ' + (m.u ? 'me' : 'jv') + '">' + (m.u ? esc(m.x) : esc(m.x).replace(/&lt;br&gt;/g, '<br>')) + (m.a && i >= items.length - 6 ? '<div class="acts">' + m.a.map(function (b, j) { return b.u ? '<a class="chip act" href="' + esc(b.u) + '" target="_blank" rel="noopener">' + esc(b.l) + '</a>' : '<button class="chip act" data-act="' + (S.chat.length - items.length + i) + ':' + j + '">' + esc(b.l) + '</button>'; }).join('') + '</div>' : '') + '</div>'; }).join('') : '<div class="msg jv">' + help() + '</div>';
    box.scrollTop = box.scrollHeight;
  }
  function vTalk() {
    return '<section class="talk"><div class="hud"><div class="hudl"><b>J.A.R.V.I.S.</b><span id="clock"></span></div><div class="hudr">' + (S.pushOn ? '<span class="ok">● ALERTS ON</span>' : '<a href="#settings" class="warn">● SET UP PHONE ALERTS</a>') + '</div></div>' +
      '<div id="chat" class="chat"></div><div class="dock"><div id="live" class="live"></div>' + reactor(true) +
      '<form id="f" class="row"><input id="inp" autocomplete="off" placeholder="Type to JARVIS…"><button class="send">➤</button></form>' +
      '<div class="chips">' + ['Briefing', 'My tasks', 'Weekly review', 'Help'].map(function (c) { return '<button class="chip" data-say="' + c + '">' + c + '</button>'; }).join('') + '</div></div></section>';
  }
  function vToday() {
    var d = dkey(), now = Date.now(), pd = S.pray[d] || {}, w = S.water[d] || 0;
    var up = S.rems.filter(function (r) { return !r.off; }).map(function (r) { return { r: r, t: nextOcc(r) }; }).filter(function (x) { return x.t; }).sort(function (a, b) { return a.t - b.t; });
    var open = S.tasks.filter(function (t) { return !t.done; }).sort(function (a, b) { return (a.due || 9e15) - (b.due || 9e15); });
    var doneToday = S.tasks.filter(function (t) { return t.done && t.done >= dayStart(); });
    var mood = S.mood.filter(function (m) { return m.t >= dayStart(); }).slice(-1)[0], sl = S.sleep.filter(function (s) { return s.d === d; })[0];
    return '<section class="pg"><h1>Today <small>' + new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + '</small></h1>' +
      '<div class="stats"><div><b>' + (sl ? sl.h + 'h' : '—') + '</b><span>sleep</span></div><div><b>' + (mood ? mood.score + '/10' : '—') + '</b><span>mood</span></div><div><b>' + w + '/' + S.waterGoal + '</b><span>water</span></div><div><b>' + lkr(S.spend.filter(function (s) { return s.t >= dayStart(); }).reduce(function (a, s) { return a + s.amt; }, 0)).replace('Rs ', '') + '</b><span>spent</span></div></div>' +
      '<h2>Prayers</h2><div class="pray">' + PRAYERS.map(function (p) { return '<button class="pp' + (pd[p] ? ' on' : '') + '" data-pray="' + p + '">' + cap(p) + '</button>'; }).join('') + '</div>' +
      '<h2>Habits <a href="#habits" class="mini">🔥 ' + bigStreak() + ' · open tracker →</a></h2><div class="list">' + todayHabits().map(function (x) { var st = hStreak(x.h.id); return '<button class="li chk' + (x.done ? ' on' : '') + '" data-habit="' + x.h.id + '"><i></i><span>' + esc(x.h.icon + ' ' + x.h.name) + '</span><em>' + (st ? '🔥 ' + st : '') + '</em></button>'; }).join('') +
      '<button class="li" data-water="1"><i class="plus">+</i><span>💧 Glass of water</span><em>' + w + '</em></button></div>' +
      '<h2>Reminders</h2><div class="list">' + (up.length ? up.slice(0, 12).map(function (x) { return '<div class="li"><span>' + esc(x.r.text) + '<small>' + (x.r.recur ? recurTxt(x.r.recur) + ' · next ' + fmtD(x.t) : when(x.t)) + '</small></span><button class="x" data-unrem="' + x.r.id + '">✕</button></div>'; }).join('') : '<p class="mut">None. Say “remind me to … at …”.</p>') + '</div>' +
      '<h2>Tasks</h2><div class="list">' + (open.length ? open.map(function (t) { var od = t.due && t.due < dayStart(); return '<div class="li"><button class="ck" data-task="' + t.id + '"></button><span>' + esc(t.text) + (t.due ? '<small class="' + (od ? 'red' : '') + '">' + (od ? 'overdue · ' : 'due ') + fmtD(t.due) + '</small>' : '') + '</span><button class="x" data-deltask="' + t.id + '">✕</button></div>'; }).join('') : '<p class="mut">Clear. Say “add task …”.</p>') +
      doneToday.map(function (t) { return '<div class="li done"><button class="ck on" data-untask="' + t.id + '"></button><span>' + esc(t.text) + '</span></div>'; }).join('') + '</div></section>';
  }
  function vHabits() {
    var d = dkey(), lv = level(), st = bigStreak(), done = S.habits.filter(function (h) { return habitDoneOn(h.id, d); }).length, tot = S.habits.length;
    var wk = [], t0 = dayStart() - 6 * DAY; for (var i = 0; i < 7; i++) { var dk = dkey(t0 + i * DAY); wk.push({ l: new Date(t0 + i * DAY).toLocaleDateString([], { weekday: 'narrow' }), on: anyDone(dk), fz: !!S.frozen[dk], today: i === 6 }); }
    var ring = tot ? done / tot : 0, C = 2 * Math.PI * 52;
    var heat = ''; var hs = dayStart() - 69 * DAY; for (var j = 0; j < 70; j++) { var hk = dkey(hs + j * DAY), n = S.habits.filter(function (h) { return habitDoneOn(h.id, hk); }).length; heat += '<i class="h' + (n ? Math.min(4, Math.ceil(n / Math.max(1, tot) * 4)) : 0) + (S.frozen[hk] ? ' fz' : '') + '" title="' + hk + '"></i>'; }
    return '<section class="pg hab"><div class="hhead"><div class="streakbig' + (anyDone(d) ? ' lit' : '') + '"><span class="fl">🔥</span><b>' + st + '</b><small>day streak</small></div>' +
      '<div class="lvl"><div class="lvt"><b>Level ' + lv.l + '</b><span>' + league() + ' league</span></div><div class="pb xpb"><i style="width:' + lv.pct + '%"></i></div><small>' + S.xp + ' / ' + lv.next + ' XP · 🧊 ' + S.freezes + ' freeze' + (S.freezes === 1 ? '' : 's') + '</small></div></div>' +
      '<div class="week">' + wk.map(function (w) { return '<div class="wd' + (w.on ? ' on' : w.fz ? ' fz' : '') + (w.today ? ' td' : '') + '"><span>' + w.l + '</span><i>' + (w.on ? '🔥' : w.fz ? '🧊' : '') + '</i></div>'; }).join('') + '</div>' +
      '<div class="goalring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="gr0"/><circle cx="60" cy="60" r="52" class="gr1" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - ring)) + '"/></svg><div><b>' + done + '/' + tot + '</b><small>' + (tot && done === tot ? 'Perfect day! +20 XP bonus' : 'today · finish all for +20 XP') + '</small></div></div>' +
      '<div class="hlist">' + S.habits.map(function (h) { var on = habitDoneOn(h.id, d), hsx = hStreak(h.id), best = hBest(h.id);
        var dots = ''; for (var k = 6; k >= 0; k--) dots += '<i class="' + (habitDoneOn(h.id, dkey(Date.now() - k * DAY)) ? 'on' : '') + '"></i>';
        var rem = S.rems.find(function (r) { return r.habit === h.id && !r.off; });
        return '<div class="hcard' + (on ? ' on' : '') + '"><button class="hbtn" data-habit="' + h.id + '" aria-label="Done ' + esc(h.name) + '">' + (on ? '✓' : h.icon) + '</button><div class="hinfo"><b>' + esc(h.name) + '</b><small>🔥 ' + hsx + ' · best ' + best + (rem ? ' · ⏰ ' + fmtT(new Date(2000, 0, 1, rem.recur.h, rem.recur.m)) : '') + '</small><div class="dots">' + dots + '</div></div><button class="x" data-delhabit="' + h.id + '">✕</button></div>'; }).join('') + '</div>' +
      '<form id="hf" class="row hadd"><input id="hin" autocomplete="off" placeholder="New habit, e.g. meditate at 7am"><button class="send">+</button></form>' +
      '<h2>Last 10 weeks</h2><div class="heat">' + heat + '</div>' +
      '<p class="mut small">+10 XP per habit, +5 for the first of the day, +20 for a perfect day. Earn a 🧊 streak freeze at 7, 14, 30, 50, 100 and 365 days (hold max 2); one is used automatically if you miss a day. I nudge you at ' + fmtT(new Date(2000, 0, 1, S.nudgeH, 0)) + ' if your streak is at risk (change in Settings).</p></section>';
  }
  function bars(vals, max, labels, fmt) {
    return '<div class="bars">' + vals.map(function (v, i) { return '<div class="bar"><i style="height:' + (v == null ? 0 : Math.max(4, Math.min(100, v / max * 100))) + '%"></i><em>' + (v == null ? '' : fmt(v)) + '</em><span>' + labels[i] + '</span></div>'; }).join('') + '</div>';
  }
  function vLife() {
    var days = []; for (var i = 6; i >= 0; i--) days.push(Date.now() - i * DAY);
    var lab = days.map(function (t) { return new Date(t).toLocaleDateString([], { weekday: 'narrow' }); });
    var sl = days.map(function (t) { var s = S.sleep.filter(function (x) { return x.d === dkey(t); })[0]; return s ? s.h : null; });
    var md = days.map(function (t) { var m = S.mood.filter(function (x) { return dkey(x.t) === dkey(t); }); return m.length ? m.reduce(function (a, x) { return a + x.score; }, 0) / m.length : null; });
    var sp = days.map(function (t) { return S.spend.filter(function (x) { return dkey(x.t) === dkey(t); }).reduce(function (a, x) { return a + x.amt; }, 0) || null; });
    var mx = Math.max.apply(null, sp.map(function (x) { return x || 0; }).concat([1]));
    var a = weekStats(0), cats = Object.keys(a.cats).sort(function (x, y) { return a.cats[y] - a.cats[x]; });
    return '<section class="pg"><h1>Life <small>last 7 days</small></h1>' +
      '<div class="card"><h3>Sleep <b>' + (a.sleep != null ? a.sleep.toFixed(1) + 'h avg' : '') + '</b></h3>' + bars(sl, 10, lab, function (v) { return v; }) + '</div>' +
      '<div class="card"><h3>Mood <b>' + (a.mood != null ? a.mood.toFixed(1) + '/10 avg' : '') + '</b></h3>' + bars(md, 10, lab, function (v) { return v.toFixed(0); }) + '</div>' +
      '<div class="card"><h3>Spending <b>' + lkr(a.spend) + '</b></h3>' + bars(sp, mx, lab, function (v) { return v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v; }) +
      (cats.length ? '<div class="cats">' + cats.map(function (k) { return '<span>' + k + ' ' + lkr(a.cats[k]) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="list">' + S.spend.slice(-8).reverse().map(function (e) { return '<div class="li"><span>' + esc(e.note) + '<small>' + e.cat + ' · ' + fmtD(e.t) + '</small></span><em>' + lkr(e.amt) + '</em><button class="x" data-delspend="' + e.id + '">✕</button></div>'; }).join('') + '</div></div>' +
      '<div class="card"><h3>Goals</h3><div class="list">' + (S.goals.length ? S.goals.map(function (g) { return '<div class="li goal"><span>' + esc(g.text) + '<small>' + (g.done ? 'achieved ✓' : g.by ? 'by ' + new Date(g.by).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : 'no deadline') + '</small><div class="pb"><i style="width:' + (g.pct || 0) + '%"></i></div></span><em>' + (g.pct || 0) + '%</em><button class="x" data-goalup="' + g.id + '">+10</button></div>'; }).join('') : '<p class="mut">Say “new goal: save 100k by June”.</p>') + '</div></div>' +
      '<div class="card"><h3>Journal</h3><div class="list">' + (S.journal.length ? S.journal.slice(-15).reverse().map(function (j) { return '<div class="li jr"><span>' + esc(j.text) + '<small>' + when(j.t) + '</small></span><button class="x" data-deljr="' + j.id + '">✕</button></div>'; }).join('') : '<p class="mut">Say “journal: …”.</p>') + '</div></div>' +
      '<button class="btn" data-say="Weekly review">▶ Weekly review</button></section>';
  }
  function vSettings() {
    var vs = (synth ? synth.getVoices() : []).filter(function (v) { return /^en/i.test(v.lang); });
    var ntfyWeb = 'https://ntfy.sh/' + S.topic;
    return '<section class="pg"><h1>Settings</h1>' +
      '<div class="card"><h3>Phone alerts <b class="' + (S.pushOn ? 'ok' : 'warn') + '">' + (S.pushOn ? 'ON' : 'OFF') + '</b></h3>' +
      '<p class="mut">Reminders reach your phone even when JARVIS is closed, through the free <b>ntfy</b> app. One-time setup:</p><ol class="steps">' +
      '<li>Install <b>ntfy</b> from <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noopener">Play Store</a> or <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noopener">App Store</a>.</li>' +
      '<li>Tap <b>+</b> and subscribe to this private topic:<div class="topic"><code id="topic">' + S.topic + '</code><button class="chip" id="copy">Copy</button></div></li>' +
      '<li>Tap <b>Send test</b> below. When it arrives, you are done.</li></ol>' +
      '<div class="row2"><button class="btn" id="test">Send test</button><button class="btn ghost" id="pushok">' + (S.pushOn ? 'Turn off' : 'It arrived ✓') + '</button></div><p class="mut small">Status: <span id="pushst">—</span>. Keep the topic secret: anyone who knows it can read your reminder texts. Recurring reminders are queued 3 days ahead, and JARVIS tops them up whenever you open it.</p></div>' +
      '<div class="card"><h3>AI brain <b class="' + (S.ai.key ? 'ok' : 'warn') + '">' + (S.ai.key ? 'ON' : 'OFF') + '</b></h3><p class="mut">Lets JARVIS understand anything you say and chat like a chatbot (questions, advice, writing, planning), while still setting your reminders, habits, emails and events. It uses your own free Google Gemini key, called straight from this phone.</p>' +
      '<label>Provider <select id="aip">' + [['groq', 'Groq (free, fastest)'], ['gemini', 'Google Gemini (free)'], ['openrouter', 'OpenRouter (free models)'], ['cerebras', 'Cerebras (free)'], ['mistral', 'Mistral (free tier)'], ['openai', 'Other OpenAI-compatible']].map(function (o) { return '<option value="' + o[0] + '"' + ((S.ai.provider || 'gemini') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label>API key <input id="aik" type="password" autocomplete="off" placeholder="paste key" value="' + esc(S.ai.key) + '" style="max-width:62%;background:#06111c;border:1px solid var(--line);border-radius:8px;padding:6px 8px"></label>' +
      (S.ai.provider === 'openai' ? '<label>Base URL <input id="aib" placeholder="https://api.groq.com/openai/v1" value="' + esc(S.ai.base) + '" style="max-width:62%;background:#06111c;border:1px solid var(--line);border-radius:8px;padding:6px 8px"></label>' : '') +
      '<label>Model <input id="aim" placeholder="' + (S.ai.provider === 'gemini' || !S.ai.provider ? 'auto (Flash-Lite)' : 'auto (' + ((JA.PRESET[S.ai.provider] || {}).model || 'model id') + ')') + '" value="' + esc(S.ai.model) + '" style="max-width:62%;background:#06111c;border:1px solid var(--line);border-radius:8px;padding:6px 8px"></label>' +
      '<label>Use AI for <select id="aimo"><option value="smart"' + (S.ai.mode !== 'always' ? ' selected' : '') + '>Anything unclear (saves quota)</option><option value="always"' + (S.ai.mode === 'always' ? ' selected' : '') + '>Everything</option></select></label>' +
      '<button class="btn ghost" id="ait">Test AI</button>' +
      '<details class="small mut"><summary>Get a free key (1 min)</summary><ul class="steps">' +
      '<li><b>Groq</b> (recommended): <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a> → Create API Key. Free, no card, about 1,000 requests/day, very fast, and does not keep your chats by default.</li>' +
      '<li><b>Gemini</b>: <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. Free, but Google may use free-tier chats to train.</li>' +
      '<li><b>OpenRouter</b>: <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a>. Free ":free" models, around 50 requests/day.</li>' +
      '<li><b>Cerebras</b>: <a href="https://cloud.cerebras.ai/" target="_blank" rel="noopener">cloud.cerebras.ai</a> → API Keys. <b>Mistral</b>: <a href="https://console.mistral.ai/api-keys" target="_blank" rel="noopener">console.mistral.ai</a> (free Experiment plan, needs phone verification).</li>' +
      '<li>Pick the provider above, paste the key, then tap Test AI.</li></ul></details>' +
      (S.facts.length ? '<p class="small mut">Things I remember about you: ' + S.facts.length + ' <button class="chip" id="aifx">Forget all</button></p>' : '') + '</div>' +
      '<div class="card"><h3>Google <b class="' + (window.JG && JG.ready() ? 'ok' : 'warn') + '">' + (S.gmail && window.JG && JG.ready() ? 'CONNECTED' : S.gcid ? 'SIGN IN' : 'NOT SET UP') + '</b></h3>' +
      '<p class="mut">Real access like Claude\'s connectors: JARVIS reads, searches and sends Gmail, reads and adds Calendar events, and keeps lists in Google Tasks. It all runs on this phone; your login never touches a server.</p>' +
      (S.gmail ? '<p class="small">Account: <b>' + esc(S.gmail) + '</b></p>' : '') +
      '<label>Client ID <input id="gcid" placeholder="xxxx.apps.googleusercontent.com" value="' + esc(S.gcid) + '" style="max-width:62%;background:#06111c;border:1px solid var(--line);border-radius:8px;padding:6px 8px"></label>' +
      '<div class="row2"><button class="btn" id="gcon">' + (S.gmail ? 'Reconnect' : 'Connect Google') + '</button>' + (S.gmail ? '<button class="btn ghost" id="gdis">Disconnect</button>' : '') + '</div>' +
      '<details class="small mut"><summary>One-time setup (5 min)</summary><ol class="steps"><li>Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener">Google Cloud</a> → create project "JARVIS".</li><li>Enable <a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noopener">Gmail API</a>, <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener">Calendar API</a> and <a href="https://console.cloud.google.com/apis/library/tasks.googleapis.com" target="_blank" rel="noopener">Tasks API</a>.</li><li><a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">OAuth consent</a>: External, app name JARVIS, add yourself under Audience → Test users.</li><li><a href="https://console.cloud.google.com/auth/clients/create" target="_blank" rel="noopener">Create client</a>: Web application, Authorised JavaScript origin <code>' + location.origin + '</code>.</li><li>Paste the Client ID above and tap Connect. Google will warn "unverified app": tap Continue (it is your own app).</li></ol></details></div>' +
      '<div class="card"><h3>Connected apps</h3><p class="mut">Gmail, WhatsApp, Keep, Calendar, phone, Maps, YouTube and Spotify work through your phone\'s own apps, so there are no logins and nothing to pay. JARVIS prepares the email, message, note or event and you tap send.</p>' +
      '<div class="apps">' + [['Gmail', 'https://mail.google.com/'], ['WhatsApp', 'https://wa.me/'], ['Keep', 'https://keep.google.com/'], ['Calendar', 'https://calendar.google.com/'], ['Maps', 'https://www.google.com/maps'], ['YouTube', 'https://www.youtube.com/']].map(function (a) { return '<a class="chip" href="' + a[1] + '" target="_blank" rel="noopener">' + a[0] + ' ✓</a>'; }).join('') + '</div></div>' +
      '<div class="card"><h3>Contacts <b>' + S.contacts.length + '</b></h3><p class="mut">So "WhatsApp mum" and "call Ushan" go straight to the right person. Stored on this phone only.</p><div class="list">' + S.contacts.map(function (c) { return '<div class="li"><span>' + esc(c.name) + (c.alias && c.alias.length ? ' <small>also "' + esc(c.alias.join('", "')) + '"</small>' : '') + '<small>' + esc([c.phone, c.email].filter(Boolean).join(' · ')) + '</small></span><button class="x" data-delcontact="' + c.id + '">✕</button></div>'; }).join('') + '</div><button class="btn" id="addc">+ Add from phone contacts</button></div>' +
      '<div class="card"><h3>Habit nudge</h3><label>Streak-at-risk alert <select id="nh"><option value="">Off</option>' + [18, 19, 20, 21, 22].map(function (h) { return '<option value="' + h + '"' + (S.nudgeH === h ? ' selected' : '') + '>' + fmtT(new Date(2000, 0, 1, h, 0)) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="card"><h3>JARVIS voice <b class="' + (S.neural && kReady ? 'ok' : 'warn') + '">' + (S.neural ? (kReady ? 'NEURAL' : 'LOADING') : 'BASIC') + '</b></h3><p class="mut">A neural British butler voice with an AI filter, generated on your phone (free, works offline). One-time download of about 90 MB, so use Wi-Fi.</p>' +
      '<label class="sw"><input type="checkbox" id="nv"' + (S.neural ? ' checked' : '') + '> Neural JARVIS voice <small id="kst" class="mut">' + (S.neural ? (kReady ? 'ready ✓' : kPct ? 'downloading ' + kPct + '%' : 'starting…') : '') + '</small></label>' +
      '<label>Voice <select id="kv">' + [['bm_george', 'George (deep, calm)'], ['bm_fable', 'Fable (crisp)'], ['bm_lewis', 'Lewis (warm)'], ['bm_daniel', 'Daniel (light)']].map(function (o) { return '<option value="' + o[0] + '"' + (S.kvoice === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="sw"><input type="checkbox" id="fx"' + (S.fx ? ' checked' : '') + '> AI comms filter</label>' +
      '<label>Pace <input type="range" id="ks" min="0.85" max="1.25" step="0.05" value="' + S.kspeed + '"></label></div>' +
      '<div class="card"><h3>Voice</h3><label>My accent <select id="lg">' + [['en-GB', 'English (UK)'], ['en-IN', 'English (India/Sri Lanka)'], ['en-US', 'English (US)']].map(function (o) { return '<option value="' + o[0] + '"' + (S.lang === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label><label class="sw"><input type="checkbox" id="cv"' + (S.convo ? ' checked' : '') + '> Listen again when JARVIS asks a question</label><label class="sw"><input type="checkbox" id="vo"' + (S.voice ? ' checked' : '') + '> JARVIS speaks replies</label>' +
      '<label>Voice <select id="vn"><option value="">Auto (British)</option>' + vs.map(function (v) { return '<option' + (v.name === S.voiceName ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>Speed <input type="range" id="vr" min="0.7" max="1.4" step="0.05" value="' + S.rate + '"></label><button class="btn ghost" id="vt">Test voice</button></div>' +
      '<div class="card"><h3>About you</h3><label>JARVIS calls you <select id="ti">' + ['Sir', 'Boss', 'Akmal', 'Chief'].map(function (x) { return '<option' + (x === S.title ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label>Water goal (glasses) <input type="number" id="wg" min="1" max="20" value="' + S.waterGoal + '"></label><label>Weekly budget (Rs, 0 = none) <input type="number" id="bg" min="0" step="500" value="' + (S.budget || 0) + '"></label>' +
      '<label>Notifications while open <button class="chip" id="np">' + (window.Notification ? Notification.permission : 'n/a') + '</button></label></div>' +
      '<div class="card"><h3>Backup</h3><p class="mut">Everything is stored only on this phone. Export a backup now and then.</p><div class="row2"><button class="btn" id="exp">Export</button><label class="btn ghost">Import<input type="file" id="imp" accept=".json,application/json" hidden></label></div>' +
      '<button class="btn danger" id="wipe">Erase all data</button></div><p class="mut small c">JARVIS v7 · free · no AI fees · works offline</p></section>';
  }

  function doAct(key) {
    var p = key.split(':'), m = S.chat[+p[0]], a = m && m.a && m.a[+p[1]]; if (!a) return;
    if (a.g) { gConnect(false).then(function (em) { toast('Connected ' + em); if (a.retry) handle(a.retry); }, function (e) { toast(e.message); }); return; }
    if (a.say && a.say.indexOf('…') >= 0) { var inp = $('#inp'); if (inp) { inp.value = a.say.split('…')[0]; inp.focus(); } return; }
    if (a.say) return handle(a.say);
    if (a.share) { shareNote(a.share.split('\n')[0], a.share.split('\n').slice(1).join('\n')).then(function (ok) { if (!ok) { navigator.clipboard && navigator.clipboard.writeText(a.share.split('\n').slice(1).join('\n')); window.open('https://keep.google.com/', '_blank', 'noopener'); toast('Copied. Paste it into a new Keep note.'); } }); return; }
    if (a.pick) {
      var kind = a.pick.split(':')[0], rest = a.pick.slice(kind.length + 1), nm = rest.split('|')[0], body = rest.split('|')[1] || '';
      pickContact(nm).then(function (c) { if (!c || !c.phone) return; render();
        if (kind === 'call') location.href = 'tel:' + c.phone; else window.open('https://wa.me/' + waNum(c.phone) + '?text=' + encodeURIComponent(body), '_blank', 'noopener'); });
    }
  }
  /* Android Chrome Contact Picker: one tap, nothing leaves the phone */
  function pickContact(alias) {
    if (!('contacts' in navigator && 'select' in navigator.contacts)) {
      var nm = alias || prompt('Contact name?'); if (!nm) return Promise.resolve(null);
      var ph = prompt('Phone number for ' + nm + ' (e.g. 0771234567)'); if (!ph) return Promise.resolve(null);
      return Promise.resolve(storeContact(nm, ph, null, alias));
    }
    return navigator.contacts.select(['name', 'tel', 'email'], { multiple: false }).then(function (r) {
      if (!r || !r[0]) return null; var c = r[0];
      return storeContact((c.name && c.name[0]) || alias || 'Contact', c.tel && c.tel[0], c.email && c.email[0], alias);
    }, function () { return null; });
  }
  function storeContact(name, phone, email, alias) {
    var x = S.contacts.find(function (c) { return c.name.toLowerCase() === String(name).toLowerCase(); });
    if (!x) { x = { id: uid(), name: name, alias: [] }; S.contacts.push(x); }
    if (phone) x.phone = String(phone).replace(/[^\d+]/g, ''); if (email) x.email = email;
    alias = (alias || '').toLowerCase().trim(); x.alias = x.alias || []; if (alias && alias !== name.toLowerCase() && x.alias.indexOf(alias) < 0) x.alias.push(alias);
    save(); return x;
  }
  function render() {
    var old = $('#app'), app = document.createElement('main'); app.id = 'app'; if (view === 'talk') app.className = 't';
    app.innerHTML = view === 'habits' ? vHabits() : view === 'today' ? vToday() : view === 'life' ? vLife() : view === 'settings' ? vSettings() : vTalk();
    old.parentNode.replaceChild(app, old);
    document.querySelectorAll('nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + view); });
    if (view === 'talk') { renderChat(); tick(); }
    bind(app);
  }
  function go() { view = (location.hash || '#talk').slice(1) || 'talk'; if (['talk', 'today', 'habits', 'life', 'settings'].indexOf(view) < 0) view = 'talk'; render(); }

  function bind(app) {
    app.addEventListener('click', function (e) {
      var b = e.target.closest('button,[data-say]'); if (!b) return;
      var ds = b.dataset;
      if (b.id === 'mic') { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (er) {} return listen(); }
      if (ds.say) { if (view !== 'talk') location.hash = '#talk'; setTimeout(function () { handle(ds.say); }, 30); return; }
      if (ds.pray) { var d = dkey(); S.pray[d] = S.pray[d] || {}; S.pray[d][ds.pray] = S.pray[d][ds.pray] ? 0 : 1; }
      else if (ds.habit) { setHabit(ds.habit, !habitDoneOn(ds.habit, dkey())); }
      else if (ds.delhabit) { var hh = S.habits.find(function (x) { return x.id === ds.delhabit; }); if (!hh || !confirm('Stop tracking ' + hh.name + '? Its history is kept.')) return; S.habits = S.habits.filter(function (x) { return x !== hh; }); S.rems = S.rems.filter(function (q) { return q.habit !== hh.id; }); syncPush(); }
      else if (ds.act) { doAct(ds.act); return; }
      else if (ds.delcontact) { S.contacts = S.contacts.filter(function (x) { return x.id !== ds.delcontact; }); }
      else if (b.id === 'gcon') { var gi = $('#gcid'); if (gi) { S.gcid = gi.value.trim(); save(); } gConnect(!!S.gmail).then(function (em) { toast('Connected ' + em); render(); say('Google connected, ' + T() + '. Try "check my email" or "what\'s on my calendar today".'); }, function (e) { toast(e.message); }); return; }
      else if (b.id === 'ait') { var ki = $('#aik'); if (ki) S.ai.key = ki.value.trim(); save(); if (!S.ai.key) { toast('Paste a key first'); return; } toast('Testing…'); JA.ask(S.ai, 'Introduce yourself in one sentence.', aiCtx(), []).then(function (o) { toast('AI working ✓ (' + (S.ai.used || 'model') + ')'); say(o.reply || 'AI online.'); render(); }, function (e) { toast('AI error: ' + e.message.slice(0, 120)); }); return; }
      else if (b.id === 'aifx') { if (!confirm('Forget everything JARVIS has learned about you?')) return; S.facts = []; }
      else if (b.id === 'gdis') { JG.disconnect(); S.gmail = ''; }
      else if (b.id === 'addc') { pickContact(null).then(function (c) { if (c) { toast('Saved ' + c.name); render(); } }); return; }
      else if (ds.water) { S.water[dkey()] = (S.water[dkey()] || 0) + 1; }
      else if (ds.unrem) { var r = S.rems.find(function (x) { return x.id === ds.unrem; }); if (r) r.off = true; syncPush(); }
      else if (ds.task) { var t = S.tasks.find(function (x) { return x.id === ds.task; }); if (t) t.done = Date.now(); if (navigator.vibrate) navigator.vibrate(30); }
      else if (ds.untask) { var t2 = S.tasks.find(function (x) { return x.id === ds.untask; }); if (t2) delete t2.done; }
      else if (ds.deltask) { S.tasks = S.tasks.filter(function (x) { return x.id !== ds.deltask; }); }
      else if (ds.delspend) { if (!confirm('Delete this expense?')) return; S.spend = S.spend.filter(function (x) { return x.id !== ds.delspend; }); }
      else if (ds.deljr) { if (!confirm('Delete this journal entry?')) return; S.journal = S.journal.filter(function (x) { return x.id !== ds.deljr; }); }
      else if (ds.goalup) { var g = S.goals.find(function (x) { return x.id === ds.goalup; }); if (g) { g.pct = Math.min(100, (g.pct || 0) + 10); if (g.pct >= 100) g.done = Date.now(); } }
      else if (b.id === 'copy') { navigator.clipboard && navigator.clipboard.writeText(S.topic).then(function () { toast('Topic copied'); }); return; }
      else if (b.id === 'test') { ntfy('', { method: 'POST', body: 'Systems online. I will alert you here, ' + S.title + '.', headers: { Title: 'JARVIS', Tags: 'robot', Priority: '4' } }).then(function () { toast('Test sent — check the ntfy app'); }, function () { toast('Could not reach ntfy.sh — are you online?'); }); return; }
      else if (b.id === 'pushok') { S.pushOn = !S.pushOn; if (S.pushOn) { S.sent = {}; setTimeout(syncPush, 50); } else { Object.keys(S.sent).forEach(function (k) { ntfy('/' + k, { method: 'DELETE' }).catch(function () {}); }); S.sent = {}; } }
      else if (b.id === 'vt') { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); var was = S.voice; S.voice = true; speak('Good evening, ' + S.title + '. All systems are operational.'); S.voice = was; return; }
      else if (b.id === 'np') { if (window.Notification) Notification.requestPermission().then(render); return; }
      else if (b.id === 'exp') { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'jarvis-backup-' + dkey() + '.json'; a.click(); return; }
      else if (b.id === 'wipe') { if (confirm('Erase ALL JARVIS data on this phone? This cannot be undone.') && confirm('Really erase everything?')) { localStorage.removeItem(KEY); location.reload(); } return; }
      else return;
      save(); render();
    });
    app.addEventListener('change', function (e) {
      var id = e.target.id, v = e.target.value;
      if (id === 'vo') S.voice = e.target.checked; else if (id === 'vn') S.voiceName = v; else if (id === 'vr') S.rate = +v;
      else if (id === 'gcid') S.gcid = v.trim();
      else if (id === 'aik') S.ai.key = v.trim(); else if (id === 'aim') S.ai.model = v.trim(); else if (id === 'aib') S.ai.base = v.trim(); else if (id === 'aimo') S.ai.mode = v;
      else if (id === 'aip') { if (S.ai.provider !== v) { S.ai.key = ''; S.ai.model = ''; S.ai.base = ''; } S.ai.provider = v; save(); render(); return; }
      else if (id === 'nv') { S.neural = e.target.checked; if (S.neural) kInit(); save(); render(); return; }
      else if (id === 'kv') { S.kvoice = v; save(); speak('Good evening, ' + T() + '. All systems are operational.'); return; }
      else if (id === 'fx') S.fx = e.target.checked; else if (id === 'ks') S.kspeed = +v;
      else if (id === 'lg') S.lang = v; else if (id === 'cv') S.convo = e.target.checked; else if (id === 'nh') { S.nudgeH = v === '' ? null : +v; syncPush(); }
      else if (id === 'ti') S.title = v; else if (id === 'wg') S.waterGoal = Math.max(1, +v || 8); else if (id === 'bg') S.budget = Math.max(0, +v || 0);
      else if (id === 'imp') {
        var f = e.target.files[0]; if (!f) return;
        f.text().then(function (txt) { var o; try { o = JSON.parse(txt); } catch (er) { o = null; } if (!o || !Array.isArray(o.chat) || !Array.isArray(o.rems)) return toast('That is not a JARVIS backup.'); if (!confirm('Replace all data on this phone with this backup?')) return; localStorage.setItem(KEY, JSON.stringify(o)); location.reload(); });
        return;
      } else return;
      save();
    });
    var hf = $('#hf', app);
    if (hf) hf.addEventListener('submit', function (e) { e.preventDefault(); var v = $('#hin').value.trim(); if (!v) return; var r = JP.parse('new habit ' + v); act(r.intent === 'addHabit' ? r : { intent: 'addHabit', name: v, h: null }, v); save(); syncPush(); render(); toast('Habit added'); });
    var f = $('#f', app);
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var v = $('#inp').value.trim(); if (v) { $('#inp').value = ''; handle(v); } });
    if (view === 'settings') updPushBadge(0);
  }

  /* ---------- boot ---------- */
  load();
  if (synth) { loadVoices(); synth.onvoiceschanged = function () { loadVoices(); if (view === 'settings') render(); }; }
  applyFreezes(); save();
  if (S.neural) kInit();
  window.addEventListener('hashchange', go);
  go();
  if (!S.onboard) { S.onboard = true; S.chat = []; say('Hello. I am JARVIS, your personal assistant. I will keep your reminders, tasks, habits, prayers, sleep, mood, spending, journal and goals. Everything stays on this phone and costs nothing. Tap the reactor and speak, or type below. First, set up phone alerts in Settings so my reminders reach you when I am closed. Say "help" any time.'); }
  if (S.freezeMsg) { var fm = S.freezeMsg; S.freezeMsg = ''; setTimeout(function () { say(fm); }, 300); }
  else if (S.lastBrief !== dkey() && new Date().getHours() >= 5) { S.lastBrief = dkey(); save(); setTimeout(function () { say(briefing()); }, 400); }
  setInterval(tick, 15e3);
  syncPush(); setInterval(syncPush, 10 * 60e3);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); syncPush(); } });
  window.addEventListener('online', syncPush);
  if ('serviceWorker' in navigator) { var hadSW = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (rg) { rg.update(); document.addEventListener('visibilitychange', function () { if (!document.hidden) rg.update(); }); }).catch(function () {}); navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadSW && !window.__rl) { window.__rl = 1; location.reload(); } }); }
  window.JV = { handle: handle, S: function () { return S; }, setHabit: setHabit, bigStreak: bigStreak };
})();

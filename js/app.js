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
  function fmtT(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function fmtD(t) {
    var d = dayStart(t), today = dayStart();
    if (d === today) return 'today'; if (d === today + DAY) return 'tomorrow'; if (d === today - DAY) return 'yesterday';
    return new Date(t).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function when(t) { return fmtD(t) + ' at ' + fmtT(t); }
  function lkr(n) { return 'Rs ' + Math.round(n).toLocaleString('en-LK'); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

  /* ---------- state ---------- */
  var DEF = { name: '', title: 'Sir', chat: [], rems: [], tasks: [], habits: [{ id: 'gym', name: 'Gym', icon: '🏋️' }, { id: 'read', name: 'Read 20 min', icon: '📖' }, { id: 'quran', name: 'Quran', icon: '📗' }], hlog: {}, water: {}, waterGoal: 8, pray: {}, mood: [], sleep: [], spend: [], journal: [], goals: [], topic: '', sent: {}, voice: true, rate: 1, voiceName: '', budget: 0, lastBrief: '', onboard: false };
  var S;
  function load() {
    var raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { raw = null; }
    S = Object.assign(JSON.parse(JSON.stringify(DEF)), raw && typeof raw === 'object' ? raw : {});
    ['chat', 'rems', 'tasks', 'habits', 'mood', 'sleep', 'spend', 'journal', 'goals'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
    ['hlog', 'water', 'pray', 'sent'].forEach(function (k) { if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {}; });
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
  function speak(text) {
    if (!S.voice || !synth) return;
    try {
      synth.cancel();
      var u = new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g, '').replace(/[•·]/g, ',').replace(/Rs /g, 'rupees ').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, ''));
      var v = bestVoice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = S.rate || 1; u.pitch = 0.9;
      u.onstart = function () { document.body.classList.add('speaking'); };
      u.onend = u.onerror = function () { document.body.classList.remove('speaking'); };
      synth.speak(u);
    } catch (e) {}
  }

  /* ---------- voice in (free Web Speech API) ---------- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null, listening = false;
  function listen() {
    if (!SR) { toast('Voice input needs Chrome on Android. You can type instead.'); $('#inp').focus(); return; }
    if (listening) { try { rec.stop(); } catch (e) {} return; }
    if (synth) synth.cancel();
    rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    var final = '';
    rec.onstart = function () { listening = true; document.body.classList.add('listening'); setLive('Listening…'); beep(880); };
    rec.onresult = function (e) {
      var interim = ''; final = '';
      for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) final += e.results[i][0].transcript; else interim += e.results[i][0].transcript; }
      setLive(final || interim);
    };
    rec.onerror = function (e) { if (e.error === 'not-allowed') toast('Microphone blocked. Allow mic access for this site in Chrome settings.'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Voice error: ' + e.error); };
    rec.onend = function () { listening = false; document.body.classList.remove('listening'); setLive(''); if (final.trim()) handle(final.trim()); };
    try { rec.start(); } catch (e) { listening = false; }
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
    syncing = true;
    var now = Date.now(), want = {}, jobs = [];
    S.rems.forEach(function (r) {
      if (r.off) return;
      JP.occurrences(r, now + 15e3, now + WINDOW).slice(0, 40).forEach(function (t) { want[seq(r.id, t)] = { t: t, r: r }; });
    });
    // keep-alive: if JARVIS isn't opened for ~3 days, remind to open it so recurring reminders keep flowing
    if (S.rems.some(function (r) { return r.recur && !r.off; })) { var ka = now + WINDOW - 60e3; want['jkeep'] = { t: ka, keep: true }; }
    Object.keys(S.sent).forEach(function (k) { if (!want[k] && S.sent[k] > now) jobs.push(function () { return ntfy('/' + k, { method: 'DELETE' }).then(function () { delete S.sent[k]; }); }); else if (S.sent[k] <= now) delete S.sent[k]; });
    Object.keys(want).forEach(function (k) {
      if (S.sent[k] === want[k].t) return;
      var w = want[k], body = w.keep ? 'Open me once so I can keep your recurring reminders running, ' + S.title + '.' : w.r.text;
      jobs.push(function () {
        return ntfy('/' + k, { method: 'POST', body: body, headers: { 'Title': w.keep ? 'JARVIS — check in' : 'JARVIS', 'At': String(Math.floor(w.t / 1000)), 'Tags': w.keep ? 'robot' : 'bell', 'Priority': w.keep ? '3' : '4', 'Click': location.href.split('#')[0] } })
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
        say('⏰ ' + cap(r.text) + ', ' + S.title + '.', true);
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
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

  var ACK = ['Done, {T}.', 'Noted, {T}.', 'Consider it done, {T}.', 'Logged, {T}.', 'As you wish, {T}.', 'Very good, {T}.'];
  function ack() { return pick(ACK).replace('{T}', T()); }

  function briefing() {
    var now = Date.now(), h = new Date().getHours(), parts = [];
    var g = h < 5 ? 'Burning the midnight oil, ' : h < 12 ? 'Good morning, ' : h < 17 ? 'Good afternoon, ' : 'Good evening, ';
    parts.push(g + T() + (S.name ? '' : '') + '. It is ' + fmtT(now) + '.');
    var upcoming = S.rems.filter(function (r) { return !r.off; }).map(function (r) { return { r: r, t: nextOcc(r) }; }).filter(function (x) { return x.t && x.t < dayStart() + DAY; }).sort(function (a, b) { return a.t - b.t; });
    parts.push(upcoming.length ? 'You have ' + upcoming.length + ' reminder' + (upcoming.length > 1 ? 's' : '') + ' left today: ' + upcoming.slice(0, 4).map(function (x) { return x.r.text + ' at ' + fmtT(x.t); }).join('; ') + '.' : 'No more reminders today.');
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
    if (gl) { var dl = Math.ceil((gl.by - now) / DAY); parts.push('Goal "' + gl.text + '" is at ' + (gl.pct || 0) + '% with ' + dl + ' day' + (dl === 1 ? '' : 's') + ' to go.'); }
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
    if (!focus || focus === 'sleep') out.push(a.sleep != null ? 'Sleep averaged ' + a.sleep.toFixed(1) + ' hours over ' + a.sleepN + ' night' + (a.sleepN > 1 ? 's' : '') + cmp(a.sleep, b.sleep, 'h', true) + '.' + (a.sleep < 6.5 ? ' That is below what you need, ' + T() + '. An earlier night would not go amiss.' : '') : 'No sleep logged this week.');
    if (!focus || focus === 'mood') out.push(a.mood != null ? 'Mood averaged ' + a.mood.toFixed(1) + ' out of 10' + cmp(a.mood, b.mood, '', true) + '.' : 'No mood check-ins this week.');
    if (focus) return out.join(' ');
    out.push('Prayers logged: ' + a.prayers + ' of 35.');
    var hk = Object.keys(a.habits); if (hk.length) out.push('Habits: ' + hk.map(function (k) { return k + ' ' + a.habits[k] + '/7'; }).join(', ') + '.');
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
    if (gs.length) out.push('Goals: ' + gs.map(function (g) { return g.text + ' ' + (g.pct || 0) + '%'; }).join(', ') + '.');
    var weakest = hk.sort(function (x, y) { return a.habits[x] - a.habits[y]; })[0];
    if (weakest && a.habits[weakest] < 4) out.push('Suggested focus for next week: ' + weakest + '. Shall I set a daily reminder for it?');
    return out.join(' ');
  }

  function help() {
    return 'At your service, ' + T() + '. Tap the reactor and talk, or type. For example:<br>' +
      '• "Remind me to call mum at 6pm" / "every day at 9pm to journal"<br>• "Add task finish the proposal by Friday", "done proposal"<br>' +
      '• "Spent 1500 on lunch", "how much did I spend this week"<br>• "I slept 7 hours", "feeling great", "mood 6 tired"<br>' +
      '• "Journal: …", "prayed fajr and dhuhr", "drank 2 glasses of water", "went to the gym"<br>' +
      '• "New goal: run a 10k by March", "goal 10k to 40%"<br>• "Briefing", "weekly review", "cancel reminder call mum"';
  }

  function handle(text) {
    say(text, false, true);
    var r = JP.parse(text), out;
    try { out = act(r, text); } catch (e) { out = 'My apologies, ' + T() + ', something went wrong: ' + e.message; }
    save(); render();
    say(out);
    if (r.intent === 'reminder' || r.intent === 'cancelRem') syncPush();
  }

  function act(r, text) {
    var now = Date.now(), x;
    switch (r.intent) {
      case 'greet': return briefing();
      case 'thanks': return pick(['Always a pleasure, ' + T() + '.', 'Happy to help, ' + T() + '.', 'Of course, ' + T() + '.']);
      case 'help': return help();
      case 'time': return 'It is ' + fmtT(now) + ' on ' + new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + T() + '.';
      case 'reminder':
        if (!r.text) return 'What should I remind you about, ' + T() + '?';
        if (!r.recur && r.at < now) return 'That time has already passed, ' + T() + '. When should I remind you?';
        x = { id: uid(), text: r.text, at: r.at, recur: r.recur || null, created: now };
        S.rems.push(x);
        return ack() + ' I will remind you to ' + r.text + ' ' + (r.recur ? recurTxt(r.recur) : when(r.at)) + '.' + (r.guessed ? ' (I took that as a reminder. Say "cancel reminder ' + r.text + '" if not.)' : '') + (S.pushOn ? '' : ' Note: phone alerts are not set up yet, so I can only alert you while I am open. See Settings.');
      case 'remNoTime': return 'When should I remind you to ' + (r.text || 'do that') + ', ' + T() + '? Try "remind me to ' + (r.text || '…') + ' at 5pm".';
      case 'listRems':
        x = S.rems.filter(function (r) { return !r.off; });
        return x.length ? 'Your reminders: ' + x.map(function (r) { return r.text + ' — ' + (r.recur ? recurTxt(r.recur) : when(r.at)); }).join('; ') + '.' : 'No active reminders, ' + T() + '.';
      case 'cancelRem':
        x = findBy(S.rems.filter(function (r) { return !r.off; }), r.q);
        if (!x) return 'I could not find a reminder matching "' + r.q + '".';
        x.off = true; return 'Cancelled the reminder to ' + x.text + '.';
      case 'task':
        S.tasks.push({ id: uid(), text: r.text, due: r.due, t: now });
        return ack() + ' Added "' + r.text + '"' + (r.due ? ', due ' + fmtD(r.due) : '') + '. You have ' + S.tasks.filter(function (t) { return !t.done; }).length + ' open.' + (r.timed ? ' Want a reminder too? Say "remind me to ' + r.text + ' ' + when(r.due) + '".' : '');
      case 'listTasks':
        x = S.tasks.filter(function (t) { return !t.done; });
        return x.length ? 'Open tasks: ' + x.map(function (t, i) { return (i + 1) + '. ' + t.text + (t.due ? ' (' + fmtD(t.due) + ')' : ''); }).join('; ') + '.' : 'Your list is clear, ' + T() + '. Impressive.';
      case 'done':
        x = findBy(S.tasks.filter(function (t) { return !t.done; }), r.q);
        if (!x) { var hb = findBy(S.habits, r.q, 'name'); if (hb) { markHabit(hb.id); return ack() + ' ' + hb.name + ' marked for today. Streak: ' + streak(function (d) { return S.hlog[d] && S.hlog[d][hb.id]; }) + ' day(s).'; } return 'I could not find a task matching "' + r.q + '".'; }
        x.done = now; return pick(['Excellent work, ' + T() + '.', 'Splendid.', 'One less thing.']) + ' "' + x.text + '" is done. ' + S.tasks.filter(function (t) { return !t.done; }).length + ' to go.';
      case 'spend':
        x = { id: uid(), amt: r.amt, note: r.note, cat: r.cat, t: r.yesterday ? now - DAY : now };
        S.spend.push(x);
        var wk = weekStats(0).spend;
        return ack() + ' ' + lkr(r.amt) + ' on ' + r.note + ' (' + r.cat + '). This week: ' + lkr(wk) + '.' + (S.budget && wk > S.budget ? ' That is over your weekly budget of ' + lkr(S.budget) + ', ' + T() + '.' : '');
      case 'spendQ':
        var from = r.range === 'today' ? dayStart() : r.range === 'month' ? new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime() : now - 7 * DAY;
        x = S.spend.filter(function (s) { return s.t >= from; }); var tot = x.reduce(function (s, e) { return s + e.amt; }, 0), c = {};
        x.forEach(function (e) { c[e.cat] = (c[e.cat] || 0) + e.amt; });
        return 'You spent ' + lkr(tot) + (r.range === 'today' ? ' today' : r.range === 'month' ? ' this month' : ' in the last 7 days') + (tot ? ': ' + Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return k + ' ' + lkr(c[k]); }).join(', ') : '') + '.';
      case 'sleep':
        if (!(r.hours > 0 && r.hours < 20)) return 'That does not look right, ' + T() + '. Try "I slept 7 hours".';
        S.sleep = S.sleep.filter(function (s) { return s.d !== dkey(); }); S.sleep.push({ d: dkey(), h: r.hours, t: now });
        return ack() + ' ' + r.hours + ' hours of sleep. ' + (r.hours < 6 ? 'Running a little low, ' + T() + '. Go easy on the caffeine.' : r.hours >= 7.5 ? 'Well rested. Excellent.' : 'Respectable.');
      case 'mood':
        S.mood.push({ score: r.score, note: r.note, t: now });
        return (r.score <= 3 ? 'I am sorry to hear that, ' + T() + '. Would it help to write it down? Say "journal" and tell me about it.' : r.score >= 8 ? 'Glad to hear it, ' + T() + '.' : 'Noted, ' + T() + '.') + ' Mood ' + r.score + '/10 logged.';
      case 'journal':
        S.journal.push({ id: uid(), text: r.text, t: now });
        return 'Entry saved to your journal, ' + T() + '. ' + S.journal.length + ' entries so far.';
      case 'goal':
        S.goals.push({ id: uid(), text: r.text, by: r.by, pct: 0, t: now });
        return 'A worthy objective. Goal set: ' + r.text + (r.by ? ' by ' + new Date(r.by).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }) : '') + '. Update me with "goal ' + r.text.split(' ').slice(-1)[0] + ' to 20%".';
      case 'goalProg':
        x = findBy(S.goals, r.q); if (!x) return 'No goal matching "' + r.q + '".';
        x.pct = r.pct; if (r.pct >= 100) x.done = now;
        return r.pct >= 100 ? 'Goal achieved: ' + x.text + '. Congratulations, ' + T() + '.' : ack() + ' ' + x.text + ' is now at ' + r.pct + '%.';
      case 'listGoals':
        return S.goals.length ? 'Your goals: ' + S.goals.map(function (g) { return g.text + ' ' + (g.pct || 0) + '%' + (g.by ? ' (by ' + new Date(g.by).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ')' : ''); }).join('; ') + '.' : 'No goals yet. Say "new goal: …".';
      case 'pray':
        var d = dkey(); S.pray[d] = S.pray[d] || {}; r.which.forEach(function (p) { S.pray[d][p] = 1; });
        var n = PRAYERS.filter(function (p) { return S.pray[d][p]; }).length;
        return 'Logged ' + r.which.map(cap).join(', ') + '. ' + n + ' of 5 today.' + (n === 5 ? ' All five, ' + T() + '. MashaAllah.' : '');
      case 'water':
        S.water[dkey()] = (S.water[dkey()] || 0) + r.n; x = S.water[dkey()];
        return x + ' of ' + S.waterGoal + ' glasses today.' + (x >= S.waterGoal ? ' Hydration target met.' : '');
      case 'habitDone':
        x = S.habits.find(function (h) { return h.id === r.name; }) || findBy(S.habits, r.name, 'name');
        if (!x) { x = { id: r.name, name: cap(r.name), icon: '✅' }; S.habits.push(x); }
        markHabit(x.id);
        return ack() + ' ' + x.name + ' done. Streak: ' + streak(function (dd) { return S.hlog[dd] && S.hlog[dd][x.id]; }) + ' day(s).';
      case 'addHabit':
        S.habits.push({ id: uid(), name: cap(r.name), icon: '✅' }); return 'I will track "' + cap(r.name) + '" daily. Tick it on the Today tab or say "done ' + r.name + '".';
      case 'briefing': return briefing();
      case 'review': return review(r.focus);
      default:
        return pick(['I did not quite catch that, ' + T() + '.', 'I am afraid that is beyond my current protocols, ' + T() + '.']) + ' Should I save it as a journal note? Say "journal: ' + text.slice(0, 40) + (text.length > 40 ? '…' : '') + '". Or say "help".';
    }
  }

  function say(text, alert, user) {
    S.chat.push({ u: !!user, x: text, t: Date.now() });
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
    box.innerHTML = items.length ? items.map(function (m) { return '<div class="msg ' + (m.u ? 'me' : 'jv') + '">' + (m.u ? esc(m.x) : esc(m.x).replace(/&lt;br&gt;/g, '<br>')) + '</div>'; }).join('') : '<div class="msg jv">' + help() + '</div>';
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
      '<h2>Habits</h2><div class="list">' + todayHabits().map(function (x) { var st = streak(function (dd) { return S.hlog[dd] && S.hlog[dd][x.h.id]; }); return '<button class="li chk' + (x.done ? ' on' : '') + '" data-habit="' + x.h.id + '"><i></i><span>' + esc(x.h.icon + ' ' + x.h.name) + '</span><em>' + (st ? '🔥 ' + st : '') + '</em></button>'; }).join('') +
      '<button class="li" data-water="1"><i class="plus">+</i><span>💧 Glass of water</span><em>' + w + '</em></button></div>' +
      '<h2>Reminders</h2><div class="list">' + (up.length ? up.slice(0, 12).map(function (x) { return '<div class="li"><span>' + esc(x.r.text) + '<small>' + (x.r.recur ? recurTxt(x.r.recur) + ' · next ' + fmtD(x.t) : when(x.t)) + '</small></span><button class="x" data-unrem="' + x.r.id + '">✕</button></div>'; }).join('') : '<p class="mut">None. Say “remind me to … at …”.</p>') + '</div>' +
      '<h2>Tasks</h2><div class="list">' + (open.length ? open.map(function (t) { var od = t.due && t.due < dayStart(); return '<div class="li"><button class="ck" data-task="' + t.id + '"></button><span>' + esc(t.text) + (t.due ? '<small class="' + (od ? 'red' : '') + '">' + (od ? 'overdue · ' : 'due ') + fmtD(t.due) + '</small>' : '') + '</span><button class="x" data-deltask="' + t.id + '">✕</button></div>'; }).join('') : '<p class="mut">Clear. Say “add task …”.</p>') +
      doneToday.map(function (t) { return '<div class="li done"><button class="ck on" data-untask="' + t.id + '"></button><span>' + esc(t.text) + '</span></div>'; }).join('') + '</div></section>';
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
      '<div class="card"><h3>Voice</h3><label class="sw"><input type="checkbox" id="vo"' + (S.voice ? ' checked' : '') + '> JARVIS speaks replies</label>' +
      '<label>Voice <select id="vn"><option value="">Auto (British)</option>' + vs.map(function (v) { return '<option' + (v.name === S.voiceName ? ' selected' : '') + '>' + esc(v.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>Speed <input type="range" id="vr" min="0.7" max="1.4" step="0.05" value="' + S.rate + '"></label><button class="btn ghost" id="vt">Test voice</button></div>' +
      '<div class="card"><h3>About you</h3><label>JARVIS calls you <select id="ti">' + ['Sir', 'Boss', 'Akmal', 'Chief'].map(function (x) { return '<option' + (x === S.title ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label>Water goal (glasses) <input type="number" id="wg" min="1" max="20" value="' + S.waterGoal + '"></label><label>Weekly budget (Rs, 0 = none) <input type="number" id="bg" min="0" step="500" value="' + (S.budget || 0) + '"></label>' +
      '<label>Notifications while open <button class="chip" id="np">' + (window.Notification ? Notification.permission : 'n/a') + '</button></label></div>' +
      '<div class="card"><h3>Backup</h3><p class="mut">Everything is stored only on this phone. Export a backup now and then.</p><div class="row2"><button class="btn" id="exp">Export</button><label class="btn ghost">Import<input type="file" id="imp" accept=".json,application/json" hidden></label></div>' +
      '<button class="btn danger" id="wipe">Erase all data</button></div><p class="mut small c">JARVIS v1 · free · no AI fees · works offline</p></section>';
  }

  function render() {
    var old = $('#app'), app = document.createElement('main'); app.id = 'app'; if (view === 'talk') app.className = 't';
    app.innerHTML = view === 'today' ? vToday() : view === 'life' ? vLife() : view === 'settings' ? vSettings() : vTalk();
    old.parentNode.replaceChild(app, old);
    document.querySelectorAll('nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + view); });
    if (view === 'talk') { renderChat(); tick(); }
    bind(app);
  }
  function go() { view = (location.hash || '#talk').slice(1) || 'talk'; if (['talk', 'today', 'life', 'settings'].indexOf(view) < 0) view = 'talk'; render(); }

  function bind(app) {
    app.addEventListener('click', function (e) {
      var b = e.target.closest('button,[data-say]'); if (!b) return;
      var ds = b.dataset;
      if (b.id === 'mic') return listen();
      if (ds.say) { if (view !== 'talk') location.hash = '#talk'; setTimeout(function () { handle(ds.say); }, 30); return; }
      if (ds.pray) { var d = dkey(); S.pray[d] = S.pray[d] || {}; S.pray[d][ds.pray] = S.pray[d][ds.pray] ? 0 : 1; }
      else if (ds.habit) { var d2 = dkey(); S.hlog[d2] = S.hlog[d2] || {}; S.hlog[d2][ds.habit] = S.hlog[d2][ds.habit] ? 0 : 1; if (S.hlog[d2][ds.habit] && navigator.vibrate) navigator.vibrate(30); }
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
      else if (b.id === 'vt') { var was = S.voice; S.voice = true; speak('Good evening, ' + S.title + '. All systems are operational.'); S.voice = was; return; }
      else if (b.id === 'np') { if (window.Notification) Notification.requestPermission().then(render); return; }
      else if (b.id === 'exp') { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); a.download = 'jarvis-backup-' + dkey() + '.json'; a.click(); return; }
      else if (b.id === 'wipe') { if (confirm('Erase ALL JARVIS data on this phone? This cannot be undone.') && confirm('Really erase everything?')) { localStorage.removeItem(KEY); location.reload(); } return; }
      else return;
      save(); render();
    });
    app.addEventListener('change', function (e) {
      var id = e.target.id, v = e.target.value;
      if (id === 'vo') S.voice = e.target.checked; else if (id === 'vn') S.voiceName = v; else if (id === 'vr') S.rate = +v;
      else if (id === 'ti') S.title = v; else if (id === 'wg') S.waterGoal = Math.max(1, +v || 8); else if (id === 'bg') S.budget = Math.max(0, +v || 0);
      else if (id === 'imp') {
        var f = e.target.files[0]; if (!f) return;
        f.text().then(function (txt) { var o; try { o = JSON.parse(txt); } catch (er) { o = null; } if (!o || !Array.isArray(o.chat) || !Array.isArray(o.rems)) return toast('That is not a JARVIS backup.'); if (!confirm('Replace all data on this phone with this backup?')) return; localStorage.setItem(KEY, JSON.stringify(o)); location.reload(); });
        return;
      } else return;
      save();
    });
    var f = $('#f', app);
    if (f) f.addEventListener('submit', function (e) { e.preventDefault(); var v = $('#inp').value.trim(); if (v) { $('#inp').value = ''; handle(v); } });
    if (view === 'settings') updPushBadge(0);
  }

  /* ---------- boot ---------- */
  load();
  if (synth) { loadVoices(); synth.onvoiceschanged = function () { loadVoices(); if (view === 'settings') render(); }; }
  window.addEventListener('hashchange', go);
  go();
  if (!S.onboard) { S.onboard = true; S.chat = []; say('Hello. I am JARVIS, your personal assistant. I will keep your reminders, tasks, habits, prayers, sleep, mood, spending, journal and goals. Everything stays on this phone and costs nothing. Tap the reactor and speak, or type below. First, set up phone alerts in Settings so my reminders reach you when I am closed. Say "help" any time.'); }
  else if (S.lastBrief !== dkey() && new Date().getHours() >= 5) { S.lastBrief = dkey(); save(); setTimeout(function () { say(briefing()); }, 400); }
  setInterval(tick, 15e3);
  syncPush(); setInterval(syncPush, 10 * 60e3);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); syncPush(); } });
  window.addEventListener('online', syncPush);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  window.JV = { handle: handle, S: function () { return S; } };
})();

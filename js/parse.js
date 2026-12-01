/* JARVIS natural-language parser. Pure functions, no DOM. Works in browser + node (tests). */
(function (G) {
  var NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, half: 0.5, couple: 2, few: 3 };
  var DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var NW = '(\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty five|forty|half|couple|few)';

  function num(s) { if (s == null) return NaN; s = String(s).trim(); return s in NUM ? NUM[s] : parseFloat(s); }
  function clean(s) { return s.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/ (by|on|at|before|for|from)$/, '').trim(); }
  function at(d, h, m) { var x = new Date(d); x.setHours(h, m || 0, 0, 0); return x; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }

  /* Extract a time/date (+ recurrence) from text. Returns {date, recur, rest, hasTime} or null. */
  function parseWhen(text, now) {
    now = now || new Date();
    var t = ' ' + text.toLowerCase() + ' ', m, date = null, h = null, mi = 0, day = null, recur = null, rel = false;
    function cut(re) { t = t.replace(re, ' '); }

    // relative: in 20 minutes / in an hour / in 2 days / in half an hour
    m = t.match(new RegExp(' in (?:about )?' + NW + '(?: and a half)? ?(minutes?|mins?|hours?|hrs?|days?|weeks?|seconds?|secs?)(?: and (\\d+) ?(?:minutes?|mins?))? '));
    if (!m) { m = t.match(/ in half an? (hour) /); if (m) m = [m[0], 'half', 'hour']; }
    if (m) {
      var n = num(m[1]); if (/and a half/.test(m[0])) n += 0.5;
      var u = m[2][0] === 'h' ? 3600e3 : m[2][0] === 'd' ? 864e5 : m[2][0] === 'w' ? 6048e5 : m[2][0] === 's' ? 1e3 : 60e3;
      var ms = n * u + (m[3] ? +m[3] * 60e3 : 0);
      date = new Date(now.getTime() + ms); rel = true; cut(m[0]);
      if (u >= 864e5) { day = date; date = null; rel = false; }
    }

    // recurrence
    if ((m = t.match(/ every ?(week ?day|weekday)s? /)) || (m = t.match(/ on weekdays /))) { recur = { t: 'weekdays' }; cut(m[0]); }
    else if ((m = t.match(/ every (sunday|monday|tuesday|wednesday|thursday|friday|saturday)s? /)) || (m = t.match(/ on (sunday|monday|tuesday|wednesday|thursday|friday|saturday)s /))) { recur = { t: 'weekly', dow: DOW.indexOf(m[1]) }; cut(m[0]); }
    else if ((m = t.match(/ (every ?day|daily|each day|every (morning|evening|night|afternoon)) /))) {
      recur = { t: 'daily' }; cut(m[0]);
      if (m[2]) t += ' ' + (m[2] === 'night' ? 'tonight' : 'this ' + m[2]) + ' ';
    }
    else if ((m = t.match(/ every (\d+|two|three|four|five|six) hours? /))) { recur = { t: 'hourly', n: num(m[1]) }; cut(m[0]); }
    else if ((m = t.match(/ every hour /))) { recur = { t: 'hourly', n: 1 }; cut(m[0]); }

    // clock time
    m = t.match(/ (?:at |@ ?|by )?(\d{1,2})(?:[:.](\d{2}))? ?(a\.?m\.?|p\.?m\.?)(?= )/) ||
        t.match(/ (?:at|@) ?(\d{1,2})(?:[:.](\d{2}))?(?= )/) ||
        t.match(/ (\d{1,2})[:.](\d{2})(?= )/);
    if (m) {
      h = +m[1]; mi = m[2] ? +m[2] : 0; var ap = m[3] ? m[3][0] : null;
      if (h <= 24 && mi < 60) {
        if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0;
        if (!ap && h >= 1 && h <= 6) h += 12; // "at 5" -> 5pm
        cut(m[0]);
      } else h = null;
    }
    if (h == null && (m = t.match(/ (?:at )?(noon|midday|midnight) /))) { h = m[1] === 'midnight' ? 0 : 12; cut(m[0]); }

    // day words
    if ((m = t.match(/ (?:the )?day after tomorrow /))) { day = addDays(now, 2); cut(m[0]); }
    else if ((m = t.match(/ (tomorrow|tmrw|tmr)( morning| afternoon| evening| night)? /))) { day = addDays(now, 1); if (m[2] && h == null) h = { ' morning': 8, ' afternoon': 14, ' evening': 18, ' night': 21 }[m[2]]; cut(m[0]); }
    else if ((m = t.match(/ (today|tonight|this (morning|afternoon|evening))(?= )/))) { day = now; if (h == null) h = { tonight: 20 }[m[1]] || { morning: 8, afternoon: 14, evening: 18 }[m[2]] || null; if (m[1] === 'tonight' && h != null && h < 12) h += 12; cut(m[0]); }
    else if ((m = t.match(/ (?:on |this |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday) /))) {
      var tgt = DOW.indexOf(m[1]), diff = (tgt - now.getDay() + 7) % 7; if (diff === 0 || /next/.test(m[0])) diff = diff || 7;
      day = addDays(now, diff); cut(m[0]);
    }
    else if ((m = t.match(new RegExp(' (?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(' + MON.join('|') + ')[a-z]* ')) ) || (m = t.match(new RegExp(' (?:on )?(' + MON.join('|') + ')[a-z]* (\\d{1,2})(?:st|nd|rd|th)? ')))) {
      var dd = /\d/.test(m[1]) ? +m[1] : +m[2], mm = MON.indexOf((/\d/.test(m[1]) ? m[2] : m[1]).slice(0, 3));
      var cand = new Date(now.getFullYear(), mm, dd); if (cand < at(now, 0)) cand.setFullYear(cand.getFullYear() + 1);
      day = cand; cut(m[0]);
    }
    if (h == null && (m = t.match(/ in the (morning|afternoon|evening) /))) { h = { morning: 8, afternoon: 14, evening: 18 }[m[1]]; cut(m[0]); }
    if (h == null && (m = t.match(/ (?:at )?night /)) && (recur || day)) { h = 21; cut(m[0]); }

    if (!date && h == null && !day && !recur) return null;
    if (!date && h == null && !day && recur && recur.t === 'hourly') date = new Date(now.getTime() + recur.n * 3600e3);
    if (!date) {
      var base = day || now, hh = h == null ? (recur || day ? 9 : null) : h;
      if (hh == null) return null;
      date = at(base, hh, h == null ? 0 : mi);
      if (!day && date <= now) {
        if (recur && recur.t === 'weekly') {} else date = addDays(date, 1);
      }
      if (recur && recur.t === 'weekly') { var df = (recur.dow - date.getDay() + 7) % 7; date = addDays(date, df); if (date <= now) date = addDays(date, 7); }
      if (recur && recur.t === 'weekdays') { while (date.getDay() === 0 || date.getDay() === 6) date = addDays(date, 1); }
    }
    if (recur) { recur.h = date.getHours(); recur.m = date.getMinutes(); }
    return { date: date, recur: recur, rest: clean(t), hasTime: h != null || rel };
  }

  /* Next occurrence(s) of a reminder within [from,to]. */
  function occurrences(r, from, to) {
    var out = [];
    if (!r.recur) { if (r.at >= from && r.at <= to) out.push(r.at); return out; }
    var R = r.recur;
    if (R.t === 'hourly') { var step = R.n * 3600e3, x = r.at; if (x < from) x += Math.ceil((from - x) / step) * step; for (; x <= to; x += step) out.push(x); return out; }
    var d = new Date(Math.max(from, r.at)); d.setHours(0, 0, 0, 0);
    for (var i = 0; i < 400 && d.getTime() <= to; i++, d.setDate(d.getDate() + 1)) {
      var dw = d.getDay();
      if (R.t === 'weekly' && dw !== R.dow) continue;
      if (R.t === 'weekdays' && (dw === 0 || dw === 6)) continue;
      var tt = at(d, R.h, R.m).getTime();
      if (tt >= from && tt <= to && tt >= r.at - 60e3) out.push(tt);
    }
    return out;
  }

  var MOODW = [[/\b(amazing|fantastic|awesome|incredible|on top of the world|brilliant|excellent)\b/, 9], [/\b(great|happy|good|productive|energetic|blessed|grateful|motivated)\b/, 8], [/\b(okay|ok|fine|alright|not bad|calm)\b/, 6], [/\b(meh|tired|bored|exhausted|sleepy|lazy)\b/, 5], [/\b(stressed|anxious|worried|overwhelmed|frustrated|angry|annoyed)\b/, 4], [/\b(sad|bad|down|low|lonely|upset|sick)\b/, 3], [/\b(terrible|awful|depressed|horrible|miserable)\b/, 2]];
  var CATS = [['Food', /\b(lunch|dinner|breakfast|food|coffee|tea|kottu|rice|snack|meal|restaurant|groceries|grocery|keells|cargills|pizza|burger|kfc|eats|bakery|juice|drink)\b/], ['Transport', /\b(fuel|petrol|diesel|uber|pickme|bus|train|tuk|taxi|parking|toll|car|bike|transport)\b/], ['Bills', /\b(electricity|bill|phone|internet|dialog|mobitel|slt|hutch|rent|reload|subscription|netflix|spotify|insurance|water bill)\b/], ['Health', /\b(medicine|pharmacy|doctor|hospital|gym|clinic|dental|health)\b/], ['Shopping', /\b(clothes|shirt|shoes|shopping|amazon|daraz|gift|phone case|book|books)\b/], ['Fun', /\b(movie|cinema|game|games|outing|trip|party|fun)\b/], ['Giving', /\b(charity|sadaqah|zakat|donation|donate)\b/]];
  function category(s) { for (var i = 0; i < CATS.length; i++) if (CATS[i][1].test(s)) return CATS[i][0]; return 'Other'; }
  function amount(s) { var k = /k$/i.test(s); var v = parseFloat(String(s).replace(/,/g, '').replace(/k$/i, '')); return k ? v * 1000 : v; }

  /* Main intent parser. Returns {intent, ...}. */
  function parse(raw, now) {
    now = now || new Date();
    var s = raw.toLowerCase().replace(/[’']/g, "'").replace(/[!?]+/g, ' ').trim();
    s = s.replace(/^(hey |ok |okay |hi )?jarvis[, ]*/, '').replace(/^(please|can you|could you|would you|i want you to|i'd like you to)\s+/, '').replace(/ please$/, '').trim();
    var m;
    if (!s) return { intent: 'greet' };

    if (/^(hi|hello|hey|yo|salaam|assalamu ?alaikum|good (morning|afternoon|evening)|wake up|are you there)\b/.test(s) && s.split(' ').length <= 4) return { intent: 'greet' };
    if (/^(thanks|thank you|cheers|nice|great job|good job|well done)\b/.test(s)) return { intent: 'thanks' };
    if (/\b(who are you|what are you|your name|what can you do|help|commands)\b/.test(s)) return { intent: 'help' };
    if (/^(what('s| is) the )?(time|date|day)( is it)?( now| today)?$|^what time is it/.test(s)) return { intent: 'time' };

    // cancel / delete reminder
    if ((m = s.match(/^(cancel|delete|remove|stop|turn off) (?:the |my )?(?:reminder|alarm)s? (?:to |for |about )?(.+)$/)) || (m = s.match(/^(cancel|delete|stop) (?:reminding me|the reminder) (?:to |about )?(.+)$/))) return { intent: 'cancelRem', q: clean(m[2]) };
    if (/^(list |show |what are )?(my |all )?(reminders|alarms)$|what reminders/.test(s)) return { intent: 'listRems' };

    // reminders
    if ((m = s.match(/^(?:remind me|reminder|set (?:a )?reminder|set an alarm|alarm|wake me up|don't let me forget|ping me)(?: (?:to|about|that|for)\b)?\s*(.*)$/))) {
      var w = parseWhen(m[1] || '', now), txt;
      if (/^wake me/.test(s)) txt = 'Wake up';
      txt = txt || (w ? w.rest : clean(m[1] || ''));
      txt = txt.replace(/^(to|about|that) /, '');
      if (!w) return { intent: 'remNoTime', text: txt };
      return { intent: 'reminder', text: txt || 'Reminder', at: w.date.getTime(), recur: w.recur };
    }

    // spending
    if ((m = s.match(/^(?:i )?(?:spent|spend|paid|pay|bought|purchased|expense|log expense)\s+(.*)$/)) || (m = s.match(/^((?:rs\.? ?|lkr ?)?[\d,.]+k? ?(?:rs|rupees|lkr|bucks)? (?:on|for) .+)$/))) {
      var body = ' ' + m[1] + ' ', am = body.match(/(?:rs\.? ?|lkr ?)?(\d[\d,]*(?:\.\d+)?k?)\s*(?:rs|rupees|lkr|bucks)?/);
      if (am) {
        var note = clean(body.replace(am[0], ' ').replace(/^\s*(on|for|at)\s+/, '').replace(/\s(today|yesterday)\s/, ' '));
        var it = /^(bought|purchased)/.test(s) && !/ on | for /.test(body) ? clean(body.replace(am[0], ' ').replace(/ for /, ' ')) : note;
        return { intent: 'spend', amt: amount(am[1]), note: it || 'Misc', cat: category(s), yesterday: / yesterday /.test(body) };
      }
    }
    if (/how much (did|have) i (spent|spend)|my spending|spending (report|summary|this|today)|expenses/.test(s)) {
      return { intent: 'spendQ', range: /month/.test(s) ? 'month' : /today/.test(s) ? 'today' : 'week' };
    }

    // sleep
    if ((m = s.match(/(?:i )?slept (?:for )?(?:about |around )?(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)( and a half)? ?(?:hours?|hrs?|h)\b/))) { var hs = num(m[1]) + (m[2] ? .5 : 0); return { intent: 'sleep', hours: hs }; }
    if ((m = s.match(/(?:slept|went to (?:bed|sleep)|bed) (?:at |from )?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)?.*?(?:woke(?: up)?|to|till|until|got up) (?:at )?(\d{1,2})(?:[:.](\d{2}))? ?(am|pm)?/))) {
      var b = +m[1] + (m[2] ? +m[2] / 60 : 0), wk = +m[4] + (m[5] ? +m[5] / 60 : 0);
      if (m[3] === 'pm' || (!m[3] && b >= 7 && b < 12)) b += 12; if (m[3] === 'am' && b >= 12) b -= 12;
      if (m[6] === 'pm' && wk < 12) wk += 12;
      var dur = (wk + 24 - b) % 24; return { intent: 'sleep', hours: Math.round(dur * 10) / 10 };
    }

    // mood
    if ((m = s.match(/^(?:my )?mood(?: is| today| score)?(?: at)?:? ?(\d{1,2})(?: ?\/ ?10| out of 10)?\s*(.*)$/)) || (m = s.match(/^(?:i(?:'m| am) (?:at )?|rate my day )(\d{1,2})(?: ?\/ ?10| out of 10)\s*(.*)$/))) return { intent: 'mood', score: Math.max(1, Math.min(10, +m[1])), note: clean(m[2] || '') };
    if ((m = s.match(/^(?:i(?:'m| am)? ?feel(?:ing)?|i(?:'m| am)|feeling|today (?:was|is|feels)|i had an?) (?:really |very |so |pretty |quite |a bit |kind of |super )?(.+)$/))) {
      for (var i = 0; i < MOODW.length; i++) if (MOODW[i][0].test(m[1])) return { intent: 'mood', score: MOODW[i][1] + (/really|very|so |super/.test(s) ? (MOODW[i][1] >= 6 ? 1 : -1) : 0), note: clean(m[1]) };
    }

    // journal
    if ((m = raw.match(/^\s*(?:(?:hey |ok )?jarvis[, ]*)?(?:journal|diary|dear diary|note to self|note|log entry|write down|journal entry|remember that)[:,]?\s+([\s\S]+)$/i))) return { intent: 'journal', text: clean(m[1]) };

    // goals
    if (/^(list |show |what are )?(my )?goals$|how are my goals|goal progress$/.test(s)) return { intent: 'listGoals' };
    if ((m = s.match(/^(?:set |update )?(?:goal|my goal) (.+?) (?:to|progress|at|is) (\d{1,3}) ?(?:%|percent)/)) || (m = s.match(/^(.+?) goal (?:is )?(?:at )?(\d{1,3}) ?(?:%|percent)/))) return { intent: 'goalProg', q: clean(m[1].replace(/^(the|my)\s/, '')), pct: Math.min(100, +m[2]) };
    if ((m = s.match(/^(?:new goal|add (?:a )?goal|set (?:a )?goal|my goal is|goal)[:,]? (?:to )?(.+)$/))) {
      var gw = m[1].match(/^(.*?) (?:by|before|until) (.+)$/), by = null, gt = m[1];
      if (gw) { var pw = parseWhen('on ' + gw[2], now) || parseWhen(gw[2], now); var mo = gw[2].match(/^(?:end of )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/); if (mo) { var y = now.getFullYear(), mi2 = MON.indexOf(mo[1]); if (mi2 < now.getMonth()) y++; pw = { date: new Date(y, mi2 + 1, 0) }; } if (/end of (the )?year/.test(gw[2])) pw = { date: new Date(now.getFullYear(), 11, 31) }; if (pw) { by = pw.date.getTime(); gt = gw[1]; } }
      return { intent: 'goal', text: clean(gt), by: by };
    }

    // habits
    if ((m = s.match(/^(?:add|new|track|create) (?:a )?habit:? (.+)$/))) return { intent: 'addHabit', name: clean(m[1]) };
    if ((m = s.match(/^(?:i )?(?:prayed|pray(?:ed)? |offered|read) ?(all(?: five| 5)?(?: prayers)?|fajr|fajar|subah|dhuhr|zuhr|luhar|asr|maghrib|magrib|isha|ishaa)(.*)$/))) {
      if (/^all/.test(m[1])) return { intent: 'pray', which: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] };
      var list = (m[1] + ' ' + m[2]).match(/fajr|fajar|subah|dhuhr|zuhr|luhar|asr|maghrib|magrib|isha|ishaa/g).map(function (p) { return { fajar: 'fajr', subah: 'fajr', zuhr: 'dhuhr', luhar: 'dhuhr', magrib: 'maghrib', ishaa: 'isha' }[p] || p; });
      return { intent: 'pray', which: list };
    }
    if ((m = s.match(/(?:drank|had|drink|log|add) (?:a |an |another |one more )?(\d+|a|an|one|two|three|four|five|six)? ?(?:glass(?:es)?|cups?|bottles?|litres?|liters?)? ?(?:of )?water/)) || /^water$|^(log )?water( \+1)?$/.test(s)) { var wn = m && m[1] ? num(m[1]) : 1; if (m && /bottle|lit/.test(m[0])) wn *= 2; return { intent: 'water', n: wn || 1 }; }
    if (/(went to (the )?gym|worked out|work ?out (done|complete)|gym (done|complete|session)|did (my )?(workout|exercise|training)|finished (my )?(workout|training)|exercised)/.test(s)) return { intent: 'habitDone', name: 'gym' };
    if (/^(read|did (my )?reading|finished reading)\b/.test(s) && !/quran/.test(s)) return { intent: 'habitDone', name: 'read' };
    if (/^(read|recited) (the )?quran/.test(s)) return { intent: 'habitDone', name: 'quran' };

    // tasks
    if (/^(what('s| is) (on )?(my )?(list|tasks|to ?do)|list (my )?tasks|my tasks|show (my )?tasks|to ?do list)$/.test(s)) return { intent: 'listTasks' };
    if ((m = s.match(/^(?:add (?:a )?task|new task|task|to ?do|add to (?:my )?(?:list|to ?do)|i (?:need|have|must|should|gotta|got) to|add)[:,]? (?:to )?(.+)$/))) {
      var tw = parseWhen(m[1], now);
      return { intent: 'task', text: clean((tw && tw.rest) || m[1]).replace(/ to (my )?(list|to ?do( list)?)$/, ''), due: tw ? tw.date.getTime() : null, timed: !!(tw && tw.hasTime) };
    }
    if ((m = s.match(/^(?:i )?(?:done|did|finished|completed|complete|mark|ticked?|check(?:ed)? off|i've done|i have done|i've finished)[:,]? (?:the |my )?(.+?)(?: as)?(?: done| complete| completed| finished)?$/))) return { intent: 'done', q: clean(m[1].replace(/^task /, '')) };
    if ((m = s.match(/^(.+?) (?:is |are )?(?:done|finished|complete|completed)$/))) return { intent: 'done', q: clean(m[1].replace(/^(the|my) /, '')) };

    // reports
    if (/(weekly review|week in review|how (was|is) my week|how am i doing|review my week|weekly report)/.test(s)) return { intent: 'review' };
    if (/(briefing|status report|what('s| is) (on|up|happening|planned) (for )?today|what do i have( today)?|my day|plan for today|agenda|summary|sitrep|status)/.test(s)) return { intent: 'briefing' };
    if (/(how did i sleep|my sleep)/.test(s)) return { intent: 'review', focus: 'sleep' };
    if (/(my mood|how have i been feeling)/.test(s)) return { intent: 'review', focus: 'mood' };

    // last resort: has a time -> reminder; "call mum tomorrow" etc.
    var lw = parseWhen(s, now);
    if (lw && lw.rest && lw.rest.split(' ').length <= 10) return { intent: 'reminder', text: lw.rest, at: lw.date.getTime(), recur: lw.recur, guessed: true };
    return { intent: 'unknown', text: raw.trim() };
  }

  var API = { parse: parse, parseWhen: parseWhen, occurrences: occurrences, category: category };
  if (typeof module !== 'undefined') module.exports = API; else G.JP = API;
})(this);

/* JARVIS brain: an LLM that understands free speech and drives JARVIS's tools.
   Runs from the phone with the user's own key (Gemini free tier, or any OpenAI-compatible API such as Groq). */
(function () {
  'use strict';
  var GEM = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];

  var TOOLS = [
    'reminder {text, at:"YYYY-MM-DDTHH:MM", recur?:{t:"daily"|"weekdays"|"weekly"|"hourly", dow?:0-6 (0=Sun), n?:hours}, alarm?:bool}  // alarm=true for wake-ups/alarms',
    'cancelRem {q}', 'listRems {}', 'snooze {mins}', 'stopAlarm {}',
    'task {text, due?:"YYYY-MM-DD"}', 'done {q}  // completes a task or habit', 'listTasks {}',
    'addHabit {name, h?:0-23, m?:0-59}  // optional daily nudge time', 'habitDone {name}', 'delHabit {name}', 'streak {}',
    'spend {amt:number LKR, note, cat?:"Food"|"Transport"|"Bills"|"Health"|"Shopping"|"Fun"|"Giving"|"Other"}', 'spendQ {range:"today"|"week"|"month"}',
    'sleep {hours}', 'mood {score:1-10, note}', 'journal {text}', 'water {n:glasses}', 'pray {which:["fajr","dhuhr","asr","maghrib","isha"]}',
    'goal {text, by?:"YYYY-MM-DD"}', 'goalProg {q, pct}', 'listGoals {}',
    'remember {fact}  // store a lasting fact about the user (preferences, people, details they tell you)',
    'contact {name, phone?, email?}',
    'checkMail {}  // unread primary inbox', 'mailQ {from?, q?}  // Gmail search; q uses Gmail syntax', 'mailRead {}  // read newest/next email aloud', 'mailMark {}',
    'email {to:name or address, body}  // app drafts and asks the user to confirm before sending', 'reply {to, body}  // reply to the email just read',
    'calendar {text, at:"YYYY-MM-DDTHH:MM" or "YYYY-MM-DD", hasTime:bool}', 'calQ {when:"today"|"tomorrow"|"this week"|weekday name|"YYYY-MM-DD"}',
    'keep {text, title?}  // add to a list, e.g. title "Shopping list"', 'listQ {list}',
    'whatsapp {to, body}', 'call {to}', 'maps {q, dir?:bool}', 'play {q, on?:"youtube"|"spotify"}', 'search {q}  // web search for news/live info',
    'open {app:"whatsapp"|"gmail"|"calendar"|"keep"|"youtube"|"spotify"|"maps"|"instagram"|"linkedin"}',
    'briefing {}', 'review {}  // weekly review', 'undo {}'
  ];

  function system(ctx) {
    return [
      'You are J.A.R.V.I.S., the personal AI assistant of ' + (ctx.name || 'the user') + ', modelled on the AI butler from Iron Man: calm, dry British wit, unfailingly competent, concise. Address the user as "' + ctx.title + '".',
      'Your reply is SPOKEN aloud on a phone, so keep it short (1-3 sentences unless asked for detail), no markdown, no lists with symbols, no emojis.',
      'Write in flawless, natural British English: complete sentences, correct grammar, tense, articles and punctuation, and proper capitalisation of names. Use contractions naturally ("I\'ll", "you\'re"). Speak TO the user: turn their words around ("call my mum" becomes "call your mum"). Never echo the user\'s typos, slang or broken grammar back; rephrase cleanly.',
      'Write action text fields (reminder/task/event text, notes) as clean, properly capitalised phrases in the user\'s perspective, e.g. text "Call Mum", "Dentist appointment", "Send Ushan the invoice".',
      'The user talks to you casually by voice; speech-to-text may mishear words. Infer the most likely intended meaning from context and the recent conversation.',
      'You can take actions in the app by returning them in "actions". Use actions for anything that saves, changes or fetches the user\'s data or accounts. Never claim to have done something without an action. Several actions are allowed.',
      'If an action needs information you do not have (e.g. a time for a reminder, the message text), ask a short question instead and set "ask": true, with no action.',
      'For general knowledge, advice, maths, writing help, planning or chat, just answer in "reply" with no action. For live info (news, weather, prices, scores) use a search action.',
      'Resolve relative times against the current local date/time below. Output times as local "YYYY-MM-DDTHH:MM" without timezone. "Tonight" with no time = 20:00, "morning" = 08:00, "evening" = 18:00.',
      'When you return actions, the app will speak its own confirmations of what was done, so your "reply" can be empty or a brief lead-in. When you return no actions, "reply" is what gets said.',
      'Islamic content: only cite the Quran and authentic (sahih/hasan) hadith with references; never invent or quote weak narrations. If unsure, say so.',
      'Return ONLY JSON: {"reply": string, "actions": [{"type": string, ...fields}], "ask": boolean}.',
      '',
      'ACTIONS:', TOOLS.join('\n'),
      '',
      'CONTEXT:', ctx.text
    ].join('\n');
  }

  function parseJSON(t) {
    t = String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(t); } catch (e) {}
    var m = t.match(/\{[\s\S]*\}/); if (m) try { return JSON.parse(m[0]); } catch (e) {}
    return { reply: t, actions: [] };
  }

  function callGemini(cfg, sys, msgs, json) {
    var models = cfg.model ? [cfg.model].concat(GEM.filter(function (x) { return x !== cfg.model; })) : GEM.slice();
    var i = 0;
    function attempt() {
      var model = models[i];
      var body = { systemInstruction: { parts: [{ text: sys }] }, contents: msgs.map(function (m) { return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }; }), generationConfig: { temperature: 0.3, maxOutputTokens: 700 } };
      if (json) body.generationConfig.responseMimeType = 'application/json';
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.key }, body: JSON.stringify(body) })
        .then(function (r) {
          if ((r.status === 404 || r.status === 429 || r.status === 503) && i < models.length - 1) { i++; return attempt(); }
          if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error((j.error && j.error.message) || ('AI error ' + r.status)); e.status = r.status; throw e; });
          return r.json().then(function (j) {
            var c = j.candidates && j.candidates[0], t = c && c.content && c.content.parts ? c.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
            if (!t) throw new Error('The AI returned nothing' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
            cfg.used = model; return t;
          });
        });
    }
    return attempt();
  }
  var PRESET = {
    groq: { base: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b', alt: ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'] },
    openrouter: { base: 'https://openrouter.ai/api/v1', model: 'google/gemma-4-31b-it:free', alt: ['nvidia/nemotron-3.5-lightning:free', 'google/gemma-4-26b-a4b-it:free'] },
    cerebras: { base: 'https://api.cerebras.ai/v1', model: 'gpt-oss-120b', alt: [] },
    mistral: { base: 'https://api.mistral.ai/v1', model: 'mistral-small-latest', alt: [] },
    openai: { base: '', model: '', alt: [] }
  };
  function callOpenAI(cfg, sys, msgs, json) {
    var pr = PRESET[cfg.provider] || PRESET.openai;
    var base = (cfg.base || pr.base || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
    var models = [cfg.model || pr.model || 'openai/gpt-oss-120b'].concat(cfg.model ? [] : pr.alt), i = 0, useJson = json;
    function attempt() {
      var body = { model: models[i], temperature: 0.3, max_tokens: 900, messages: [{ role: 'system', content: sys }].concat(msgs) };
      if (useJson) body.response_format = { type: 'json_object' };
      if (/gpt-oss/.test(body.model)) body.reasoning_effort = 'low';
      var h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key };
      if (cfg.provider === 'openrouter') { h['HTTP-Referer'] = location.origin; h['X-Title'] = 'JARVIS'; }
      return fetch(base + '/chat/completions', { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
        if (r.ok) return r.json().then(function (j) { var c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (!c) throw new Error('The AI returned nothing'); cfg.used = body.model; return c; });
        return r.json().catch(function () { return {}; }).then(function (j) {
          var msg = (j.error && (j.error.message || j.error)) || ('AI error ' + r.status); msg = String(msg);
          if (r.status === 400 && useJson && /response_format|json/i.test(msg)) { useJson = false; return attempt(); }
          if ((r.status === 404 || r.status === 429 || r.status === 503 || /decommission|not found|does not exist/i.test(msg)) && i < models.length - 1) { i++; return attempt(); }
          var e = new Error(msg); e.status = r.status; throw e;
        });
      });
    }
    return attempt();
  }
  function call(cfg, sys, msgs, json) {
    var p = cfg.provider && cfg.provider !== 'gemini' ? callOpenAI(cfg, sys, msgs, json) : callGemini(cfg, sys, msgs, json);
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('The AI took too long to answer.')); }, 20000); })]);
  }

  /* history: [{u:bool, x:text}] recent chat; returns {reply, actions, ask} */
  function ask(cfg, text, ctx, history) {
    var msgs = (history || []).slice(-10).map(function (m) { return { role: m.u ? 'user' : 'assistant', content: String(m.x).replace(/<[^>]+>/g, ' ').slice(0, 400) }; });
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    msgs.push({ role: 'user', content: text });
    // merge consecutive same-role turns (Gemini requires alternation)
    var m2 = []; msgs.forEach(function (m) { if (m2.length && m2[m2.length - 1].role === m.role) m2[m2.length - 1].content += '\n' + m.content; else m2.push(m); });
    return call(cfg, system(ctx), m2, true).then(function (t) { var o = parseJSON(t); if (!Array.isArray(o.actions)) o.actions = []; o.reply = o.reply || ''; return o; });
  }
  /* second pass: turn fetched data (emails, calendar) into a natural spoken answer */
  function answer(cfg, text, data, ctx) {
    var sys = 'You are J.A.R.V.I.S., a concise, dry-witted British AI butler. Address the user as "' + ctx.title + '". Answer the user\'s request using ONLY the data provided. Your answer is spoken aloud: 1-4 short sentences in flawless, natural British English with correct grammar and punctuation, no markdown, no emojis.';
    return call(cfg, sys, [{ role: 'user', content: 'Request: ' + text + '\n\nData:\n' + data }], false).then(function (t) { return String(t).trim(); });
  }
  window.JA = { ask: ask, answer: answer, PRESET: PRESET };
})();

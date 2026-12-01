/* JARVIS Google connector: Gmail, Calendar, Tasks. Runs entirely on the phone with Google's own sign-in.
   Tokens never leave the device; no server. */
(function () {
  'use strict';
  var SCOPES = 'https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/tasks openid email';
  var TK = 'jarvis.gtok', tok = null, exp = 0, client = null, cid = null, pending = null;
  try { var t0 = JSON.parse(localStorage.getItem(TK)); if (t0 && t0.exp > Date.now()) { tok = t0.t; exp = t0.exp; } } catch (e) {}

  function loadGIS() {
    if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { rej(new Error('Could not load Google sign-in. Are you online?')); };
      document.head.appendChild(s);
    });
  }
  function ready() { return !!tok && Date.now() < exp - 90e3; }
  /* must be called from a tap (Google opens a sign-in window) */
  function connect(clientId, hint, fresh) {
    if (!clientId) return Promise.reject(new Error('Add your Google client ID in Settings first.'));
    return loadGIS().then(function () {
      if (!client || cid !== clientId) {
        cid = clientId;
        client = google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPES, callback: function (r) {
          var p = pending; pending = null; if (!p) return;
          if (r.error) return p.rej(new Error(r.error_description || r.error));
          tok = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000;
          try { localStorage.setItem(TK, JSON.stringify({ t: tok, exp: exp })); } catch (e) {}
          p.res(tok);
        }, error_callback: function (err) { var p = pending; pending = null; if (p) p.rej(new Error(err && err.type === 'popup_closed' ? 'Sign-in window was closed.' : 'Google sign-in failed: ' + (err && err.type || 'unknown'))); } });
      }
      return new Promise(function (res, rej) { pending = { res: res, rej: rej }; client.requestAccessToken({ prompt: fresh ? 'consent' : '', login_hint: hint || undefined }); });
    });
  }
  function disconnect() { if (tok && window.google && google.accounts) try { google.accounts.oauth2.revoke(tok, function () {}); } catch (e) {} tok = null; exp = 0; localStorage.removeItem(TK); }

  function api(url, opts) {
    if (!ready()) { var e = new Error('auth'); e.auth = true; return Promise.reject(e); }
    opts = opts || {}; opts.headers = Object.assign({ Authorization: 'Bearer ' + tok }, opts.headers || {});
    if (opts.json) { opts.body = JSON.stringify(opts.json); opts.headers['Content-Type'] = 'application/json'; delete opts.json; }
    return fetch(url, opts).then(function (r) {
      if (r.status === 401) { tok = null; exp = 0; localStorage.removeItem(TK); var e = new Error('auth'); e.auth = true; throw e; }
      if (r.status === 403) return r.json().catch(function () { return {}; }).then(function (j) { var m = (j.error && j.error.message) || 'Permission denied'; if (/has not been used|is disabled/i.test(m)) m = 'That Google API is not enabled in your Cloud project yet. ' + m.split('.')[0] + '.'; throw new Error(m); });
      if (!r.ok) return r.text().then(function (t) { throw new Error('Google error ' + r.status + ': ' + t.slice(0, 120)); });
      return r.status === 204 ? {} : r.json();
    });
  }
  var GM = 'https://gmail.googleapis.com/gmail/v1/users/me/';
  function hdr(m, n) { var h = (m.payload && m.payload.headers || []).find(function (x) { return x.name.toLowerCase() === n.toLowerCase(); }); return h ? h.value : ''; }
  function nameOf(from) { var m = from.match(/^\s*"?([^"<]+?)"?\s*</); return m ? m[1].trim() : from.replace(/<.*>/, '').trim() || from; }
  function decodeHtml(s) { var d = document.createElement('textarea'); d.innerHTML = s; return d.value; }

  function mail(q, n) {
    return api(GM + 'messages?maxResults=' + (n || 5) + '&q=' + encodeURIComponent(q)).then(function (r) {
      var ids = (r.messages || []).map(function (m) { return m.id; });
      return Promise.all(ids.map(function (id) { return api(GM + 'messages/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date'); }))
        .then(function (ms) { return { total: r.resultSizeEstimate || ms.length, list: ms.map(function (m) { return { id: m.id, thread: m.threadId, from: nameOf(hdr(m, 'From')), fromRaw: hdr(m, 'From'), subject: hdr(m, 'Subject') || '(no subject)', snippet: decodeHtml(m.snippet || ''), t: +m.internalDate, unread: (m.labelIds || []).indexOf('UNREAD') >= 0 }; }) }; });
    });
  }
  function markRead(ids) { return Promise.all(ids.map(function (id) { return api(GM + 'messages/' + id + '/modify', { method: 'POST', json: { removeLabelIds: ['UNREAD'] } }); })); }
  function b64url(str) { var b = new TextEncoder().encode(str), s = ''; for (var i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function hdrEnc(s) { return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(s))) + '?='; }
  function send(to, subject, body, threadId, inReplyTo) {
    var raw = 'To: ' + to + '\r\nSubject: ' + hdrEnc(subject) + '\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n' + (inReplyTo ? 'In-Reply-To: ' + inReplyTo + '\r\nReferences: ' + inReplyTo + '\r\n' : '') + '\r\n' + body;
    return api(GM + 'messages/send', { method: 'POST', json: threadId ? { raw: b64url(raw), threadId: threadId } : { raw: b64url(raw) } });
  }
  /* find someone's address from mail history: "ushan" -> ushan@… */
  function findEmail(name) {
    name = name.toLowerCase();
    return api(GM + 'messages?maxResults=10&q=' + encodeURIComponent('from:' + name + ' OR to:' + name)).then(function (r) {
      var ids = (r.messages || []).slice(0, 6).map(function (m) { return m.id; });
      return Promise.all(ids.map(function (id) { return api(GM + 'messages/' + id + '?format=metadata&metadataHeaders=From&metadataHeaders=To'); })).then(function (ms) {
        var cands = {};
        ms.forEach(function (m) { (hdr(m, 'From') + ',' + hdr(m, 'To')).split(',').forEach(function (a) { var em = (a.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0]; if (em && (a.toLowerCase().indexOf(name) >= 0)) cands[em.toLowerCase()] = (cands[em.toLowerCase()] || 0) + 1; }); });
        var best = Object.keys(cands).sort(function (a, b) { return cands[b] - cands[a]; })[0];
        return best || null;
      });
    });
  }
  function me() { return api(GM + 'profile').then(function (p) { return p.emailAddress; }); }

  var CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  function events(from, to) {
    return api(CAL + '?singleEvents=true&orderBy=startTime&maxResults=15&timeMin=' + new Date(from).toISOString() + '&timeMax=' + new Date(to).toISOString())
      .then(function (r) { return (r.items || []).map(function (e) { return { id: e.id, title: e.summary || '(busy)', allDay: !!(e.start && e.start.date), t: e.start ? Date.parse(e.start.dateTime || e.start.date + 'T00:00:00') : 0, where: e.location || '', link: e.htmlLink }; }); });
  }
  function addEvent(title, t, allDay, mins, recur) {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Colombo';
    function d(x) { var y = new Date(x); return y.getFullYear() + '-' + ('0' + (y.getMonth() + 1)).slice(-2) + '-' + ('0' + y.getDate()).slice(-2); }
    var ev = { summary: title, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] } };
    if (allDay) { ev.start = { date: d(t) }; ev.end = { date: d(t + 864e5) }; }
    else { ev.start = { dateTime: new Date(t).toISOString(), timeZone: tz }; ev.end = { dateTime: new Date(t + (mins || 60) * 60e3).toISOString(), timeZone: tz }; }
    if (recur) ev.recurrence = ['RRULE:FREQ=' + (recur.t === 'weekly' ? 'WEEKLY' : 'DAILY') + (recur.t === 'weekdays' ? ';BYDAY=MO,TU,WE,TH,FR' : '')];
    return api(CAL, { method: 'POST', json: ev });
  }
  function delEvent(id) { return api(CAL + '/' + id, { method: 'DELETE' }); }

  var TS = 'https://tasks.googleapis.com/tasks/v1/';
  var listCache = {};
  function listId(title) {
    if (!title) return Promise.resolve('@default');
    if (listCache[title]) return Promise.resolve(listCache[title]);
    return api(TS + 'users/@me/lists?maxResults=100').then(function (r) {
      var l = (r.items || []).find(function (x) { return x.title.toLowerCase() === title.toLowerCase(); });
      return l ? l : api(TS + 'users/@me/lists', { method: 'POST', json: { title: title } });
    }).then(function (l) { listCache[title] = l.id; return l.id; });
  }
  function addTask(title, due, list) {
    return listId(list).then(function (id) { var b = { title: title }; if (due) { var d = new Date(due); d.setHours(0, 0, 0, 0); b.due = new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString(); } return api(TS + 'lists/' + id + '/tasks', { method: 'POST', json: b }); });
  }
  function tasks(list) { return listId(list).then(function (id) { return api(TS + 'lists/' + id + '/tasks?showCompleted=false&maxResults=50'); }).then(function (r) { return (r.items || []).filter(function (t) { return t.title; }); }); }
  function completeTask(list, q) {
    return listId(list).then(function (id) { return tasks(list).then(function (ts) { q = q.toLowerCase(); var t = ts.find(function (x) { return x.title.toLowerCase().indexOf(q) >= 0; }); if (!t) return null; return api(TS + 'lists/' + id + '/tasks/' + t.id, { method: 'PATCH', json: { status: 'completed' } }).then(function () { return t.title; }); }); });
  }

  window.JG = { ready: ready, connect: connect, disconnect: disconnect, mail: mail, markRead: markRead, send: send, findEmail: findEmail, me: me, events: events, addEvent: addEvent, delEvent: delEvent, addTask: addTask, tasks: tasks, completeTask: completeTask };
})();

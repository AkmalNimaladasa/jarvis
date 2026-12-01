const P = require('../js/parse.js');
const now = new Date(2026, 11, 1, 10, 0); // Tue 1 Dec 2026 10:00
const cases = [
  ['remind me to call mum at 6pm', 'reminder'], ['remind me in 20 minutes to check the oven', 'reminder'],
  ['Jarvis, remind me tomorrow at 7:30 to go to the gym', 'reminder'], ['remind me every day at 9pm to journal', 'reminder'],
  ['remind me every monday at 9 to send the report', 'reminder'], ['wake me up at 5am tomorrow', 'reminder'],
  ['remind me to drink water every 2 hours', 'reminder'], ['remind me to pay rent on 5th dec', 'reminder'],
  ['remind me to buy milk', 'remNoTime'], ['spent 1500 on lunch', 'spend'], ['I spent rs 2,500 on fuel', 'spend'],
  ['paid 3.5k for electricity bill', 'spend'], ['how much did I spend this week', 'spendQ'],
  ['I slept 7 hours', 'sleep'], ['slept at 11pm and woke up at 6', 'sleep'], ['feeling great today', 'mood'],
  ['mood 7 tired but okay', 'mood'], ['I am really stressed', 'mood'], ['journal: had a long meeting with the client, went well', 'journal'],
  ['new goal: run a 10k by march', 'goal'], ['goal 10k to 40%', 'goalProg'], ['prayed fajr and dhuhr', 'pray'],
  ['drank 2 glasses of water', 'water'], ['went to the gym', 'habitDone'], ['add task finish the proposal by friday', 'task'],
  ['I need to email Ushan tomorrow', 'task'], ['done proposal', 'done'], ['proposal is done', 'done'],
  ['weekly review', 'review'], ['what is on today', 'briefing'], ['good morning jarvis', 'greet'], ['jarvis', 'greet'],
  ['cancel reminder call mum', 'cancelRem'], ['call the bank tomorrow at 10', 'reminder'], ['blah blah', 'unknown'], ['what can you do', 'help'],
];
let fail = 0;
for (const [s, want] of cases) {
  const r = P.parse(s, now);
  const ok = r.intent === want; if (!ok) fail++;
  const extra = r.at ? ' @' + new Date(r.at).toString().slice(0, 21) + (r.recur ? ' R=' + JSON.stringify(r.recur) : '') : '';
  console.log((ok ? 'ok  ' : 'FAIL') + ' | ' + s + ' -> ' + JSON.stringify(Object.assign({}, r, { at: undefined })) + extra);
}
const occ = P.occurrences({ at: P.parse('remind me every day at 9pm to journal', now).at, recur: { t: 'daily', h: 21, m: 0 } }, now.getTime(), now.getTime() + 3 * 864e5);
console.log('daily occ', occ.map(x => new Date(x).toString().slice(0, 21)));
console.log(fail ? fail + ' FAILED' : 'ALL PASS');

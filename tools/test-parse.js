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
  ['cancel reminder call mum', 'cancelRem'],
  ['Jarvis set an alarm for 6:30am', 'reminder'], ['wake me up at half past five', 'reminder'], ['alarm at six thirty am tomorrow', 'reminder'],
  ['remained me to call ushan at three pm', 'reminder'], ["don't forget to pay the bill tomorrow", 'reminder'], ['remind me at 7 p.m. to pray', 'reminder'],
  ['snooze', 'snooze'], ['snooze for 5 minutes', 'snooze'], ['stop', 'stopAlarm'], ['undo', 'undo'], ['scratch that', 'undo'],
  ['send an email to ushan saying the deck is ready', 'email'], ['email ushan at gmail dot com about the meeting', 'email'], ['check my email', 'checkMail'], ['any new emails', 'checkMail'],
  ['whatsapp mum saying I will be late', 'whatsapp'], ['send a message to Ushan that I am on my way', 'whatsapp'], ['tell sahan the files are uploaded', 'whatsapp'], ['open whatsapp', 'open'],
  ['add milk and eggs to keep', 'keep'], ['keep note: wifi password is on the router', 'keep'], ['add bread to my shopping list', 'keep'],
  ['add meeting with client tomorrow at 3pm to calendar', 'calendar'], ['schedule dentist on friday at 4', 'calendar'], ['meeting with ushan tomorrow at 11', 'calendar'],
  ['call mum', 'call'], ['save mum number 0771234567', 'contact'], ["ushan's number is +94 77 123 4567", 'contact'],
  ['navigate to galle face', 'maps'], ['nearest mosque', 'maps'], ['play surah rahman', 'play'], ['what is the capital of japan', 'search'],
  ['new habit meditate every day at 7am', 'addHabit'], ['track reading', 'addHabit'], ['my streaks', 'streak'], ['delete habit gym', 'delHabit'],
  ['hello can you hear me', 'hear'], ['can you send messages for me', 'can'], ['are you there', 'hear'], ['how are you jarvis', 'small'],
  ['hello jarvis remind me to drink water at 3pm', 'reminder'], ['can you remind me to call mum at 6pm', 'reminder'], ['can you set alarms', 'can'],
  ['could you whatsapp mum saying I am home', 'whatsapp'], ['do you track habits', 'can'], ['hey there', 'greet'], ['hello', 'greet'], ['good night', 'small'],
  ['reply to ushan saying sounds good', 'reply'], ['any emails from sahan', 'mailQ'], ['search my email for invoice', 'mailQ'], ['read the latest email', 'mailRead'],
  ["what's on my calendar tomorrow", 'calQ'], ['what do i have today', 'calQ'], ['am i free on friday', 'calQ'], ["what's on my shopping list", 'listQ'], ['mark all as read', 'mailMark'],
  ['remnid me to stretch in 10 minutes', 'reminder'], ['prayed fudger and asar', 'pray'], ['what time is it', 'time'], ["what's on my list", 'listTasks'], ['call the bank tomorrow at 10', 'reminder'], ['blah blah', 'unknown'], ['what can you do', 'help'],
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

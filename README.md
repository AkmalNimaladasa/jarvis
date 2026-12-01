# JARVIS

A free personal assistant PWA in the style of Iron Man's JARVIS. Talk to it (Chrome on Android) or type; it replies in a British voice.

- **Commands:** forgiving voice parser, which handles mishearings ("remained me", "fudger"), spoken times ("half past five"), and follow-ups ("remind me to call Ushan" → "when?" → "at 5"). Say "undo" to reverse the last change.
- **Reminders and alarms** go to your phone through the free [ntfy](https://ntfy.sh) app, even when JARVIS is closed. Alarms are sent at max priority. When the app is open you get a full-screen ringer with snooze and stop.
- **Habits, Duolingo style:** streaks, XP, levels and leagues, streak freezes, a perfect-day bonus, celebrations, a heatmap, and a nudge when your streak is at risk.
- **AI brain (optional, free key from Groq, Gemini, OpenRouter, Cerebras or Mistral):** understands free speech and chats like a chatbot. It runs several actions from one sentence and remembers facts about you. If the AI is unreachable, it falls back to the offline parser.
- **Google connector (real API, on-device sign-in):** read, search and reply to Gmail (sending always asks you to confirm first), read and add Google Calendar events, and Google Tasks lists. To set it up, go to Settings → Google.
- **Neural JARVIS voice:** Kokoro-82M (British male) runs on your phone, with an AI comms filter. Free, and it works offline after a 90 MB download.
- **Other app links (no logins):** Gmail compose and inbox, WhatsApp/SMS, Google Keep (share sheet), Google Calendar events, phone calls, Maps, YouTube/Spotify, and Google search. Contacts come from the Android contact picker.
- Tasks, prayers, water, sleep, mood, journal, spending (LKR), goals, briefings and a weekly review.
- All data stays in your phone's localStorage. Export a backup from Settings.

Costs: $0. No server, no AI API.

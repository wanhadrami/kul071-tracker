KUL071 Site Tracker - standalone (Netlify)
1. Netlify > Project configuration > Environment variables:
   ADMIN_PIN = planner PIN (always works)
   TEAM_PIN  = shared site PIN (stops working once a personal PIN is added in Sync > Admin > Team PINs)
   TG_TOKEN, TG_SECRET, TG_CHAT = Telegram approval (steps in Sync > Admin > Telegram)
   Then Deploys > Trigger deploy.
2. Offline: the app opens without signal (sw.js). Updates wait on the phone and send when signal is back.
3. Backup: every Sunday 23:00 MYT (backup-weekly). Last 12 kept. Restore in Sync > Admin > Backup (password).
4. P6 weeks (Sync > P6 weeks): every confirmed XER is kept per data date (blob xerw/<date>, not in the main sync). Older XER replaces only its week. Use = put a saved week on the dashboard.
5. Tests: python3 -I tests/qa.py (uses tests/fixture_25nov.xer; rebuild with tests/make_xer.py, or set QA_XER to a real XER).

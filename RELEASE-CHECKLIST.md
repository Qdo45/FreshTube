# FreshTube 4.3.1 stable
- Original regression logic and 128 offline Chromium feed assertions.
- Popup regression tests (new resource and filter action modes, combined channel rules, explanation toggle).
- Worker message tests: schedule boundaries and restoring settings, batched progress, monotonic history and resume, concurrent impression counts and dictionaries.
- Syntax and packaging validation.
- User reported 4.3.0 working in Opera; 4.3.1 needs real Opera verification of event ordering. Extended verification still pending: multi-hour real Opera/YouTube sessions, real account sync, migration in a live existing installation, native review of new locale strings, store review/submission.
- Existing 4.1.0 retained. Test unpacked candidate before replacing existing extension; export a private backup first.

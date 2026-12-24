# 1580: the Claude key in Settings > Advanced

Owner, 24 December 2026: "Add the ai key field settings > advanced and only visible to the admin user".

## What it does

- Settings > Advanced has an AI Commentary section: whether a key is saved, a field to save or replace it, and Remove key (two clicks).
- Only the hosted admin sees Advanced, and the gateway refuses anyone else (full admin session and CSRF token). From outside the home
  network the public edge refuses all of `/_admin`, so the section shows an error there, like the rest of Advanced.
- The gateway writes the key into `secrets/anthropic_api_key`, the file the commentary service already reads. The key is never sent
  back, logged or audited; the audit log records that it was saved or removed.
- Refused with a reason: anything not shaped like a Claude key, and Admin API keys, which cannot write commentaries.
- Left out where the gateway has no route or no file for it.

## Not covered

- Saving does not ask Claude whether the key works: the gateway has no way out to it. A wrong key shows on the first commentary.
- The 8765 app has no admin sign-in, so no Advanced tab. It still reads `data/secrets/anthropic_api_key`.

## Done when

Tests in `CommentaryKeySettings.test.tsx` and the gateway's `tests/admin/test_commentary_key.py` pass; live, the gateway can write the
file in place and the commentary service sees it without a restart.

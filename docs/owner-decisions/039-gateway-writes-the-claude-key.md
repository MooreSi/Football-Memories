# 039: May the gateway write the Claude key file?

**Status:** answered 2026-12-24
**Raised by:** spec 1580, 2026-12-24

## The question
Saving the Claude key in the app needs the gateway, which families reach from the internet, to open the key file on the Mac. Only the
commentary service could until now, and a security test forbids the gateway any host files.

## Answer (owner, 24 Dec 2026)
"Yes, allow this one file."

## Bounds in use
- That one file, mounted at `/keys/anthropic_api_key`; every other host file stays refused by the gateway's test.
- Full admin session only. The key is never sent back, logged or audited.
- Accepted: someone who broke into the gateway could read it, as they could its other secrets.

## What changes if the answer differs
Remove the mount and `FM_GW_ANTHROPIC_KEY_FILE` from the gateway's `compose.yaml`; the field then disappears from the app.

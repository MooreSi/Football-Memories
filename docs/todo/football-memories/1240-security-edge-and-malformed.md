# Spec 1240: the edge's own refusals and malformed sign-ins in the Security list

Owner, 12 December 2026, after reading spec 1210's "Not covered" list: "include the not covered".

Code: gateway repo (`MooreSi/football-memories-frontend`) main 1b12f59: `gateway/app/edge_log.py`,
`gateway/app/security_log.py`, `edge/Caddyfile.public`, `compose.public.yaml`.

## What it adds

- **Edge refusals.** The public edge writes only what it answers itself to one JSON file
  (`/logs/edge.log`, 10 MiB, two old files kept): the admin console asked for away from home
  (403), every plain-HTTP request (only ever redirected), and refused TLS handshakes (Go's
  "TLS handshake error", at debug level). Requests passed to the gateway are not logged there;
  the gateway already judges them. Caddy writes cookie and authorization values as REDACTED.
- The gateway follows the file every 15 s and records probes: `admin_away`, `tls` (reason in the
  path column), and plain-HTTP requests judged by the same rules as its own (`.env`, WordPress
  and so on; ordinary visits and certificate checks are not listed). Connections that only open
  and close (port checks: EOF, reset, timeout) are not listed: they would bury everything else.
- **Malformed sign-ins.** A sign-in the form refuses (not an email, too long, not a form at all)
  is listed as "Sign-in form refused it", with what was typed in the email field (never the
  password), flood-bounded like probes. Only the sign-in route; other forms are not sign-ins.
- Admin page: labels for the three new kinds and one line in the Security intro.

## Choices made without the owner (provisional)

- The log folder is a host folder (`~/Football Memories Gateway/edge-logs`), not a Docker volume:
  a new volume is root-owned and the edge runs unprivileged; a tmpfs volume is not shared between
  containers (both measured). It holds visitor addresses and paths only.
- Port checks (open and close) are not listed.

## Still not covered

- A PROXY header the edge refuses: only HAProxy on this Mac can reach the edge's ports, and it
  always sends one, so nothing from the internet can cause it.
- Lines written in the seconds between the last read and a gateway restart, or a file roll.

## Live (12 December 2026, ~16:40 UTC)

`fm-gateway-gateway:edge-log-1b12f59`, override `~/fm-archive-gateway/images-edge-log.yaml`
(= images-whole-match.yaml with the new gateway image, the gateway's read-only edge-logs mount
and `FM_GW_EDGE_LOG`, and the edge's volumes with the pinned
`~/fm-archive-gateway/Caddyfile.public-1b12f59` and the edge-logs folder). Gateway and edge
recreated; env differs only by `FM_GW_EDGE_LOG`; all 9 family networks rejoined; health 200.
Live checks through the router: plain-HTTP `/.env`, HTTP sent to 443 and a malformed sign-in were
each recorded, then deleted. A real refused handshake (78.128.112.74) was recorded within a minute.

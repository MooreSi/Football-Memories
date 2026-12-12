# Spec 1210: admin Security card, failed sign-ins and probes

Owner request, 11 December 2026: "in the admin console add in a security box that shows the
incorrect attempted logins, when i click this is will present a list of failed logins with their
login address, ip address, location and any other useful info so i can see if anyone is trying
to breach the system, if there are specific scans or vulnerabilities people are trying also log
these and add these into this page".

Code: gateway repo (`MooreSi/football-memories-frontend`), `gateway/app/security_log.py`.

## What existed

- `audit_log` rows `sign_in_failed` (only when the email had an account) and `mfa_failed`, with a
  keyed hash of the address. No typed email, no real address, nothing for unknown emails.
- `login_failures` (throttle): hashed email and address, kept one day.
- Nothing recorded scanner traffic (`/wp-login.php`, `/.env` and so on): it got a 401 and vanished.

## Design

- **`security_events`** (migration 0012): first/last seen, `count`, kind `sign_in` or `probe`,
  `what` (reason or probe type), typed email (sign-ins only), the account it belongs to if any,
  the real address, device and User-Agent (300 chars), method and path with query (300 chars,
  control characters removed). Repeats of the same address + what (+ email) within an hour add to
  `count` instead of a new row, so a brute force or a scan is one line, not thousands.
- **Sign-in reasons:** no such account, wrong password, account not approved (suspended/deleted),
  locked (throttled, 429), wrong authenticator code.
- **Probes**, recorded only for requests that carry no session cookie (scanners have none; a
  signed-in family's own requests are never judged): WordPress, secrets files (`.env`, `.git`,
  `.aws`, keys, backups, `.sql`), PHP scripts and phpMyAdmin, admin and server consoles (Tomcat,
  Jenkins, Spring actuator, Solr, server-status), router and VPN exploits (`/cgi-bin`, `/boaform`,
  `/HNAP1`, Fortinet, Cisco, Citrix, Exchange), path traversal, injection in the address
  (`${jndi:`, `union select`, `<script`), scanner tools by User-Agent (sqlmap, nikto, nuclei,
  zgrab, masscan...), unusual HTTP methods, and writes from another site (refused by the origin
  check). The request still gets exactly the answer it got before.
- A flood is bounded in memory: at most one database write per address + what every 5 s; the
  hits in between are added to the next write.
- **Locations:** `security_places` (one row per address), filled by the same ipwho.is thread as
  the users' addresses, after them, at most 300 new lookups a day for this list (the service is
  free to 1,000 a day). An address already located for an account is copied, not asked again.
- **Kept 90 days** (as addresses), and never more than 20,000 rows (oldest dropped first).
- **Admin page:** a fifth tile "Security": failed sign-ins and probes in the last 24 hours.
  Clicking it (or the Security tab) shows: the addresses with most events (location, network,
  what they tried), then every event newest first with filters All / Failed sign-ins / Probes.

## Choices made without the owner (provisional)

- Typed emails for unknown accounts are stored (the owner asked for the login address); they
  are shown only on the admin page and never written to a log line.
- 90 days, 20,000 rows, 300 lookups a day, one-hour grouping.

## Not covered (at first; now covered by spec 1240)

- Requests the edge refuses before the gateway (`/_admin` from outside the home network, bad TLS,
  bad PROXY headers) were not in this list. Spec 1240 adds them, except bad PROXY headers.
- Malformed sign-in bodies (not an email, too long) were refused by validation before the
  sign-in code. Spec 1240 lists them as "malformed".

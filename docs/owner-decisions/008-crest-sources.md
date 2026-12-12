# 008: Where grassroots club crests come from

**Status:** partly answered (2026-11-13); Junior Grassroots Hub added (2026-11-23)
**Raised by:** owner follow-ups session, 2026-11-13

## The question

Most Veo opponents are grassroots clubs. The app finds crests on Wikipedia only
(plus two official club images), which covers professional and some semi-pro clubs
("Solihull Moors CB" now finds Solihull Moors F.C.). Grassroots clubs are mostly on
FA Full-Time, Pitchero, club websites or social media. Should the app look crests up
on any of those automatically, and which?

## Provisional default in use

Wikipedia lookups (now ignoring a side code or colour after the club name, e.g.
"CB", "Reds"), plus **Settings > Connections > Club crests**, where the owner adds a
crest image for any club; every side of the club shares it. No other site is
contacted.

## What changes if the answer differs

A named source gets its own paced, cached lookup next to Wikipedia in
`backend/app/services/team_logos.py`, after checking that site's terms allow it.

## Owner's answer so far (2026-11-13)

"Do a better job of searching for grassroots football crests, for example I searched
for norton lindsay fc and found the crest straight away."

What was built: after the exact Wikipedia titles, Wikipedia's own search and
Wikimedia Commons crest files are tried (both allow automated reads, paced 1 s; only
a result naming exactly this club, with a crest/logo/badge or FC image, is used).
Settings > Connections > Club crests now opens an image search for the club in the
owner's browser and takes a pasted or dropped crest.

Still open: the owner found the crest with a web search. Google's terms forbid
automated searches and there is no keyless image-search API that allows it, so the
app does not search Google, FA Full-Time, Pitchero or social media by itself. A
paid search API (owner's key) or a named site whose terms allow reading would be
the next step; the owner decides.

## Junior Grassroots Hub (2026-11-23)

Owner request: look grassroots crests up on https://www.juniorgrassrootshub.com.
Its terms (section 7) forbid scraping or systematic extraction "without written
consent"; robots.txt allows ordinary pages and blocks `/api/`. The agent stopped
and said so. **The owner then stated in chat that they have obtained the site's
consent** ("i have obtained consent so you can do it"). The consent itself is held
by the owner, not in this repo.

What is read, and nothing else: the clubs sitemap (once a day), one club page per
club that matches, and that page's crest image on the site's own storage
(`partner-images/clubs/`). Never `/api/`. Paced one request every 2 s to the site.
If the consent is withdrawn, remove `_jgh_crest` from the source list in
`backend/app/services/team_logos.py` and its hosts from `_HOSTS` and the gateway's
`egress/crests.filter`.

## Web search authorized (2026-12-11)

Owner, in chat: "i give you approval/authorisation to search google for crests now and for all
future matches, you need to ensure you use a regex filter as some maybe abbreviated for example
Cropredy would be Cropredy FC, FDC would be FDC Academy etc."

What this allows, and what it cannot:
- Google itself: the owner's approval cannot grant Google's. Google's Custom Search JSON API is
  closed to new customers and ends on 1 January 2027; scraping Google's result pages breaks its
  terms and meets CAPTCHAs (golden rule: never automate around one). So the app does not call
  Google.
- Done now (2026-12-11): the agent searched the web by hand for the 68 clubs still blank, checked
  each candidate's name, place and image by eye, and saved 11 crests (15 club names) through
  `save_crest` into the owner app, the admin library and the shared crest service: Cropredy FC,
  Alcester Town, Kewford Eagles (Kewford, Kewford East/North), Marston Green, Academy Kicks,
  Coventry Sphinx (SPHINX U8), Castle Vale Town (Castlevale Spitfires), Coalville Town,
  Inkberrow F.C., FDC Academy (FDC, FDC City, FDC U10s), Pershore Town (Pershore). Left out:
  FC Elite (white logo only), Rushall Olympic (screenshot only, side unconfirmed), Boldmere
  (St Michaels or Falcons?), Copsewood (generated placeholder), Northfield and Telford (senior
  club only, side unconfirmed).
- Future matches: a search source in the app needs a search API the owner signs up to. Brave
  Search API (image search, results through Brave's image proxy, $5 per 1,000 requests with $5
  free credit a month, card required) fits; it needs the owner's own account and key. Names are
  expanded as the owner described (" FC", " JFC", " Academy", " Juniors", " Football Club") and a
  result is used only when its title carries every word of the typed name plus such form words.
- 2026-12-12: the owner said Boldmere is Boldmere St Michaels and agreed to sign up for a Brave
  Search API key. The St Michaels crest (250 px, from Junior Grassroots Hub) was saved as
  "Boldmere" (also covers "Boldmere Cup final" and "Boldmere JR semi final") in the owner app,
  the admin library and the shared crest service. The shared service's own cached "Boldmere St
  Michaels" crest was a 50 px copy; at the owner's request it was replaced with the 250 px one
  (no family library held its own copy).

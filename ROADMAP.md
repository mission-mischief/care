# missionmischief-seniors — ROADMAP
*Senior centers. No credentials needed. Two federal sources. Zero cost.*

---

## What This Repo Does

Fetches US senior centers from two sources:
1. **Overpass API** — OpenStreetMap tagged senior facilities, instant, free
2. **Eldercare Locator** — HHS/ACL federal database, authoritative, no key needed

Outputs `data/seniors.json` served via GitHub Pages.
The game uses this for missions M69 (911 — visit a senior center) and any future
senior-focused missions.

---

## Why Two Sources

Overpass catches OSM-tagged centers — good coverage in cities, thinner in rural areas.
Eldercare Locator covers every Area Agency on Aging in the US — federally mandated
to exist in every county. Together they cover the full map.

Neither requires an API key. Both are public federal/open data.

---

## GitHub Pages URL

```
https://missionmischief-seniors.github.io/data/seniors.json
```

---

## Setup — First Run

```bash
npm install
node scripts/fetch-seniors.js
```

No credentials. No setup. Just run it.

Then:
- Enable GitHub Pages on the repo (Settings → Pages → main → / root)
- Trigger the GitHub Action manually first time
- Confirm `https://missionmischief-seniors.github.io/data/seniors.json` is live

---

## Location Schema

```json
{
  "id": "senior_osm_123456",
  "name": "Riverside Senior Center",
  "type": "senior_center",
  "source": "overpass",
  "address": "1234 Main St",
  "city": "Riverside",
  "state": "CA",
  "zip": "92501",
  "lat": 33.9806,
  "lng": -117.3755,
  "phone": "+1-951-555-0100",
  "website": "https://www.riversideca.gov/seniorservices",
  "lastUpdated": "2025-01-01"
}
```

---

## Missions Using This Data

| Mission ID | Title | What They Do |
|---|---|---|
| M69 | 911 | Visit a senior center, sit with someone, listen for real. 10 points. |

More senior missions can be added as the game expands. The data repo is ready.

---

## Refresh Schedule

- Monthly, 6AM UTC on the 1st
- Senior centers don't move often — monthly is plenty
- No credentials to rotate, no API limits to worry about

---

## If Eldercare Locator Returns HTML Instead of JSON

The Eldercare Locator endpoint format can change. If the script logs
`non-JSON response` for multiple states, the endpoint URL needs updating.

Check the current API format at:
`https://eldercare.acl.gov/Public_Site/About_Locator.aspx`

Overpass alone will still produce a usable dataset while you fix it.

---

## First Run Checklist

- [ ] `npm install`
- [ ] `node scripts/fetch-seniors.js`
- [ ] Verify `data/seniors.json` has results
- [ ] Enable GitHub Pages on repo
- [ ] Trigger GitHub Action manually
- [ ] Confirm GitHub Pages URL is live
- [ ] Add `seniors` to `DATA_SOURCES` in the game
- [ ] Add M69 `locationTypes: ['senior_center']` in `missions.js`

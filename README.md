# care

Standalone data repo for [Mission Mischief](https://missionmischief.online) — a community discovery game that sends players on real-world missions at real nearby locations.

Senior care facilities across the US — nursing homes, assisted living, hospices, retirement homes, and senior centers.

**Live data:** https://mission-mischief.github.io/care/data/seniors.json

**Records:** <!-- RECORD_COUNT_START -->7961<!-- RECORD_COUNT_END -->

---

## Schema

```json
{
  "id": "care_ak__323747",
  "name": "Campbell Creek House",
  "type": "care",
  "subtype": "assisted_living",
  "address": null,
  "city": "Anchorage",
  "state": "AK",
  "zip": null,
  "lat": 61.1774997,
  "lng": -149.8224658,
  "phone": null,
  "website": null,
  "hasEvents": false,
  "osmId": "node/323747",
  "lastUpdated": "2025-01-06"
}
```

| Field | Type | Notes |
|---|---|---|
| `id` | string | `care_{state}_{city}_{osmSuffix}` |
| `name` | string | |
| `type` | string | Always `care` |
| `subtype` | string | `nursing_home`, `assisted_living`, `hospice`, `retirement_home`, `senior_center` |
| `address` | string\|null | |
| `city` | string\|null | |
| `state` | string\|null | |
| `zip` | string\|null | |
| `lat` | number | |
| `lng` | number | |
| `phone` | string\|null | |
| `website` | string\|null | |
| `hasEvents` | boolean | Always `false` |
| `osmId` | string | e.g. `node/323747` |
| `lastUpdated` | string | ISO date |

---

## Refresh schedule

GitHub Action runs monthly on the 1st at 6AM UTC. Validates ≥ 4,000 records before committing.

---

## Data source

All data sourced from **OpenStreetMap** via the **Overpass API**.

> © OpenStreetMap contributors — [ODbL](https://opendatacommons.org/licenses/odbl/)

ZIP code geo data from [SimpleMaps](https://simplemaps.com/data/us-zips) — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

---

## License

MIT © 2026 Loyal9 LLC

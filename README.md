# Mission Mischief — Senior Care Locator

A community data project that aggregates senior care facilities across the United States into a single, clean JSON dataset. Built for use in [Mission Mischief](https://missionmischief.online), a community discovery game that connects players with real local resources.

## What it does

The fetch script queries OpenStreetMap to build `data/seniors.json` — a deduplicated, geo-tagged list of senior care facilities including:

- **Nursing homes**
- **Assisted living facilities**
- **Hospices**
- **Retirement homes**
- **Senior centers**

## Usage

```bash
npm run fetch
```

Output is written to `data/seniors.json`. The script runs state by state and saves a checkpoint so it can resume if interrupted.

## Data Sources

**OpenStreetMap via Overpass API**
- Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Licensed under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/)
- Queried via the [Overpass API](https://overpass-api.de/)

## License

MIT © 2026 [Loyal9 LLC](https://loyal9.com)

# National Park Tracker

A lightweight, self-hosted Docker web app & installable mobile **PWA** for tracking visits to US & Canadian National Parks — built for homelabs.

---

## Screenshots

![Interactive North America map in dark mode showing completed green states and park popup](docs/screenshots/map-dark.png)

| Stats Dashboard (Light Mode) | Trip Journal & Park Details |
| --- | --- |
| ![Stats dashboard showing regional progress, seasons, and top-rated parks](docs/screenshots/stats-light.png) | ![Park detail modal with multi-trip journal entries](docs/screenshots/park-detail.png) |

<details>
<summary>More screenshots: Near Me Park Lookup</summary>

![Near Me view showing parks in Utah and nearby mileage](docs/screenshots/near-me.png)

</details>

---

## Features

- **Pre-Seeded North American Catalog (112 Official Parks)**:
  - All **64 US National Parks** (including Chiricahua National Park)
  - All **48 Canadian National Parks & National Park Reserves** (37 National Parks + 11 National Park Reserves)
  - Add custom parks anytime (international parks, national monuments, state parks) with place search auto-fill or manual coordinates
- **1-to-Many Trip Journal & Optional Multi-Traveler Tracking**:
  - Log multiple trips to the same park with start/end dates, season, favorite hike/spot, 1–5 star rating, and trip notes
  - Configure `TRAVELERS` in `.env` (e.g. `TRAVELERS=Alex,Jordan`): when empty or 1 name, every trip counts as **Visited**; when 2+ names are listed, track **Together**, **\<Name\> (Solo)**, and **Bucket List** separately so group completion (`X / 64 US`, `Y / 48 CA`) stays distinct from solo trips
- **Interactive North America Map**:
  - Shaded US States & Canadian Provinces/Territories (`us-atlas` + `subdivisions.geo.json`) highlighting states/provinces where all official parks have been visited
  - Color-coded park pins with trip count badges, quick-jump viewports (`North America`, `Lower 48`, `Canada`, `Alaska`, `Hawaii`, `Territories`), and status/country/region filters
  - 100% open-source **MapLibre GL JS + OpenFreeMap** vector map styles (Positron Light & Dark) with zero API keys
- **Installable Mobile App (PWA)**:
  - Full-screen, app-like experience on **iOS & Android** via **Add to Home Screen** — no App Store required
  - Mobile-first bottom navigation bar, responsive modals, automatic light/dark theme, and service-worker shell caching for fast launches on the road
- **On-the-Go "Near Me" Lookup**:
  - Phone GPS or instant manual place search showing parks in your current state/province plus closest parks (`100 / 250 / 500 mi` or `Nearest 10`)
- **Progress & Stats Dashboard**:
  - Visit progress toward `64` US, `48` Canada, and `112` North America parks (highlighting group vs. solo when multiple travelers are configured), state/province completion grid, regional bars, seasonal breakdown, yearly timeline, and top-rated / most-revisited parks
- **Homelab-Ready & Tiny Footprint**:
  - Single-container `node:24-alpine` image powered by Node 24's built-in `node:sqlite` (~50 MB idle RAM) and a single `/data/parks.db` volume
  - Optional `ADMIN_PASSWORD` cookie login with `PUBLIC_READONLY` share mode
  - **JSON & CSV** backup export and merge/replace import

---

## Quick Start (Docker Compose)

```bash
docker compose up -d
```

Open `http://localhost:3001` (mapped to `3001:3000` by default in `docker-compose.yml`).

To update to the latest published image:

```bash
docker compose pull && docker compose up -d
```

- **Persistence**: The `park_data` Docker volume stores `/data/parks.db`.

---

## Install on Your Phone (PWA)

National Park Tracker works as an installable Progressive Web App so it launches full-screen from your home screen just like a native app:

- **iOS (Safari)**: Open your app URL → tap **Share** → **Add to Home Screen**.
- **Android (Chrome)**: Open your app URL → tap **⋮ Menu** → **Install app** (or **Add to Home screen**).

> **Note on HTTPS:** Mobile browsers require HTTPS for full PWA installation and `navigator.geolocation` (except `localhost`). Put it behind Tailscale Serve, Caddy, Nginx Proxy Manager, or Cloudflare Tunnel for HTTPS; over plain HTTP, **Near Me** automatically highlights the manual place search bar.

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` (`3000` in Docker) | HTTP server port |
| `DATA_DIR` | `/data` | Directory where `parks.db` is stored |
| `APP_TITLE` | `National Park Tracker` | Custom title in header and browser tab |
| `TRAVELERS` | *(empty)* | Optional comma-separated names (e.g. `Alex,Jordan`). Empty or 1 name runs in single-traveler mode (all trips count as visited); 2+ names enable Together vs. `<Name> (Solo)` tracking |
| `ADMIN_PASSWORD` | *(empty)* | Optional password to protect edits (or entire app) |
| `PUBLIC_READONLY` | `true` | When `ADMIN_PASSWORD` is set: `true` allows read-only browsing, `false` locks the whole app |
| `SESSION_SECRET` | *(auto-generated)* | HMAC key for session cookies (persisted in SQLite if omitted) |
| `MAP_STYLE_LIGHT_URL` | OpenFreeMap Positron | Optional custom MapLibre light-mode style URL |
| `MAP_STYLE_DARK_URL` | OpenFreeMap Dark | Optional custom MapLibre dark-mode style URL |
| `NOMINATIM_URL` | `https://nominatim.openstreetmap.org` | Optional self-hosted Nominatim URL |

---

## CSV Import Format

Export your current trips from **Settings → Export CSV** for an exact template:

```csv
parkId,parkName,countryCode,companions,startDate,endDate,season,favoriteSpot,rating,notes,bucketList
us-yose,Yosemite National Park,US,together,2024-06-15,2024-06-18,Summer,Mist Trail,5,"Incredible waterfalls",false
```

---

## License

[MIT](LICENSE)

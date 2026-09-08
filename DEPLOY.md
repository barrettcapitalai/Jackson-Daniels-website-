# Jackson Daniels — NIL site deploy notes

Single-file front end (`index.html`, photos embedded as base64) + 2 Netlify
functions for live stats and news. No build step.

## Deploy (per the kit's HOW-TO-CLONE loop)
1. New **GitHub repo** for Jackson → upload `index.html`, `netlify.toml`,
   `package.json`, and `netlify/functions/get-stats.mjs` + `get-news.mjs`.
2. New **Netlify site** from that repo:
   - Build command: empty · Publish directory: `.`
   - Env var: `CFBD_API_KEY` (same key works for the whole roster).
3. Deploy → set subdomain `jacksondaniels.netlify.app` or a custom domain.

## Already configured for Jackson
- Accent: ISU Roarange `#FF671F`, deep `#9E3A00`; Bengal Black sections.
- Identity: #4 · Cornerback · Idaho State Bengals · 6'1" / 162 · Jr · San Diego, CA · Helix High.
- Stat set = defensive back: TACKLES / SOLO / TFL / INT / PASSES DEF / KR YDS.
- `get-stats.mjs` & `get-news.mjs` set to TEAM "Idaho State", PLAYER "Jackson Daniels".
- Stats refresh once/day (CFBD free-tier friendly); news via free Google News.

## Filled from Jackson's intake form
- Classroom: Sports Management & Business · GPA 3.0 · Class of 2028.
- Off-field ambition + 4 interests (fishing, working out, basketball, gaming).

## Still placeholder (fill when you have them)
- Booking email (currently `booking@example.com`) in nav CTA, brands CTA, footer.
- Shop: 3 products (brand, name, price, affiliate link) + images.
- For brands: recent partners (audience metrics + social links now filled).

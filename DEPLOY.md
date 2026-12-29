# Jackson Daniels — NIL site deploy notes

Production (`https://jacksondaniels.netlify.app`) is the premium 8B template
site: `index.html` plus `img/`, `media/`, and the two Netlify functions.
GitHub `main` previously held an older single-file build; the live site was
published with a Netlify API deploy on 2026-12-13.

## Deploy
1. Publish directory: `.`
2. Functions: `netlify/functions/get-stats.mjs` and `get-news.mjs`
3. Env var: `CFBD_API_KEY`

Do not merge or publish a production deploy until the owner approves a preview.

## Reveal motion
`[data-8b-motion~="rise"]` blocks start fully clipped
(`clip-path: inset(100% 0% 0%)`). The reveal script must use layout geometry
(`getBoundingClientRect`) rather than `IntersectionObserver.isIntersecting`,
because Chrome treats a fully clipped element as non-intersecting.

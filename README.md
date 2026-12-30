# Ning Chen, personal site

Static site for Ning Chen: technology and geopolitics research, and AI agent workflows.

**Live site:** [nyannnnning.github.io](https://nyannnnning.github.io)

## Files

- `index.html`: all copy. English is the page text, Chinese is in `data-zh` attributes.
- `styles.css`: colours are tokens in `:root`.
- `main.js`: language switch, jurisdiction map, glass effect.
- `flow.js`: hero fluid simulation (WebGL2), with `hero-still.webp` as the fallback.
- `play.js`: export-control map and agent checks.

## Local preview

```bash
npm test
npm run serve
```

Open `http://127.0.0.1:4173`.

## Deployment

Pushes to `main` run `npm test`, then deploy to GitHub Pages. When a CSS or JS file changes, raise its `?v=` value in `index.html`.

## Content boundary

The site leaves out internal URLs, credentials, colleague names, the current employer's name and customer data. Map routes and tile sources are illustrative and labelled that way.

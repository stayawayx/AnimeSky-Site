# Contributing to Anime Sky

## Local Setup

1. Install dependencies: `npm ci`
2. Copy `.env.example` → `.env` and `.dev.vars.example` → `.dev.vars`
3. Start development server: `npm run dev`

## Verification Before Deploying

Run the full validation suite:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build:pages
```

## Contact

Questions or reports can be sent to `contact@animesky.cv`.

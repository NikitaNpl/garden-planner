# Garden Engine PoC

POC-01 starter: React, Vite, TypeScript, Three.js, R3F, Drei. Procedural 10×10 m scene, fixed elevation orbit, zoom/pan, ±90° and reset. No editing or persistence yet.

## macOS

Install Node 22 (>=22.12) via your preferred version manager. Open the directory in VS Code. Run `npm install` to generate package-lock.json, then `npm run format`, `npm run dev`. Open http://127.0.0.1:5173. Run `npm run lint`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e`. Commit lockfile after successful installation. CI uses npm ci and requires that lockfile.

## Status

Dependencies could not be downloaded in the preparation environment (registry DNS failure). Build, browser and tests are unverified. Dependency ranges are proposed compatible families, not a resolved lockfile. E2E smoke checks canvas and controls, not actual camera angles. Real touch, placement, nested spaces, asset optimization and benchmarks remain future tasks. The scene uses placeholder geometry and simplified transparent greenhouse. Resize currently refits zoom; camera UX is provisional.

## Git

`git init -b main`, `git add .`, `git commit -m "chore: initialize garden engine poc"`. Create an empty private GitHub repository and add its actual remote URL if desired. See AGENTS.md for Codex.

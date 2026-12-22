# Twelve Parsecs

A daily fan-made Star Wars trivia game. Seven prompts, 25 seconds each: the rarer your correct answer, the farther you fly, up to 7,000 parsecs.

Runs on Cloudflare Workers. The page is static, and results are kept in SQLite-backed Durable Objects, one per day, so there is no database to create by hand.

## Deploy from GitHub

1. In the Cloudflare dashboard open **Workers & Pages**, choose **Create** and import this repository.
2. Keep the name `hyperillion`, leave the build command empty and use `npx wrangler deploy` as the deploy command.
3. Deploy. The game is served at `https://hyperillion.<your-subdomain>.workers.dev`, and every push to `main` redeploys it.

## Or from your computer

```sh
npm install
npx wrangler login
npm run deploy
```

`npm run dev` runs it locally and `npm test` checks the prompt data.

## Layout

| Path | What it holds |
| --- | --- |
| `public/index.html` | The page, the flight animation and the stats panel |
| `public/questions.js` | Prompts and answers in six rarity tiers |
| `public/rules.js` | Scoring, spelling matches and the daily schedule, shared with the Worker |
| `src/worker.js` | `POST /api/day`: saves a daily result and returns that day's totals |

## Good to know

- Rarity is hand-estimated. The answer lists were written from memory and may have gaps or mistakes.
- Append new prompts at the end of `questions.js`, because saved results refer to prompts by position. Changing how many prompts there are can also change the daily schedule, including today's flight.
- The Worker recalculates every score from the answers and keeps the first result per player per day. Players are random IDs stored in the browser, so someone determined can still submit more than once.
- High scores live in each player's browser.

Unofficial fan project, not affiliated with or endorsed by Lucasfilm or Disney.

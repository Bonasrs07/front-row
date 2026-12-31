# Front Row

**Demo with simulated viewers:** a live ranking for streams that stays the same on every open screen, with an overlay for OBS.

**[Open the live demo](https://front-row-2bu.pages.dev)**

![Front Row: a cinema sign with the ranking of eight viewers, and buttons to take part](docs/screenshot.png)

A crowd of invented viewers likes, comments, shares and sends gifts. Each action is worth points, and the ranking moves as they arrive. You can take part as a guest. Open the page on your phone and on your computer, or open the overlay, and they all move together.

## Run it

You need [Node.js](https://nodejs.org) 22. No account and no keys.

```sh
npm run demo
```

Then open http://localhost:8789, and http://localhost:8789/overlay/ next to it.

## How it works

```mermaid
flowchart LR
  A[Your screen] <-->|WebSocket| R
  B[Another screen] <-->|WebSocket| R
  O[Overlay in OBS] <-->|WebSocket| R
  C[Simulated viewers] -->|events| R["The room (one Durable Object)"]
  R -->|save every 5 s| S[(Storage)]
```

| Part | File |
| --- | --- |
| Points and order | `worker/ranking.ts` |
| The room: connections, updates, saving | `worker/room.ts` |
| The simulated viewers | `worker/crowd.ts` |
| The connection of a screen | `src/useRoom.ts` |
| The sign, used by the page and the overlay | `src/Marquee.tsx` |

**Stack:** TypeScript, Cloudflare Durable Objects with WebSockets, Cloudflare Pages, React.

This demo runs on Cloudflare. For production apps I use Supabase and Vercel.

## Three decisions

**1. Send the ranking, not the events.** A busy stream can have hundreds of events a second. If every screen got each one and added them up, a screen that missed one would be wrong until the end. So the room does the adding and sends the board as it stands, at most four times a second. A lost update does not matter, because the next one is complete. A screen that opens late needs no history.

**2. One room, one place that adds.** All screens connect to the same Durable Object, and it handles one event at a time. Two gifts at the same moment cannot overwrite each other, and there is one order of events, which also settles draws: whoever got there first stays in front.

**3. The room saves now and then, not on every event.** Points live in memory and go to storage every five seconds. If Cloudflare restarts the room in the middle of a stream, up to five seconds of points are lost. For a ranking that is a fair price for about 100 times fewer writes. For money it would not be.

## Tests

```sh
npm test               # rules and room, in the runtime Cloudflare uses
npm run test:browser   # page, in Chromium, at computer and phone size
```

- **Rules** (`tests/ranking.test.ts`): points, draws, and a saved ranking that comes back the same.
- **Room** (`tests/room.test.ts`): two screens show the same board, 320 events arrive as fewer than 12 updates with no point lost, one guest cannot flood the room, and the ranking survives a restart.
- **Page** (`tests/browser/`): what one screen sends shows on the overlay, the page comes back after the connection drops, even when it dies without a word, and an accessibility check.

## Put it on Cloudflare

Everything used here exists on the free plan.

```sh
npx wrangler login
npx wrangler pages project create front-row --production-branch main
npm run deploy
```

The room has no public address of its own. Pages serves the files and passes `/api` on to it. A stream lasts three minutes and stops when nobody is watching, so the room sleeps most of the day. Even without a pause it would use about 10,800 of the 13,000 GB-seconds a day that the free plan gives.

## Left out

- **A real streaming platform.** Real events would enter where the simulated ones do, `Ranking.add`.
- **Accounts.** A guest who reconnects gets a new name and starts from zero.
- **Many rooms.** The code already finds a room by its name. The demo uses one, so that every visitor meets in it.

Built by me with AI coding agents.

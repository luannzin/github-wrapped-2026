# GitHub Wrapped 2026

Your year on GitHub, told by its own little green squares.

Type a handle. The squares from that person's contribution graph, one per day, fill in, get knocked down, get counted into a ball, burst into the total and race to find out which language really won. They are the same squares from start to end, with real physics, and the sound is made in the browser.

No account, no install. Public data only.

## How it plays

1. **The graph.** The year fills in week by week, as a tune. Tap anywhere and it falls from where you hit it.
2. **The number.** Hold the button and the days fly up one by one while the count rises. Let go and they land as your total.
3. **Your number 1.** Guess your top language, then watch four towers race for it.

More stories are on the way: [docs/PLAN.md](docs/PLAN.md) has all of them.

## Run it

You need [Bun](https://bun.sh) and the [GitHub CLI](https://cli.github.com), signed in.

```bash
bun install
GITHUB_TOKEN=$(gh auth token) bun dev
```

On PowerShell:

```powershell
$env:GITHUB_TOKEN = gh auth token; bun dev
```

Open http://localhost:3000, or go straight to `http://localhost:3000/<handle>`.

`bun test`, `bun run lint` and `bun run build` are the checks.

## How it's made

- [Next.js](https://nextjs.org) 16 and React 19. One API route reads GitHub's GraphQL API, one point per handle and per day, and the CDN keeps the answer.
- [three.js](https://threejs.org) draws every square in a single instanced mesh. [Rapier](https://rapier.rs) moves the loose ones, springs pull the others into place.
- Web Audio makes every sound. There is nothing to download and no file to license.
- [better-intl](https://github.com/luannzin/better-intl) for English and Portuguese.
- It plays by touch, mouse or keyboard, respects reduced motion, and tells the story in words alone when there is no WebGL.

[AGENTS.md](AGENTS.md) says which file owns what.

Not affiliated with GitHub.

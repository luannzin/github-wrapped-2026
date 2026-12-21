<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/banner.png">
    <img src="assets/banner.webp" alt="GitHub Wrapped 2026: your year on GitHub, told by its own little squares. luannzin's 2026 contribution graph, gold on the busiest days" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://gh-wrapped-2026.vercel.app"><b>Play your 2026</b></a> ·
  <a href="#how-it-plays">How it plays</a> ·
  <a href="#how-its-shared">How it's shared</a> ·
  <a href="#run-it">Run it</a>
</p>

Type a handle. The squares from that person's contribution graph, one per day, fill in, get knocked down, get counted into a ball, burst into the total, race, stack up, strike a clock, spell a word and grow into an animal. They are the same squares from start to end, with real physics, and the sound is made in the browser.

No account, no install: a handle is enough. Signing in with GitHub adds your private work to your own story.

## How it plays

One fact per screen, a question before each answer, and a picture to share on every one.

1. **The graph.** The year fills in week by week, as a tune. Tap anywhere and it falls from where you hit it.
2. **The number.** Hold the button and the days fly up one by one while the count rises. Let go and they land as your total.
3. **Your biggest day.** One square grows until it shoves the others aside.
4. **Your streak.** The days stack into a tower. If yours ended, the tower falls.
5. **Your day of the week.** Seven equal columns lose their quiet days until one is left taller.
6. **Your number 1.** Guess your top language, then watch four towers race for it.
7. **The age of your code.** The average birthday of the languages you write.
8. **Your projects.** Five of them race month by month, and the lead changes hands.
9. **Your latest night.** The squares are a clock, and one of them is the moon.
10. **Your word of the year.** The one you can't stop writing in commit messages, stamped until it fills the screen.
11. **Feat. of the year.** Who signed your commits with you.
12. **The pack.** It tears open and deals a trading card per project, each with the animal that project was this year.
13. **Your animal.** One of eight, picked by the habit that stands out most.
14. **The card.** A holographic card covered in stickers, one for each story above, with your animal living on it. Lean it, throw it, poke the animal.

A story with nothing true to say is skipped, so two people rarely see the same one. A tap or the space bar makes a scene hurry. The little squares at the top go to any screen, and the button beside them plays it again.

## How it's shared

- **A poster per screen.** 9:16, ready before you press the button. It isn't a screenshot: the squares build something else for it.
- **A video of the whole year.** Every poster cut to the beat, with the same squares flying from one to the next. The music is your year too, a note for each week of it.
- **All of it at once.** The last screen opens a gallery. Flick to one and share that one, or send them all in one go: a phone gets its own share sheet, a computer gets a zip.
- **Four finishes.** Matte, holographic, chrome or gold. The light on them follows the mouse, or the phone as you lean it.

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

`python tools/banner.py` draws the banner above from my own year, read from the live site. It needs Pillow.

## How it's made

- [Next.js](https://nextjs.org) 16 and React 19. One route reads the year from GitHub's GraphQL API for a single point. Another reads the commits while the first screens play. The CDN keeps both for a day.
- Signing in with GitHub, through [Better Auth](https://better-auth.com) and no database, puts your private repositories in your own story. The token lives five minutes in an encrypted cookie, and what it reads is never cached.
- [three.js](https://threejs.org) draws every square in a single instanced mesh. [Rapier](https://rapier.rs) moves the loose ones, springs pull the others into place.
- The same stage draws the pictures people post. A worker turns them into the video, frame by frame with WebCodecs and [Mediabunny](https://mediabunny.dev), so nothing is uploaded and no server renders anything. The finishes are one shader, for the poster in your hand, the picture and the video.
- A pasted link gets its own image, with that person's year and their animal on it.
- Web Audio makes every sound, the video's music too. There is nothing to download and no file to license.
- The button that fills, the letters that cascade, the digits that roll and the code to scan started in [beUI](https://beui.dev), and live in [src/beui](src/beui) with its license. The share panel's sheet on a phone started in [coss ui](https://coss.com/ui), in [src/coss](src/coss).
- [better-intl](https://github.com/luannzin/better-intl) for English and Portuguese.
- It plays by touch, mouse or keyboard, respects reduced motion, and tells the story in words alone when there is no WebGL.

[docs/PLAN.md](docs/PLAN.md) has the reasoning, the limits and what comes next. [AGENTS.md](AGENTS.md) says which file owns what.

## What it can and can't see

Without signing in, languages, words and hours come from public repositories. Private work is only a count there, and only if you show it on your profile. Signed in, your own token reads your private repositories, and only you see their names. That answer is never cached. Nobody's email leaves the server.

Not affiliated with GitHub.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# DOX framework

- DOX is an AGENTS.md hierarchy: each AGENTS.md is the binding work contract for its subtree
- Before editing, read this file and every AGENTS.md on the path to what you touch; the closest one controls local detail, none may weaken a parent
- After a meaningful change, update the closest owning AGENTS.md and any parent whose index or rules changed; delete stale text instead of explaining history

# github-wrapped

## Purpose

- A year on GitHub told by its own little squares: type a handle, play through one fact per screen. Judged by how good it feels and how much people want to share it
- `docs/PLAN.md` is the plan: the stories, the data GitHub gives, the limits and the order of work

## Ownership

- `src/lib/year.ts`: the `Year` and the facts read from it, pure, shared by server and client. `HANDLE` is the one check of a handle
- `src/lib/commits.ts`: the facts read from the commits themselves, pure. `sayable` decides what somebody else wrote can go on a screen
- `src/lib/github.ts`: the only code that asks GitHub for data and the only reader of `GITHUB_TOKEN`
- `src/app/api/year/read.ts`: the `Year`, in one query. `src/app/api/commits/read.ts`: the `Commits`, asked for while the first screens play, and where the biggest day went, which is a question of its own because a sample of commits gets it wrong. No email leaves either, and no private name unless the person reads their own. Their `[handle]/route.ts` serve anybody's, with the server's token
- `src/lib/auth.ts`: signing in with GitHub (Better Auth, no database: an encrypted cookie holds the token for five minutes), and `signedIn`, who it is and their token. `src/app/api/mine/`: where GitHub sends them back, and their own `Year` and `Commits`, read with that token
- `src/app/page.tsx`, `src/app/[handle]/page.tsx`: both render `Story`; the address is the handle
- `src/lib/pet.ts`: which animal a year is and the number that decided it, pure
- `src/lib/pack.ts`: which animal each project was, dealt so that none repeats while another is true, pure
- `src/story/story.tsx`: the door, the fixed screens and what comes after what. `words.tsx` is the one big voice
- `src/story/steps.tsx`: the row of squares at the top, that goes to any screen by touch, mouse or arrows. `language.tsx`: the button beside it to the other language
- `src/story/facts.tsx`: the chapters in between, one object each: its question, its scene, its answer and its `card`. A new story starts here
- `src/story/stage.ts`: the squares and the scenes they play. `studio.ts` is how they look, for the stage and for the film; `physics.ts` (Rapier) moves the loose ones, `shapes.ts` (pure) says where the held ones go, `sound.ts` makes every sound
- `src/story/faces.ts`: the eyes, for whatever the squares build. A scene says who has them with `faces.wear`, and `begin()` closes them
- `src/story/sheet.ts`: the card of the last screen, a 3D thing with springs of its own that the days sit on. The stage tells it when, and gives it the finger
- `src/story/deck.ts`: the trading cards of the pack, a hand of 3D things made with what `sheet.ts` exports. `src/share/sticker.ts` prints each one
- `src/story/worlds.ts`: the place where each animal lives, in squares, for the window of the last card. Pure: `stirred` says where each one is at a moment
- `src/story/colors.ts`: the grounds and what the squares wear on each. `glyphs.ts`: the letters they spell, in two sizes. `pets.ts`: the animals they build
- `src/story/t.ts`: every string of the story, `en` and `pt`. `src/share/t.ts`: what the person says when they post it, so all of it is "me"
- `src/share/share.tsx`: the share button and its panel, a sheet from the bottom on a narrow screen, and `Making`, a poster on its way. `picture.ts`: the 9:16 poster of a `Card`, put together from `layers`: the paper, the squares drawn by the stage's own `picture`, and the words over them. `figures.ts` (pure): what they build there, and where each one goes
- `src/share/year.tsx`: the share button of the last screen and its gallery, `fan.tsx`: the row of posters to flick through, `lit.tsx`: the poster in the hand with the light on it, and the finishes to pick from
- `src/share/coat.ts`: the finishes as materials, one shader for everything that wears one; `press.ts` prints a poster in one on the page. `finish.ts` is what the rest of the page knows about them, and stays free of three.js
- `src/share/reel.ts`: makes every picture and the film out of sight and tells how it goes. `film.worker.ts` draws and encodes, `film.ts` moves the squares from poster to poster, `tune.ts` (pure) is the music and the beat everything is cut to, `pack.ts` (pure) which pictures go in one share, and the zip
- `src/share/link-card.tsx`: the 1200x630 image of a pasted link, served by `src/app/api/card/[handle]/route.ts` and, for the front door, `src/app/opengraph-image.tsx`. `src/share/fonts/` has the typeface in fixed weights, because that renderer can't read the variable one
- `src/share/oops.ts`: what broke on somebody's screen, sent to `src/app/api/oops/route.ts`, which writes it in the server's logs. A phone has no console to read
- `src/beui/`, `src/coss/`: components that started in beUI and in coss ui, adapted. Each `LICENSE` stays with them
- `tools/banner.py`: the README's banner in `assets/`, Luan's real year in the dusk of his lines, read from the live site

## Local Contracts

- A square is loose (physics) or held (a spring), never both. A scene is a list of who lets go and who gets held
- Never a cut: a scene starts from where the last one left the squares. It can be asked for at any moment, even with another one halfway, so every scene opens with `begin()`
- A scene counts time with `later` and `time` only, never with a timer of the browser: a tap makes it run faster (`pace`)
- CSS owns the layout. The stage measures the `home` element (or the lanes) and fits the shape inside it, again on every resize. Change the page before calling the stage (`flushSync`), or it measures the old one
- With `calm` (less motion) `later` runs at once and a scene ends with every square in place; a scene that lets squares go ends with `settle()`, and those are seen once they lie still
- Without WebGL the stage is absent and the story must still reach its end: every `stage.current` call has a path without it
- Text on any ground reads at 4.5:1: take the ink from `inkOn`. Written on the squares it is large and bold, so 3:1 is enough there, measured on the render and not on the palette
- `/{handle}#{chapter}` opens the story on that screen: the panel's code sends the phone there. A chapter's `id` is its address
- Everything on screen is true. A joke carries a real number; a screen with nothing true to say is skipped. When only part of the commits was read, say how often (`onceIn`), not how many
- Nothing private leaves the server, but to its own person: signed in, their token reads their private repositories, names and languages too, and that answer is `private, no-store`, never in the CDN. Everybody else's comes from the public routes, where languages count public repositories only
- The server's token belongs to an account that can read no private repository. GitHub drops a private contribution in any repository the token's account can see and the token itself can't read, so a token of somebody who works with others undercounts them
- The link's image asks `/api/year/{handle}` and `/api/commits/{handle}`, never GitHub, so a link to a story somebody played costs no points. It waits 2.5 seconds for the commits. The animal on it is never another than the story's: without all of the commits it is the white square, kept for a minute
- What is slow the first time happens before the tap that needs it: a chapter's `prepare` runs while the one before it is being read (the last card is made there), and the button to hold moves once while it waits, so that the browser has drawn it at another size
- The total is the sum of the days on the screen. The one GitHub gives has tomorrow in it, where tomorrow already began
- A picture is ready before the button is pressed, and `stage.picture` leaves the scene exactly as it was
- Every screen with a fact has a `Card`, and the share button is on all of them. A `Card` has the scene's colours unless it brings its own, and a `figure`: what the squares build on the poster, whatever the scene is doing. The last card has none, because there each day has its place
- The posters are one set and each carries its number in it: a new chapter's `id` goes into `SET` in `picture.ts`, in the order of the story
- Nothing on a picture is cut with an ellipsis or hidden under something else. A long name changes the layout first (a sticker with a line of its own, the short ones sharing another), then breaks where one of its words ends, and only then shrinks. Try it with a repository of 90 letters and a handle of 39
- A picture doesn't explain what it already shows: no caption that names the drawing
- The three layers of a poster stay apart, with nothing of one drawn on another: they move on their own in the film, which knows nothing about where a word is and finds the lines by looking. A finish lights the paper and the squares, never the words or the stickers, and the light goes down on whole rows of a text: around a line of it, it is a smudge
- The pile of the stage isn't seen on a poster. The days a figure has no place for go in its own `heap`, from side to side and never over the words
- A screen is in the film and in the gallery because it is in `screensOf` of `story.tsx`, which plays it on a stage nobody sees: a scene only touches its lanes and the `Stage` it is given, and with `calm` it makes no noise, no vibration and no confetti
- What they see is what they post: the poster in the hand, the picture and the film all go through `coat.ts`. Text reads at 4.5:1 in every finish, measured on the render
- A share starts from a file that is already there. Nothing is awaited between the tap and `navigator.share`
- A picture on its way is its paper with its squares lighting up, never an empty box, and the picture comes in over them. A film shows how far it is, in a number, and a worker quiet for too long goes in `oops` and the pictures go on without the film, said in a line: a bar that never moves is the worst answer
- The language is the browser's until they pick the other in the header, which works on every screen: the cookie keeps it for the next page and the link's image, the screen is written again from the button, and every picture is made again in it
- A picture that fails is still made of its words alone (`picture(card, null)`), and the error goes through `oops`: a button that never wakes up tells nobody why
- A canvas is let go (`free`) as soon as what was drawn on it is somewhere else: Safari keeps them until it collects, and past its limit every new one is blank
- The last card and its poster are both printed by `pages` in `picture.ts`: what they see is what they post. `badge.ts` cuts its stickers, one per `row` of a fact, and deals them in the lines that make their words biggest; the sheet sticks each on a plane of its own. The animal has none: it stands in its world

## Work Guidance

- Before Next.js API work, read the matching guide in `node_modules/next/dist/docs/`
- Words follow Luan's voice: plain, spoken, Portuguese as Brazil speaks it ("tu exagerou", but "seu" and "você", never "teu" or "ti"), English written as English. Before writing a line, name the question the person has in their head on that screen (`docs/PLAN.md`, section 2) and answer it
- Commits are Conventional Commits with no co-author line, and nothing private goes in them: this repository is public
- Every checkpoint is committed and ends with the `better-*` skills, `emil-design-eng`, `apple-design` and `ponytail-review`, every finding applied, then a subagent that didn't build it judges it; what isn't great is redone

## Verification

- `bun test`, `bun run lint`, `bun run build` (types, and a missing `pt` string fails)
- `GITHUB_TOKEN` comes from `gh auth token` when the dev server starts; it is never written to a file
- Signing in needs `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (a GitHub OAuth App, called back at `/api/auth/callback/github`) and `BETTER_AUTH_SECRET`, set in Vercel only. Without them a local build logs Better Auth's missing secret from those routes, and everything else works
- Play the story at 320x568, 390x844, 844x390 and 1440x900, by touch, by mouse and by keyboard alone, with less motion, in both languages, with a busy handle, a quiet one and one that doesn't exist

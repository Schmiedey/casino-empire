# Casino Empire: Reddit launch drafts

Play link: https://schmiedey.github.io/casino-empire/
Code: https://github.com/Schmiedey/casino-empire

Images (all real screenshots from the live site, 1440x900), in `marketing/`:
1. `01-title.png`: title screen
2. `02-busy-floor.png`: evening rush, 67 guests, jackpot banner, thought bubbles
3. `03-finance-report.png`: the "why guests left" report with the one-line fix

Lead with 02 on every post. It is the one that shows the game is alive.

Before posting anywhere: read that subreddit's sidebar and pinned posts. Rules on self-promotion, flair, and
whether a post can carry both images and a link change often, and I could not check them. Where a sub does not
allow a link in the body, put the link in the first comment instead.

**Disclosure.** The game was built with Claude Code. Many subs now expect that to be said, and being upfront
goes over better than being found out. Each draft includes one honest line about it; keep it or reword it.

---

## 1. r/WebGames (share the game)

**Title:** Casino Empire: build a 1962 Las Vegas casino in your browser (free, no download, no signup)

**Format:** gallery with images 02, 03, 01 in that order, link in the first comment if links are not allowed in the body.

**Body:**

I made a casino tycoon that runs entirely in the browser. You start with an empty room off the Strip and $50,000.
Place slots and tables, hire dealers, guards and janitors, and try to keep a crowd of very opinionated guests happy.

- Guests walk the floor on their own. They get thirsty, need the restroom, run out of money, tilt, and leave reviews with their feet.
- Slots build a progressive jackpot. High rollers arrive with an entourage once your reputation is good enough.
- Cheaters show up, so you need guards. Rival casinos try to poach your staff. Inspectors fine you for a dirty floor.
- Earn licenses from a Provisional Permit up to Casino Empire. The game keeps going after you win.
- Saves in your browser. Nothing is uploaded, no account.

Free, plays on desktop, works on a phone but is nicer on a bigger screen. It is still early, so I would love to
hear where it drags.

Play: https://schmiedey.github.io/casino-empire/

(Built with Claude Code. Art is pre-rendered in Blender.)

---

## 2. r/IndieDev, or r/gamedev's Screenshot Saturday thread (the dev story)

**Title:** My isometric casino tycoon runs in a browser. The balance bug turned out to be janitors.

**Format:** gallery, images 02 then 03.

**Body:**

Casino Empire is an isometric tycoon set in 1962 Las Vegas, plain JavaScript and canvas, no framework and no build step.
The art is pre-rendered in Blender from scripts (props, 5-facing people, the room itself), packed into an atlas, and
depth-sorted each frame with the usual painter's algorithm.

The part I enjoyed most was balancing it headlessly. The sim runs in Node with no browser, so I wrote a bot that plays
a full game (buys, hires, researches) and ran it dozens of times per change. A few things it caught:

- **Trash was the star-rating killer.** In a table-heavy layout, going from 2 to 5 janitors lifted average stars from
  about 2.8 to 3.5 with no profit loss. Trash was quietly docking reputation with no warning. Fix: a HUD alert, and a
  "why guests left" report that names the likely cause in one sentence.
- **Bankruptcy was too easy to fall into.** About 2 in 7 bot runs went broke after buying high-stakes tables on thin
  cash. Raising the credit limit from 25% to 40% of asset value took that to 0 in 8.
- **Random threats need a counter.** I added staff poaching and cheater waves. A bot that never rehired went bankrupt
  in 4 of 6 runs. Players will notice and respond, so I made the bot do the same.
- Run-to-run noise is big (win day swung from 35 to 72 on the same build), so I stopped trusting single runs.

Everything is open source if you want to poke at the sim or the art pipeline.
Play: https://schmiedey.github.io/casino-empire/
Code: https://github.com/Schmiedey/casino-empire

Built with Claude Code doing most of the typing; I steered. Happy to talk about how that went.

---

## 3. r/playmygame (ask for feedback)

**Title:** [Browser] [Free] Casino Empire: 1962 Las Vegas casino tycoon. Looking for feedback on the first 10 minutes

**Format:** one image (02) plus the text below.

**Body:**

Looking for honest feedback on onboarding and pacing. Specifically:

1. Is it clear what to do in the first minute? There is a hint on the empty floor, but I am too close to it to know.
2. Does the early game feel too slow or too tight on cash?
3. Does the "why guests left" report (Finance tab) help you fix your floor, or is it noise?
4. Anything that feels unfair: staff poaching, cheater waves, the trash penalty.

You start with $50,000 and a small room. More of the floor opens up as wings you buy later.
Saves live in your browser; Settings has export and import if you want to move a casino.

Known gaps: no mobile-specific controls yet, no tutorial beyond one hint, and it is only tuned by a bot so far, not by
many humans. That is why I am here.

Play: https://schmiedey.github.io/casino-empire/
(Built with Claude Code.)

---

## First comment to pin on each post

> Dev here. Happy to answer anything. If something felt confusing or unfair in the first ten minutes, that is the most
> useful thing you can tell me. Playable link: https://schmiedey.github.io/casino-empire/

## Timing and follow-through

- Post one sub per day, not all at once. Reddit treats repeated identical posts as spam, and each draft above is
  written differently on purpose.
- Weekday mornings (US Eastern) tend to do best for r/WebGames. Screenshot Saturday is, as the name says, Saturday.
- Reply to every comment in the first two hours. It matters more than the title.
- Take notes on what people say, then turn the top three complaints into fixes and post an update.
- If someone reports a bug, ask for the browser and whether they used export/import. Saves are the riskiest part.

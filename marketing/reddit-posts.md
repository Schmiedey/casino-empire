# Casino Empire: Reddit launch drafts

Play link: https://schmiedey.github.io/casino-empire/
Code: https://github.com/Schmiedey/casino-empire
Feedback: https://github.com/Schmiedey/casino-empire/issues (the game links here from Settings and the end-of-game card)

Images (real screenshots of the current build, 1440x900), in `marketing/`:
1. `01-title.png`: the neon title sign and menu
2. `02-busy-floor.png`: evening rush on day 32, 81 guests, all four rooms open, a high-roller showdown in the Gold Room
3. `03-finance-report.png`: the Finance page with the vault, the hourly profit chart and the "why guests left" report

Lead with 02 on every post. It is the one that shows the game is alive.

Before posting anywhere: read that subreddit's sidebar and pinned posts. Rules on self-promotion, flair, and
whether a post can carry both images and a link change often, and I could not check them. Where a sub does not
allow a link in the body, put the link in the first comment instead.

**Disclosure.** The game was built with Claude Code. Many subs now expect that to be said, and being upfront
goes over better than being found out. Each draft includes one honest line about it; keep it or reword it.

---

## 1. r/WebGames (share the game)

**Title:** Casino Empire: build a Las Vegas casino in your browser (free, no download, no signup)

**Format:** gallery with images 02, 03, 01 in that order, link in the first comment if links are not allowed in the body.

**Body:**

I made a casino tycoon that runs entirely in the browser. You start with an empty floor on the Strip and $50,000.
Place slots and tables, hire dealers, guards and janitors, and try to keep a crowd of very opinionated guests happy.

- Guests walk the floor on their own. They get thirsty, need the restroom, run out of money, tilt, and leave reviews with their feet. Click any of them to see who they are and how their night is going.
- Open the Gold Room, the Velvet Lounge and the Showroom, book a stage act, and theme each room.
- The pit boss calls you over when someone wins too many hands. Throw him out, watch him, or let it ride. He is right about three times in four.
- Cheaters, heists at the cashier cage, a rival casino across the street, a loan from Chicago you may regret.
- Win the Casino Empire license, then buy two more casinos and run the chain.
- Three difficulty levels, a daily challenge, three save slots. Saves stay in your browser. No account.

Free, plays best on a desktop, works on a phone. It is early and has been tuned by a bot far more than by people,
so I would love to hear where it drags or confuses.

Play: https://schmiedey.github.io/casino-empire/

(Built with Claude Code. Art is pre-rendered in Blender.)

---

## 2. r/IndieDev, or r/gamedev's Screenshot Saturday thread (the dev story)

**Title:** I made a bot play 260 days of my casino tycoon in 3 minutes. It found the game nagging players 3 times a day.

**Format:** gallery, images 02 then 03.

**Body:**

Casino Empire is an isometric casino tycoon in plain JavaScript and canvas, no framework and no build step. The art
is pre-rendered in Blender from scripts (props, 5-facing people, each building), packed into atlases, and depth-sorted
each frame with the usual painter's algorithm.

The part I enjoyed most was testing it without playing it. Two tools did the work:

**A headless balance bot.** The sim runs in Node with no browser, so a bot plays a full game (buys, hires, researches)
on fixed seeds, many seeds per change. Things it caught:

- **Trash was the star-rating killer.** Going from 2 to 5 janitors lifted average stars from about 2.8 to 3.5 with no
  profit loss. Fix: a HUD alert, and a "why guests left" report that names the likely cause in one sentence.
- **Bankruptcy was too easy to fall into.** About 2 in 7 bot runs went broke after buying high-stakes tables on thin
  cash. Raising the credit limit from 25% to 40% of asset value took that to 0 in 8.

**A browser soak test.** The headless bot never sees the story cards, crises, heists or the rival, because those need
a screen. So the same bot now plays in the real page, answers every card, opens every panel once a day, and counts.
Thirty in-game days take about six seconds; 260 days through all three casinos take under three minutes. It found:

- **Three clock-stopping cards a day.** One of them, a door-policy choice at 8 PM, fired every single night. Now the
  systems that raise cards share a budget (one choice a day, never within three hours of another), and the door
  policy is a 30-second prompt that does not stop the clock. It is down to under two a day, and one of those is the
  morning ledger, which you can switch off.
- **The pit boss called seven times a day.** A 20-second prompt, seven times. Now at most once in six game hours.
- **A "special" event that was not special.** At four stars a high roller walked in dozens of times a night, each with
  a fanfare and a banner. The fanfare now plays at most once in three game hours.
- **One loan ended two runs on the same day.** Take $40,000, owe $55,000 eight days later, collected with no warning.
  Now there is a warning, and coming up short costs stars and interest instead of the casino.
- **I had been tuning for a bad player.** The bot hired dealers for tables it could not place yet. Fixing that one
  habit moved its win from day 47 to day 35, so every number I had trusted was about a wasteful player.
- **The whole economy was one cliff.** About 15 flat days, then net worth went up tenfold in the ten days after the
  first $500 table opened, because that is when whales start arriving and at four stars they were a fifth of all
  traffic. Whales are a third as common now and the cheap games cost less to run. It is a gentler cliff, not a slope yet;
  the real fix is a middle tier of games, which is next.
- Zero crashes in 260 days, which I did not expect.

Run-to-run noise is big (the same seed finished day 31 with $36k in one run and $1.5M in another, depending on when
the Gold Room opened), so I do not trust single runs.

Everything is open source if you want to poke at the sim, the soak test or the art pipeline.
Play: https://schmiedey.github.io/casino-empire/
Code: https://github.com/Schmiedey/casino-empire

Built with Claude Code doing most of the typing; I steered. Happy to talk about how that went.

---

## 3. r/playmygame (ask for feedback)

**Title:** [Browser] [Free] Casino Empire: Las Vegas casino tycoon. Looking for feedback on the first 10 minutes

**Format:** one image (02) plus the text below.

**Body:**

Looking for honest feedback on onboarding and pacing. Specifically:

1. Is it clear what to do in the first minute? There is a four-step checklist, but I am too close to it to know.
2. Does the early game feel too slow or too tight on cash?
3. Do the choice cards (story, rival, crises) feel like decisions, or like interruptions?
4. Does the "why guests left" report (Finance) help you fix your floor, or is it noise?
5. Anything that feels unfair: staff poaching, cheater waves, the trash penalty, the Chicago loan.

You start with $50,000 and the main floor. Three more rooms open as you can afford them, and two more casinos after
you win. Saves live in your browser; Settings has export and import if you want to move a casino.

Known gaps: touch controls are basic (pinch and two-finger pan), and it has been tuned by a bot far more than by
humans. That is why I am here.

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

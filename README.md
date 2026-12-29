# Chore Points

Chore Points is a web app where kids tick off weekly chores and earn points towards their pocket money.

**[Try the live demo](https://e-blanche.github.io/chore-points/?demo)**: made-up data, no sign-in. The parent PIN is 1234.

<p>
  <img src="docs/child-week.png" alt="A child's week in the demo: chores to tick and points so far" width="300">
  <img src="docs/parent-overview.png" alt="The parent's overview in the demo: each child's points and pocket money" width="300">
</p>

## Why I built it

Our kids have a fixed set of weekly chores. They asked us to print the list, and then a new table every week. We were always late with the printing, and it became one more chore for the parents.

So I asked the kids if they would rather tick chores off on their phones. They liked the idea. I defined the rules and features, and built the app with Claude.

## What changed after real use

I keep improving the app based on my family's feedback:

- **Partial points:** mopping the floor is a twice-a-week job, but points only appeared after the second time. Now they show up after each one.
- **Extra jobs:** a kid can take on an optional job outside their fixed set, and the weekly summary shows the extra points.
- **Mark as paid:** I can now settle a week right from its review, and kids see which past weeks are paid.
- **Auto-update:** after a release, the first refresh still showed the old version. Now the app loads the new one by itself.

## How it works

Kids tick their chores day by day, see their points live, and on Sunday evening send the week to the parent. The parent approves the week (or decides the points when something wasn't fully done), and the approved points and pocket money show up on the kid's screen.

- **Web app:** kids and parent open the same address in the browser. On an iPhone you can also use Safari → Share → Add to Home Screen.
- **Sync:** Firebase (free plan), so every phone sees the same data.
- Everything is configurable in the app (Parent → Settings): children, sets, chores, points per chore, how often per week, money per point, currency, the Sunday hour, and the parent PIN.

| | |
|---|---|
| Week | Monday to Sunday. Each child has one set of chores per week. |
| Sets | On first start each child enters their name and picks a set (A or B). **The set stays theirs every week.** A parent can change it in Settings, or turn on weekly swapping there. |
| Ticking | A child ticks the day a chore was done. Future days can't be ticked. |
| Points | A chore earns its points only when it's **fully done** for the week: daily chores 7/7, "2× a week" chores 2/2, and so on. Chores set to "Count points each time" in Settings give a share for every tick instead (half of the points for one of two times). The child sees the running total. |
| Extra jobs | Optional chores marked "Extra job" in Settings. Their points are added to the week's total and, once done, to what it is out of (22 / 22 instead of 20 / 20), and the week counts as fully done without them. |
| Send to parent | Unlocks on **Sunday from 18:00** (configurable). A week that wasn't sent can still be sent later. |
| Parent review | If everything is done, the parent checks and taps Approve. If not, the parent sets the points for each chore (from 0 to its maximum) and can add a note or send the week back to fix. |
| After approval | The child sees the approved points, the money for the week, the total earned and what is still **to be paid**. The parent taps "Mark paid" after paying, or "Approve and mark as paid" while reviewing a week. "Undo paid" in the week's review takes it back. |

A new family starts with two example sets from [`src/domain/defaults.ts`](src/domain/defaults.ts) and changes them in the app. Each family's own chores, points and money are stored in its Firebase data, not in this repository.

To run it for your own family, follow [the setup guide](docs/setup.md) (Firebase and GitHub Pages, about 15 minutes).

## Development

```bash
npm install
npm run dev      # without a .env.local this runs in demo mode (data stays in the browser)
npm test         # rules: scoring, rotation, Sunday unlock, totals
npm run build
```

`npm run dev` uses the Firebase project from `.env.production` only for builds; for a local dev server against Firebase, copy `.env.example` to `.env.local` and fill it in.

### Public demo

Adding `?demo` to the app's address opens it with a made-up family from [`src/data/demo.ts`](src/data/demo.ts). It never connects to Firebase: changes stay in that browser tab, and "Start over" brings the sample data back. The sample weeks are counted back from today, so there is always a week to send and one to approve.

### Structure

```
src/domain/   types, default chores, rules (week, points, rotation) + tests
src/data/     storage: Firebase, this browser only, or the public demo
src/ui/       screens: sign-in, setup, child week, parent overview/review/settings
```

### Data model (Firestore)

- `families/{uid}`: `{ settings }` (children, sets, tasks, money per point, rotation, PIN hash)
- `families/{uid}/weeks/{weekMonday}_{childId}`: the ticks for one child's week, its status (`open` → `submitted` → `approved`), the approved points and money, and whether it was paid.

## Ideas for later

- Push notification to the parent when a week is sent.
- More bonus jobs agreed with a parent (washing windows, the car…).
- Daily basic duties without points (making the bed, tidying up).

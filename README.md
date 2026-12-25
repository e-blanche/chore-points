# Chore Points

A small family app for weekly household chores. Kids tick their chores day by day, see their points live, and on Sunday evening send the week to the parent. The parent approves the week (or decides the points when something wasn't fully done), and the approved points and pocket money show up on the kid's screen.

- **Kids:** Android app (APK).
- **Parent:** the same app as a web app. On an iPhone, open it in Safari and choose Share → Add to Home Screen. Works on Android too.
- **Sync:** Firebase (free plan), so every phone sees the same data.
- Everything is configurable in the app (Parent → Settings): children, sets, chores, points per chore, how often per week, money per point, currency, the Sunday hour, and the parent PIN.

## How it works

| | |
|---|---|
| Week | Monday to Sunday. Each child has one set of chores per week. |
| Sets | On first start each child enters their name and picks a set (A or B). **The set stays theirs every week.** A parent can change it in Settings, or turn on weekly swapping there. |
| Ticking | A child ticks the day a chore was done. Future days can't be ticked. |
| Points | A chore earns its points only when it's **fully done** for the week: daily chores 7/7, "2× a week" chores 2/2, and so on. The child sees the running total. |
| Extra jobs | Optional chores marked "Extra job" in Settings. Their points are added on top of the set's maximum (so 22 / 21 is possible), and the week counts as fully done without them. |
| Send to parent | Unlocks on **Sunday from 18:00** (configurable). A week that wasn't sent can still be sent later. |
| Parent review | If everything is done, the parent checks and taps Approve. If not, the parent sets the points for each chore (from 0 to its maximum) and can add a note or send the week back to fix. |
| After approval | The child sees the approved points, the money for the week, the total earned and what is still **to be paid**. The parent taps "Mark paid" after paying. |

## Default chores (from the family's paper cards, v6)

1 point = 2 PLN. Each set has 7 chores worth 21 points (42 PLN) a week. "As needed" chores (the kitchen trash) are ticked each time; they count as done once ticked at least once that week, and the parent can still adjust the points at review. A daily chore can earn full points before 7/7 ("Full points from" in Settings); the dishwasher and the laundry do from 5 days.

### Set A: Ground floor + plants

| Chore | Details | How often | Points |
|---|---|---|---|
| Vacuum the living room | | 1× a week | 1 |
| Take out the kitchen trash | Mixed, paper, plastic, glass, bio | As needed | 5 |
| Clean the ground-floor bathroom | Sink, mirror, floor, toilet, empty the bin | 1× a week | 4 |
| Unload the dishwasher | Full points from 5 days | Every day | 5 |
| Vacuum and mop the tiled floor | Hallway and kitchen | 2× a week | 4 |
| Water the plants in the whole house | | 1× a week | 1 |
| Tidy up your own room | Vacuum, put clothes away in the wardrobe, take dishes back, empty the bin | 1× a week | 1 |
| **Total** | | | **21** |

Extra job (optional, on top of the 21): take out the recycling from the 1st floor, 1× a week, 1 point. It also stays a regular chore in Set B; each child who ticks it gets the point.

### Set B: 1st and 2nd floor

| Chore | Details | How often | Points |
|---|---|---|---|
| Vacuum the 1st floor | Hallway, bathroom, walk-in closet | 1× a week | 2 |
| Vacuum the 2nd floor | Hallway, bathroom, parents' bedroom | 1× a week | 3 |
| Clean the 1st-floor bathroom | Floor, mirror, sinks, toilet, bidet, shower, empty the bin | 1× a week | 6 |
| Clean the 2nd-floor bathroom | Floor, mirror, bathtub, toilet, empty the bin | 1× a week | 4 |
| Unpack the laundry bag | Onto the table in the walk-in closet; full points from 5 days | Every day | 4 |
| Take out the recycling from the 1st floor | | 1× a week | 1 |
| Tidy up your own room | Vacuum, put clothes away in the wardrobe, take dishes back, empty the bin | 1× a week | 1 |
| **Total** | | | **21** |

These defaults live in [`src/domain/defaults.ts`](src/domain/defaults.ts) and are copied into the family's settings on first start. After that, change them in the app. More sets (for example a separate list for a younger child) can be added in Settings; by default every child keeps the same set every week.

## Setup (about 15 minutes, once)

### 1. Firebase project (free)

1. Go to <https://console.firebase.google.com> and create a project (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**
3. **Build → Firestore Database → Create database** (any location in Europe, production mode).
4. In Firestore open the **Rules** tab, paste the contents of [`firestore.rules`](firestore.rules), and click Publish. Each family account can then read and write only its own data.
5. **Project settings (gear icon) → General → Your apps → Web (`</>`)**, register an app (no hosting needed) and keep the `firebaseConfig` values open.
6. **Authentication → Settings → Authorized domains → Add domain:** `<your-github-username>.github.io`.

### 2. GitHub settings

1. Put the values from `firebaseConfig` into [`.env.production`](.env.production) (they are not secret: Firebase web keys ship inside the app, and the security rules protect the data). This repository already has its family's values.
2. **Settings → Pages → Source: GitHub Actions.** (On a free GitHub plan, Pages needs a public repository.)
3. Push a change, or in **Actions** run both workflows ("Web app" and "Android app") with "Run workflow".

### 3. Phones

- **Parent (iPhone):** open `https://<your-github-username>.github.io/<repo-name>/` in Safari → Share → **Add to Home Screen**. Open it, tap "First time? Create a family account", choose an email and password. Then the kids type their names and each picks Set A or Set B (it stays theirs), and you set the parent PIN.
- **Kids (Android):** on each phone open `https://github.com/<owner>/<repo-name>/releases/latest/download/chore-points.apk`, download it and allow installing from the browser when asked. Sign in with the **same family account**, then tap the child's name. (If the repository is private, download the APK on a computer while signed in to GitHub and copy it to the phones.)
- The web app updates itself: after a new version is published it reloads on its own (not while a parent is in Settings or reviewing a week, so nothing typed is lost).
- To update the app on Android later, install the newer APK from the same link over the old one; data is kept.

The parent screens are behind the PIN. The kids' phones stay on their own profile; "Switch" goes back to the profile list.

## Development

```bash
npm install
npm run dev      # without a .env.local this runs in demo mode (data stays in the browser)
npm test         # rules: scoring, rotation, Sunday unlock, totals
npm run build
```

`npm run dev` uses the Firebase project from `.env.production` only for builds; for a local dev server against Firebase, copy `.env.example` to `.env.local` and fill it in.

Android (needs Android Studio / Android SDK): `npm run android:sync`, then open the `android` folder in Android Studio.

### Structure

```
src/domain/   types, default chores, rules (week, points, rotation) + tests
src/data/     storage: Firebase, or localStorage demo mode
src/ui/       screens: sign-in, setup, child week, parent overview/review/settings
android/      Capacitor Android project
```

### Data model (Firestore)

- `families/{uid}`: `{ settings }` (children, sets, tasks, money per point, rotation, PIN hash)
- `families/{uid}/weeks/{weekMonday}_{childId}`: the ticks for one child's week, its status (`open` → `submitted` → `approved`), the approved points and money, and whether it was paid.

## Ideas for later

- Push notification to the parent when a week is sent.
- More bonus jobs agreed with a parent (washing windows, the car…).
- Daily basic duties without points (making the bed, tidying up).

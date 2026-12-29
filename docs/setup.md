# Setup (about 15 minutes, once)

## 1. Firebase project (free)

1. Go to <https://console.firebase.google.com> and create a project (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable.**
3. **Build → Firestore Database → Create database** (any location in Europe, production mode).
4. In Firestore open the **Rules** tab, paste the contents of [`firestore.rules`](../firestore.rules), and click Publish. Each family account can then read and write only its own data.
5. **Project settings (gear icon) → General → Your apps → Web (`</>`)**, register an app (no hosting needed) and keep the `firebaseConfig` values open.
6. **Authentication → Settings → Authorized domains → Add domain:** `<your-github-username>.github.io`.

## 2. GitHub settings

1. Put the values from `firebaseConfig` into [`.env.production`](../.env.production) (they are not secret: Firebase web keys ship inside the app, and the security rules protect the data). This repository already has its family's values.
2. **Settings → Pages → Source: GitHub Actions.** (On a free GitHub plan, Pages needs a public repository.)
3. Push a change, or in **Actions** run the "Web app" workflow with "Run workflow".

## 3. Phones

- **Parent (iPhone):** open `https://<your-github-username>.github.io/<repo-name>/` in Safari → Share → **Add to Home Screen**. Open it, tap "First time? Create a family account", choose an email and password. Then the kids type their names and each picks Set A or Set B (it stays theirs), and you set the parent PIN.
- **Kids:** open the same address in the phone's browser, sign in with the **same family account**, then tap the child's name.
- The web app updates itself: after a new version is published it reloads on its own (not while a parent is in Settings or reviewing a week, so nothing typed is lost).

The parent screens are behind the PIN. The kids' phones stay on their own profile; "Switch" goes back to the profile list.

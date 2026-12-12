# GitHub and hosting — do this after the site opens locally

## Check your computer first

In the VS Code terminal:

```sh
node --version
npm --version
git --version
```

Keep existing installations if Node is version 24 or newer and Git responds. VS Code is already installed if you are reading this there. No MySQL, XAMPP, separate SQLite installation, React setup, or Live Server is needed for this project.

If missing, get Node from https://nodejs.org/en/download and Git from https://git-scm.com/downloads. Close and reopen VS Code after installing.

## Update the existing GitHub repository

The UI refresh patch targets `main` at commit `25b1543` (after the merged souvenir workflows). Save `Albichide_UI_Refresh.patch` to Downloads. In the VS Code PowerShell terminal for your existing clone, begin with a clean working tree:

```powershell
git status
git switch main
git pull --ff-only
git switch -c ui/albichide-refresh
git apply --check "$env:USERPROFILE\Downloads\Albichide_UI_Refresh.patch"
```

If the check succeeds, apply and verify the patch:

```powershell
git apply "$env:USERPROFILE\Downloads\Albichide_UI_Refresh.patch"
npm run verify-install
npm run check
npm test
git add -A
git commit -m "Refresh Albichide guest and staff UI"
git push -u origin ui/albichide-refresh
```

Open a pull request into `main`. If the patch check reports conflicts, keep your team's newer edits and review the overlapping files before applying the update. In a separate folder, you can also run the complete ZIP without changing your existing clone or database.

## Publish from VS Code

1. Open the project folder.
2. Select **Source Control** on the left, then **Initialize Repository** if shown.
3. Stage the project files, enter `Initial resort management system`, and commit.
4. Choose **Publish to GitHub**, sign in, and choose the visibility you want for the source. Keep access restricted if you intend to share only with group members.
5. On GitHub, open the repository’s **Settings → Collaborators** and invite your groupmates.

The `.gitignore` excludes the database, passwords in `.env`, dependencies, and hosting state. Review the staged files before publishing. Share the repository URL with your groupmates; do not send the live database or passwords through Git.

If Git asks for your identity, use your own name and GitHub email, configured for this project:

```sh
git config user.name "Your Name"
git config user.email "your-email@example.com"
```

## Work together

Each groupmate clones the repository using **Git: Clone** in VS Code. Everyone needs Node 24 or newer, then runs `npm start` in their clone.

Local clones have separate databases. Git push/pull shares the source code, not guest records. Once the resort is hosted, everybody using that hosted URL shares the hosted database.

Before starting a module:

```sh
git switch main
git pull
git switch -c feature/restaurant
```

After editing:

```sh
npm test
git add .
git commit -m "Add restaurant module"
git push -u origin feature/restaurant
```

Open a pull request on GitHub and have a teammate review it before merging. Give each teammate their own module files; coordinate changes to `app.js`, `domain.js`, and `server.mjs` to reduce conflicts. Do not use force push to resolve routine conflicts.

## Deploy the complete app on Railway

1. Sign in at https://railway.com and choose **New Project → Deploy from GitHub repo**.
2. Select the repository. The included `Dockerfile` runs Node 24 and the server.
3. Add a persistent volume mounted at **`/app/data`**.
4. Set `NODE_ENV=production`, `DATA_DIR=/app/data` and `RAILWAY_RUN_UID=0`. The UID setting lets this image write to the mounted volume. Railway supplies `PORT`.
5. Generate the service's public domain. Set `APP_ORIGIN` to the exact HTTPS origin without a trailing slash. On a new database, set a private `OWNER_SETUP_CODE` of 20–200 characters. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"` and keep it in Railway variables.
6. Deploy. Open the domain and create the first administrator with the setup code. Existing databases with an enabled administrator can sign in without the code.
7. Enter reception details, local directions, deposit instructions and cancellation terms in **Resort settings**. Review room rates and add department-specific staff.

Use one server replica with the SQLite volume. The running server creates the database as soon as it starts. When Railway has `DATA_DIR=/app/data` and a volume at `/app/data`, accounts, products and bookings share that persistent database. Local and hosted copies have separate data.

### Back up and test recovery

The app makes a SQLite snapshot after startup and every 24 hours while the service runs, retaining seven snapshots on the volume. In **Resort settings**, **Download database backup** makes a fresh snapshot. Keep a copy off Railway in a private location. The backup includes user records and password hashes.

From your local project, restore to an unused folder and run a separate server:

```powershell
node scripts/restore-backup.mjs "C:/path/to/albichide-backup.sqlite" "./restore-check"
$env:DATA_DIR = "./restore-check"
$env:PORT = "3001"
npm start
```

Open http://localhost:3001, sign in and confirm the expected account, reservation and stock counts. The restore verifies database integrity and clears existing sessions and email links. It refuses to overwrite a database. Stop the review server and close that PowerShell terminal to clear its environment overrides. For production recovery, rehearse on a separate service or volume before replacing live storage.

### Enable email delivery

Set `RESEND_API_KEY`, `MAIL_FROM` (a verified sender at your Resend domain), and the deployed HTTPS `APP_ORIGIN`. Admins, employees and guests can confirm their address using **Account → Verify email** and request a reset using **Forgot password?** on the sign-in page. Test both booking confirmation and the reminder for an arrival tomorrow in Philippine time. Timely reminders require the service to be running.

### Live rehearsal

1. On a phone, open the public resort, open **Souvenir Shop**, choose a room, and book a test stay. Verify that checkout dates, 50% deposit, and payment instructions are correct.
2. On a staff computer, verify the test reference, check in, post an outlet charge, settle the balance, check out and open the receipt preview. Use a test booking and dummy references on a rehearsal deployment.
3. Redeploy without changing the volume. Confirm the same account can log in and the booking, receipt, and stock still appear. Download a backup and repeat the restore check.

Railway’s official Free plan currently supplies limited monthly usage credit; the introductory trial and ongoing free tier have different limits. Staying free depends on actual usage. Review https://docs.railway.com/pricing/free-plan and https://docs.railway.com/volumes/reference before deployment.

## Why not deploy this folder straight to Vercel?

The website now includes a long-running Node server and a persistent SQLite database. Static frontend deployment would leave accounts and booking APIs unavailable. A Vercel version requires a hosted database and adapted backend deployment; it is not accomplished by uploading only `public/`.

Official references:

- GitHub: https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
- Railway volumes: https://docs.railway.com/volumes/reference
- Vercel builds: https://vercel.com/docs/builds

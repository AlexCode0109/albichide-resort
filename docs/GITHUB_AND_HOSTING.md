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

## Publish from VS Code

1. Open the project folder.
2. Select **Source Control** on the left, then **Initialize Repository** if shown.
3. Stage the project files, enter `Initial resort management system`, and commit.
4. Choose **Publish to GitHub**, sign in, and choose a private repository named `albichide-resort`.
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
4. Set environment variables: `NODE_ENV=production`, `DATA_DIR=/app/data`, `RAILWAY_RUN_UID=0`. The last setting follows Railway’s documented fix for writing to a mounted volume from this image. Railway supplies `PORT`; do not hard-code a public port.
5. Generate the service’s public domain. Set `APP_ORIGIN` to that exact `https://...` origin, without a trailing slash, and redeploy.
6. Open the website and create the first admin before sharing the URL with guests.
7. Add reception/payment policies, review room rates, and create staff accounts.

Keep one server replica when using this SQLite volume. A database saved only to the container filesystem can disappear during deployment. Back up the persistent database consistently; do not copy just the main SQLite file while WAL writes are active. Stop the server for a manual backup, or use SQLite’s supported backup facilities.

Railway’s official Free plan currently supplies limited monthly usage credit; the introductory trial and ongoing free tier have different limits. Staying free depends on actual usage. Review https://docs.railway.com/pricing/free-plan and https://docs.railway.com/volumes/reference before deployment.

## Why not deploy this folder straight to Vercel?

The website now includes a long-running Node server and a persistent SQLite database. Static frontend deployment would leave accounts and booking APIs unavailable. A Vercel version requires a hosted database and adapted backend deployment; it is not accomplished by uploading only `public/`.

Official references:

- GitHub: https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github
- Railway volumes: https://docs.railway.com/volumes/reference
- Vercel builds: https://vercel.com/docs/builds

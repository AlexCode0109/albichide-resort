# Start here — Albichide v1.8.0 UI refresh

Your Node.js **v24.13.0** works. No additional packages or database installation are needed.

## Updating the website you already have

1. In the terminal running the old website, press **Ctrl+C**. Leave the old folder in place as a backup.
2. Extract the **entire** downloaded ZIP into a new folder. Open its inner `albichide-resort` folder in VS Code.
3. To keep existing accounts and reservations, copy the **`data`** folder from the old project into this new project. If you created **`.env`**, copy that too. Copy data only while the old server is stopped; include everything inside the data folder.
4. Open **Terminal → New Terminal** and run **`npm run verify-install`**. It should report **v1.8.0** and that every release file matches.
5. Run **`npm start`**. The terminal must show **Albichide v1.8.0** and the path of this newly extracted folder.
6. Open **http://localhost:3000** and press **Ctrl+F5** once.

You can also double-click **`START_RESORT.cmd`** on Windows to start the server from this exact folder. Keep that window open while using the website. If the port is already in use, stop the old server first.

The redesigned guest homepage opens with **“Slow days by the pool.”**, a photo gallery, sticky booking controls and room photos. Guests use **My stays** for their reservations. Administrators and employees use **View resort** from their workspace.

If you already have the GitHub checkout, apply the companion patch from the [GitHub guide](docs/GITHUB_AND_HOSTING.md). The patch preserves Git history and the merged outlet work.

## What changed in this UI refresh

- Refined the guest homepage, room search, booking forms, sign-in and account pages.
- Improved the daily dashboard, mobile reservation lists, housekeeping filters, reports, themes and navigation.
- Use **Restaurant** in the public navigation to browse the photo menu or open its location on the resort map.
- Add confirmed bathroom details, room views, toiletries and other amenities in **Rooms → Manage** as an administrator.
- See [UI refresh notes](docs/UI_REFRESH.md) for the testing and module boundaries.

## First run with no existing database

1. Open the extracted project folder in VS Code and run **`node --version`**.
2. If it is version 24 or newer, run **`npm start`**.
3. Open **http://localhost:3000** and create the first account. It becomes the administrator.
4. In **Resort settings**, enter payment instructions, contact information, and cancellation terms.
5. Review room prices in **Rooms**, then create employee accounts in **Team & access**.

There are no preset credentials, guest accounts, reservations, or payments. The initial room catalogue needs the administrator’s review.

If PowerShell blocks `npm.ps1`, use **`npm.cmd start`** or **`npm.cmd run verify-install`**. No execution-policy change is needed.

Do not open `index.html` directly or use Live Server. Accounts and shared records need the Node server.

After this works locally, follow **`docs/GITHUB_AND_HOSTING.md`** for group collaboration and hosting. The UI patch targets GitHub main at commit `25b1543` after the merged souvenir workflow. Live deployment checks use your Railway service.

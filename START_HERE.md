# Start here — Albichide v1.8.0

Your Node.js **v24.13.0** works. No additional packages or database installation are needed.

## Updating the website you already have

1. In the terminal running the old website, press **Ctrl+C**. Leave the old folder in place as a backup.
2. Extract the **entire** `Albichide_Resort_v1.8.0.zip` into a new folder. Open its inner `albichide-resort` folder in VS Code.
3. To keep existing accounts and reservations, copy the **`data`** folder from the old project into this new project. If you created **`.env`**, copy that too. Copy data only while the old server is stopped; include everything inside the data folder.
4. Open **Terminal → New Terminal** and run **`npm run verify-install`**. It should report **v1.8.0** and that every release file matches.
5. Run **`npm start`**. The terminal must show **Albichide v1.8.0** and the path of this newly extracted folder.
6. Open **http://localhost:3000** and press **Ctrl+F5** once.

You can also double-click **`START_RESORT.cmd`** on Windows to start the server from this exact folder. Keep that window open while using the website. If the port is already in use, stop the old server first.

The guest homepage has an ivory/forest/sage/brass theme, a Resort map button, a compact top navigation bar, all four room types, an Air-conditioned/Non air-conditioned selector, and the heading **“Welcome to Albichide. Stay, swim, and unwind.”** Guests have no workspace sidebar. Admins/employees use **View resort** in their workspace header to open it.

PR #1 and its souvenir catalogue are included. If you already have the GitHub checkout, use the update patch from the hosting guide so you keep your Git history and can open a pull request.

## What changed

- The guest menu includes **Souvenir Shop**. Select **View photos & details** for larger room photos, layout and inclusions.
- Explore the swimming pool and facilities. Set your actual location and directions in **Resort settings**.
- The staff workspace adds booking edits, group bookings, a calendar, split bills, outlet stock and sales, maintenance tickets and date-filtered reports.
- The Railway guide covers the volume, the owner setup code, email settings and backup recovery.

## First run with no existing database

1. Open the extracted project folder in VS Code and run **`node --version`**.
2. If it is version 24 or newer, run **`npm start`**.
3. Open **http://localhost:3000** and create the first account. It becomes the administrator.
4. In **Resort settings**, enter payment instructions, contact information, and cancellation terms.
5. Review room prices in **Rooms**, then create employee accounts in **Team & access**.

There are no preset credentials, guest accounts, reservations, or payments. The initial room catalogue needs the administrator’s review.

If PowerShell blocks `npm.ps1`, use **`npm.cmd start`** or **`npm.cmd run verify-install`**. No execution-policy change is needed.

Do not open `index.html` directly or use Live Server. Accounts and shared records need the Node server.

After this works locally, follow **`docs/GITHUB_AND_HOSTING.md`** for group collaboration and hosting. The update patch targets GitHub main after merged PR #1. Live deployment checks use your Railway service.

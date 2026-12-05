# Start here — Albichide v1.7.1

Your Node.js **v24.13.0** works. No additional packages or database installation are needed.

## Updating the website you already have

1. In the terminal running the old website, press **Ctrl+C**. Leave the old folder in place as a backup.
2. Extract the **entire** `Albichide_Resort_v1.7.1.zip` into a new folder. Open its inner `albichide-resort` folder in VS Code.
3. To keep existing accounts and reservations, copy the **`data`** folder from the old project into this new project. If you created **`.env`**, copy that too. Copy data only while the old server is stopped; include everything inside the data folder.
4. Open **Terminal → New Terminal** and run **`npm run verify-install`**. It should report **v1.7.1** and that every release file matches.
5. Run **`npm start`**. The terminal must show **Albichide v1.7.1** and the path of this newly extracted folder.
6. Open **http://localhost:3000** and press **Ctrl+F5** once.

You can also double-click **`START_RESORT.cmd`** on Windows to start the server from this exact folder. Keep that window open while using the website. If the port is already in use, stop the old server first.

The guest homepage has an ivory/forest/sage/brass theme, a Resort map button, a compact top navigation bar, all four room types, an Air-conditioned/Non air-conditioned selector, and the heading **“Welcome to Albichide. Stay, swim, and unwind.”** Guests have no workspace sidebar. Admins/employees use **View resort** in their workspace header to open it.

Your own source changes and your groupmates’ modules are not automatically merged. Keep the old folder and bring those changes over with Git after the new version works.

## What changed

- Dropdown options, selection and focus are easier to read in light and dark mode. The resort map and opening photos show guests and staff in shared spaces.

- The resort opens with the updated pool photo. Three dots let you switch to the double room or reception. Use the pause button to stop the slideshow. Each photo blends into the warm alabaster or forest background.
- The air-conditioned and non air-conditioned selector slides and the room details fade into view. The availability summary leaves out party size.
- Select a room wing or facility in **Resort map** to see an illustrative photo preview.
- An empty installation opens the first-admin setup screen. Once setup is complete, visitors can browse rooms, then sign in to reserve.

## First run with no existing database

1. Open the extracted project folder in VS Code and run **`node --version`**.
2. If it is version 24 or newer, run **`npm start`**.
3. Open **http://localhost:3000** and create the first account. It becomes the administrator.
4. In **Resort settings**, enter payment instructions, contact information, and cancellation terms.
5. Review room prices in **Rooms**, then create employee accounts in **Team & access**.

There are no preset credentials, guest accounts, reservations, or payments. The initial room catalogue needs the administrator’s review.

If PowerShell blocks `npm.ps1`, use **`npm.cmd start`** or **`npm.cmd run verify-install`**. No execution-policy change is needed.

Do not open `index.html` directly or use Live Server. Accounts and shared records need the Node server.

After this works locally, follow **`docs/GITHUB_AND_HOSTING.md`** for group collaboration and hosting. This download has not been uploaded to a GitHub account or deployed.

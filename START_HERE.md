# Start here — Albichide v1.8.7

Your Node.js **v24.13.0** works. No additional packages or database installation are needed.

## Updating the website you already have

1. In the terminal running the old website, press **Ctrl+C**. Leave the old folder in place as a backup.
2. Extract **Albichide-Resort-Full-Website-v1.8.7.zip** into a new folder. Open its inner `albichide-resort-v1.8.7` folder in VS Code.
3. To keep existing accounts and reservations, copy the **`data`** folder from the old project into this new project. If you created **`.env`**, copy that too. Copy data only while the old server is stopped; include everything inside the data folder.
4. Open **Terminal → New Terminal** and run **`npm run verify-install`**. It should report **v1.8.7** and that every release file matches.
5. Run **`npm start`**. The terminal must show **Albichide v1.8.7** and the path of this newly extracted folder.
6. Open **http://localhost:3000** and press **Ctrl+F5** once.

You can also double-click **`START_RESORT.cmd`** on Windows to start the server from this exact folder. Keep that window open while using the website. If the port is already in use, stop the old server first.

On the guest homepage, open **Sign in** to check for **Show password** and **Forgot password?**. If the site opens to first-time setup, create the administrator account or use your existing data folder first. The opening garden and slide-three pool photos are updated for desktop and phone. Slide three shows Andrea holding a coconut in both layouts.

## What changed in this release

- Search results show matching rooms first with estimated room totals for the selected dates.
- My stays includes upcoming dining and deposit details. Mobile users can choose destinations directly above the map.
- Staff have a phone agenda, compact stock and sales controls, grouped dining requests and task-specific billing and housekeeping actions.

- Guests can request a table from **Restaurant**. Restaurant staff review requests and assign tables in their workspace.

- The homepage photos rotate every six seconds. Using an arrow or swiping starts a new six-second interval.
- With **All categories** selected, each available room shows **Air-conditioned** or **No A/C** beside its name.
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

For GitHub updates, work from a Git clone. See [GitHub and hosting](docs/GITHUB_AND_HOSTING.md) for branches, pull requests and Railway deployment.

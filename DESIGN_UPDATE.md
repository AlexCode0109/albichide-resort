# Albichide v1.8.0 — resort details and staff workflows

This is the complete updated project. Use **START_HERE.md** to keep existing accounts and reservations.

## What changed in v1.8.0

- Public souvenir navigation opens the catalogue with PR #1's product photos and descriptions. Guests can browse before signing in.
- All four room types have a two-photo gallery with the original image, a wider concept view, bed layout, capacity, and inclusions.
- The resort introduces its pool and shared spaces, with a configurable location and directions link.
- Staff can preview stay changes, book groups, split bills, track shared outlet stock and sales, and attach a photo to a maintenance ticket.
- Reports have date filters, daily totals, CSV and a print/save PDF view. The hosting guide covers owner setup, email configuration and backup recovery.

## What changed in v1.7.1

- Guest count, room, payment, housekeeping and team selectors share themed option colors, a visible selected row and keyboard focus. Supported browsers show a rounded menu with room around each row. Other browsers use their native menu with matching text and background colors.
- The pool and common-area images show guests and staff in everyday resort scenes. The room photos still show each room type and bed arrangement.
- An offset frame gives the opening photos dimension, while raised room cards and a separate booking surface make the page easier to scan. The room cards take inspiration from the photo-led accommodation section on the [NUSTAR hotel website](https://visit.nustar.ph/nustar-hotel/).

## What changed in v1.7.0

- The opening starts with the original pool photo, then shows the double room and reception. The photos slide and fade into the page while the welcome heading stays in place.
- Three dots let guests go straight to any photo. Choosing a photo pauses autoplay. The play button resumes it, and the left and right arrow keys work when a dot has focus.
- The page starts with autoplay off if reduced motion is enabled. Photos change without animation under that setting.
- Room thumbnails have more height while check-in, check-out, and guest count stay together in the sticky booking bar.

## What changed in v1.6.1

The resort’s pool photo fades toward the headline on desktop and along its top edge on phones. The welcome message slides in briefly from the left each time you enter the resort page. Reduced-motion settings turn off the animation.

## What changed in v1.6.0

- Light mode uses warm alabaster (#FAF9F6) for broad surfaces and white on elevated cards and dialogs.
- The pool photo is larger and sits beside the headline on desktop. The extra sentence below the headline was removed. The booking fields have space around their dividers, and room availability omits party size.
- The room comfort selector slides and room details fade while photos stay in place. Reduced-motion settings turn off the motion.
- The sign-in image fades into the form surface on desktop and into the page below on phones.
- The interactive floor plan has room wings and garden paths, with a photo beside the selected location on desktop and below the layout on phones.
- Public browsing opens after first-admin setup. Visitors can then view rooms and the map, and sign in to reserve.

## Guest experience

- The resort is now **Albichide**, with welcoming copy and a warm ivory, forest, sage, and brass palette. Both light and dark modes remain available.
- Increasing the guest count automatically chooses an available room that fits, keeping the selected air-conditioning category. A room that still fits stays selected, including when the guest count decreases.
- If the current room type cannot fit the group or is sold out, matching tries the smallest available suitable room, then its price and room number. It never switches comfort category silently.
- Manual room-type filters still remain blank when nothing fits. Unavailable or unverified rooms cannot be reserved.
- Family bookings for five add a visible mattress and show its cost. Automatically added bedding is removed when no longer required; choices the user deliberately changed are preserved.
- Optional bedding and requests are in an expandable section. The stay total and 50% deposit remain visible before reserving.
- **Resort map** opens an interactive illustrated layout with room wings, pool, reception, restaurant, bar, and souvenir shop. It is labeled as illustrative, not to scale.

## Staff experience

- Front desk has **All activity**, **Arrivals today**, **Departures due**, and **Stayovers** filters. Departures due includes overdue in-house guests.
- Rooms has **Housekeeping** and **Maintenance** filters. The housekeeping queue orders rooms by their earliest confirmed arrival.
- Clear headings describe the task: Guest reservations, Arrivals & departures, Rooms & housekeeping, Payments & receipts.
- Reservation-search text is centered. Empty search results explain how to try again.
- Switching between the workspace and resort has a gentle 240ms entrance, without an overlay or waiting step. Reduced-motion preferences disable it.

## Design review

Ivory separates room photos from the canvas, forest supports navigation, sage softens secondary surfaces, and brass identifies primary actions. Thumbnails have subtle borders and 10px rounded corners. Statuses retain their written labels and contrasting semantic colors.

Cloud-browser review covered guest and employee views, automatic Single → Double → Family → Group changes, a saved five-person Family booking, theme changes preserving notes, quick filters, housekeeping updates, the map, portal transitions, centered search text, and a 390px embedded phone layout. Key light/dark color pairs were checked numerically. Physical phones, native Windows, and an operating-system reduced-motion toggle were not tested here.

## Verification and scope

89 automated checks cover business rules, APIs, account boundaries, availability, room matching, prices, deposits, charges, payments, checkout, navigation, front-desk grouping, and cleaning priorities. The final ZIP is verified from a fresh extraction.

No review accounts, reservations, payments, or database are included. Outlet stock/POS screens remain your teammates’ work. See **docs/FEATURE_REVIEW.md** for the full quality-of-life checklist and future work. Online payment processing, actual Crystal Reports, GitHub publishing, and deployment are still separate integrations.

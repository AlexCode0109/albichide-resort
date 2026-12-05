# Resort navigation and motion

## Selected section

The public header uses `aria-current="location"` on exactly one resort section link. Account pages use `aria-current="page"` for My stays or Payments.

`public/js/navigation.js` handles the public fragments independently of the application’s data rendering. Clicking a resort section link preserves the search form and records browser history. Back/Forward and directly opened fragments restore the requested section. Sticky header and booking-bar heights are measured for scrolling offsets.

On compact desktop screens the room grid and contact footer can share the viewport. A clicked link stays selected until the user scrolls with a wheel, touch, or scrolling key. Manual scrolling then selects the section in view; the top of the page selects The resort. Background data refreshes do not trigger another scroll or replay the hero entrance.

## Motion

`public/motion.css` contains original styles inspired by these public pattern references:

- [Hover.css](https://ianlunn.github.io/Hover/): an underline growing from the center, a restrained button lift, and photo zoom.
- [Animate.css](https://animate.style/): the idea of short fade/slide entrances and respecting reduced-motion preferences.

Neither library is copied, bundled, fetched from a CDN, or required by this project. There is no extra package to install.

The underline takes 220ms, button transitions 180ms, photo zoom 450ms, and dialog entry 180ms. Hover-only lifts and zoom are limited to precise pointing devices. Keyboard focus is visible without hover, and disabled buttons do not lift.

The opening slideshow moves between three locally bundled photos every seven seconds. Photo transitions take 780ms and combine a short sideways movement with a fade. The timer pauses when the gallery scrolls out of view, the tab is hidden, or the pointer hovers over the gallery. Selecting a dot stops autoplay until the guest presses Play. The left and right arrow keys switch photos while a dot has focus.

`prefers-reduced-motion: reduce` disables animations, transitions, image/card movement, and smooth scrolling. Navigation selects instant scrolling and the photo slideshow starts with autoplay off. These branches and the CSS were inspected. The browser review used its default motion setting.

## Workspace and resort switching

Changing between the staff workspace and guest resort adds a 240ms fade/5px entrance to the page content. The header and sticky booking controls are not transformed. There is no transition overlay, artificial wait, or delayed navigation. Refreshing data or typing in the reservation search does not replay this portal animation. Reduced-motion handling disables it.

## Review coverage

Automated checks cover fragment mapping, one active header link, account-tab selection, scroll thresholds, short-page top selection, and footer boundaries. Browser checks cover Contact/Rooms clicks, keyboard Enter, browser Back, preserved guest count, manual upward scrolling, light/dark themes, and a 390px embedded phone layout.

Booking, account permissions, deposits, room availability, payments, and checkout also have server/domain regression checks. See **RELEASE_CHECK.md** for scope and remaining integrations.

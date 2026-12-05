// Positions match the illustrative floor plan below and use its 620 × 530 grid.
export const MAP_PLACES = [
  { id: "single", name: "Single", sub: "101–102", x: 24, y: 45, w: 154, h: 78, photo: "single.jpg", alt: "A room with one single bed", detail: "Rooms 101–102 · One guest per room." },
  { id: "double", name: "Double", sub: "201–204", x: 24, y: 136, w: 154, h: 78, photo: "double.jpg", alt: "A room with a double bed and warm timber finishes", detail: "Rooms 201–204 · Up to two guests per room." },
  { id: "family", name: "Family", sub: "301–303", x: 24, y: 227, w: 154, h: 78, photo: "family.jpg", alt: "A wood-paneled room with two beds", detail: "Rooms 301–303 · Up to five guests. A fifth guest needs an extra mattress or bed." },
  { id: "group", name: "Group", sub: "401–403", x: 24, y: 318, w: 154, h: 78, photo: "company.jpg", alt: "A group room with several beds", detail: "Rooms 401–403 · Shared rooms for up to twelve guests." },
  { id: "pool", name: "Pool", sub: "Garden courtyard", x: 241, y: 157, w: 164, h: 99, photo: "pool.jpg", alt: "Two guests chatting by a turquoise pool in the garden", detail: "The swimming pool sits in the garden courtyard. Ask reception about pool hours." },
  { id: "restaurant", name: "Restaurant", sub: "Dining", x: 446, y: 67, w: 150, h: 92, photo: "map-restaurant.jpg", alt: "Two guests enjoying lunch in a garden-facing dining room", detail: "The restaurant overlooks the garden courtyard. Ask reception about dining hours." },
  { id: "bar", name: "Bar", sub: "Refreshments", x: 446, y: 176, w: 150, h: 92, photo: "map-bar.jpg", alt: "Two guests chatting on woven stools at the poolside bar", detail: "The bar is beside the pool. Ask the team about opening hours and room charges." },
  { id: "shop", name: "Souvenirs", sub: "Resort shop", x: 446, y: 312, w: 150, h: 83, photo: "map-shop.jpg", alt: "A guest browsing a woven souvenir beside a shop attendant", detail: "The souvenir shop is just off the reception path." },
  { id: "reception", name: "Reception", sub: "Lobby", x: 208, y: 405, w: 210, h: 81, photo: "map-reception.jpg", alt: "A receptionist greeting a guest at an open-air lobby desk", detail: "Start here for check-in, check-out, and help during your stay." },
];

export function renderMapPreview(place, animate = false) {
  return `<div class="map-place-preview${animate ? " preview-entering" : ""}">
    <img src="assets/${place.photo}" alt="${place.alt}" width="1000" height="700" fetchpriority="low">
    <div class="map-place-copy"><h3>${place.name}</h3><p>${place.detail}</p></div>
  </div>`;
}

export function renderResortMap() {
  return `<div class="resort-guide">
    <p class="muted map-instructions">Choose a room wing or facility to see a photo.</p>
    <div class="map-layout">
      <div class="resort-map" role="group" aria-label="Illustrative resort layout">
        <svg viewBox="0 0 620 530" aria-hidden="true" focusable="false">
          <defs><pattern id="map-tile" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 0H24V24" fill="none" stroke="currentColor" stroke-opacity=".1" stroke-width="1"/></pattern></defs>
          <rect x="2" y="2" width="616" height="526" rx="18" class="map-garden"/>
          <path d="M312 519v-97m0-47c-30 0-61-12-87-40V115c18-37 41-54 84-54h69c30 0 53 20 53 49v225c-28 32-61 40-93 40H195m8-291H168m35 92H168m35 92H168m35 92H168m253-248h41m-41 111h41m-41 130h41m-53 89h67" class="map-path"/>
          <path class="map-building" d="M17 38h168v365H17zM440 60h163v215H440zM440 305h163v98H440zM200 398h226v95H200z"/>
          <path class="map-building-lines" d="M17 130h168M17 221h168M17 312h168M440 168h163M48 38v365M200 464h226"/>
          <path class="map-deck" d="M256 104h115c29 0 44 23 44 50v119c0 37-27 69-64 69h-66c-39 0-64-28-64-64V153c0-24 11-49 35-49Z"/>
          <path fill="url(#map-tile)" d="M256 104h115c29 0 44 23 44 50v119c0 37-27 69-64 69h-66c-39 0-64-28-64-64V153c0-24 11-49 35-49Z"/>
          <path class="map-water" d="M273 124h76c29 0 49 19 49 44v34c0 16-17 29-17 50 0 19 15 32 3 49-12 16-28 24-52 24h-40c-30 0-56-19-56-49v-97c0-34 14-55 37-55Z"/>
          <path class="map-ripple" d="M254 279q13-7 26 0t26 0m30 18q12-7 24 0m-34-152q13-7 26 0t26 0M257 253q13-6 26 0"/>
          <g class="map-trees"><circle cx="212" cy="29" r="13"/><circle cx="250" cy="36" r="21"/><circle cx="391" cy="29" r="18"/><circle cx="430" cy="44" r="12"/><circle cx="573" cy="34" r="16"/><circle cx="475" cy="288" r="12"/><circle cx="540" cy="290" r="17"/><circle cx="586" cy="286" r="12"/><circle cx="465" cy="467" r="19"/><circle cx="541" cy="449" r="28"/><circle cx="582" cy="481" r="17"/><circle cx="72" cy="451" r="27"/><circle cx="116" cy="482" r="19"/><circle cx="172" cy="448" r="23"/><circle cx="252" cy="363" r="16"/><circle cx="397" cy="360" r="17"/></g>
          <path class="map-entry" d="M298 510h28m-22 6h16"/>
        </svg>
        ${MAP_PLACES.map(place => `<button type="button" class="map-place${place.id === "pool" ? " map-pool" : ""}" data-action="map-place" data-id="${place.id}" aria-pressed="${place.id === "pool"}" aria-label="${place.name}${/\d/.test(place.sub) ? ` rooms ${place.sub}` : ""}" style="left:${100 * place.x / 620}%;top:${100 * place.y / 530}%;width:${100 * place.w / 620}%;height:${100 * place.h / 530}%"><strong>${place.name}</strong><small>${place.sub}</small></button>`).join("")}
      </div>
      <aside id="map-place-detail" class="map-place-detail" aria-live="polite">${renderMapPreview(MAP_PLACES.find(place => place.id === "pool"))}</aside>
    </div>
    <p class="map-disclaimer">Illustrative layout, not to scale. Preview images show examples of rooms and facilities.</p>
  </div>`;
}

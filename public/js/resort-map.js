import { ROOM_CATEGORIES } from "./editorial.js";
import { roomPhotoFile } from "./resort-extras.js";
import { OUTLETS } from "./workflows.js";
import { photoSize, photoSources } from "./photos.js";

export const MAP_PLACES = [
  { id: "reception", name: "Reception", sub: "Lobby", x: 50, y: 76, photo: "map-reception.jpg", alt: "Two receptionists greet guests at the open-air lobby desk", detail: "Check in, check out, or ask the team for help with your stay." },
  { id: "pool", name: "Pool", sub: "Pool deck", x: 50, y: 38, photo: "pool.jpg", alt: "Friends enjoying a sunny afternoon by the pool", detail: "Follow the path from reception to the pool and shaded loungers." },
  { id: "restaurant", name: "Restaurant", sub: "Dining", x: 84, y: 22, outlet: "restaurant", alt: "Guests dining at timber tables in a warmly lit resort restaurant", detail: "Browse the menu and ask the restaurant team about dining hours." },
  { id: "bar", name: "Bar", sub: "Refreshments", x: 84, y: 45, outlet: "bar", alt: "A bartender prepares drinks at the curved wooden poolside bar", detail: "Collect your drinks beside the pool. Pay in cash or charge them to your checked-in room." },
  { id: "shop", name: "Souvenir Shop", sub: "Resort shop", x: 87, y: 68, outlet: "souvenir", alt: "Shoppers browse colorful mugs and woven keepsakes", detail: "Browse keepsakes and locally inspired gifts near the reception path." },
  { id: "single", name: "Single", sub: "101–102", x: 15, y: 14, room: "single", detail: "One single bed for one guest." },
  { id: "double", name: "Double", sub: "201–204", x: 15, y: 32, room: "double", detail: "One double bed for up to two guests." },
  { id: "family", name: "Family", sub: "301–303", x: 14, y: 50, room: "family", detail: "Two double beds sleep four. Add an extra mattress or bed for a fifth guest." },
  { id: "group", name: "Multi-bed", sub: "401–403", x: 13, y: 69, room: "company", detail: "Shared rooms with individual beds for up to twelve guests." },
];

// Each x/y pair is a percentage of the uncropped coastal illustration.
export function renderMapPreview(place, { category = ROOM_CATEGORIES[0], animate = false } = {}) {
  const photo = place.room ? roomPhotoFile(place.room, category) : place.photo || OUTLETS[place.outlet].photo;
  const { width, height } = photoSize("assets/" + photo);
  const alt = place.room
    ? `${place.name} room illustration with ${category === ROOM_CATEGORIES[0] ? "wall-mounted air conditioning" : "a ceiling fan"}`
    : place.alt;
  return `<div class="map-place-preview${animate ? " preview-entering" : ""}">
    <img src="assets/${photo}"${photoSources("assets/" + photo, "(max-width: 760px) 92vw, 460px")} alt="${alt}" width="${width}" height="${height}" decoding="async">
    <div class="map-place-copy">
      <p class="map-place-category">${place.room ? `Rooms ${place.sub}` : place.sub}</p>
      <h3>${place.name}</h3><p class="map-place-description">${place.detail}</p>
      ${place.room ? `<div class="map-cooling" role="group" aria-label="Room cooling in illustration">
        ${ROOM_CATEGORIES.map((choice, i) => `<button type="button" data-action="map-cooling" data-id="${choice}" data-place="${place.id}" aria-pressed="${category === choice}">${i ? "Fan" : "Air-conditioned"}</button>`).join("")}
      </div>` : ""}
      ${place.outlet ? `<button type="button" class="btn secondary" data-action="browse-outlet" data-id="${place.outlet}">${place.outlet === "restaurant" ? "Browse menu" : place.outlet === "bar" ? "Browse bar menu" : "Browse shop"}</button>` : ""}
    </div>
  </div>`;
}

export function renderResortMap(initialPlace = "pool", category = ROOM_CATEGORIES[0]) {
  const selected = MAP_PLACES.find(place => place.id === initialPlace) || MAP_PLACES.find(place => place.id === "pool");
  return `<div class="resort-guide">
    <p class="muted map-instructions">Select a location to see photos and details.</p>
    <label class="place-picker">Destination<select id="place-picker">${MAP_PLACES.map(p =>
      `<option value="${p.id}" ${p === selected ? "selected" : ""}>${p.name}${p.room ? " · " + p.sub : ""}</option>`).join("")}</select></label>
    <div class="map-layout">
      <figure class="map-figure">
        <div class="resort-map" role="group" aria-label="Illustrative resort layout">
          <img class="map-landscape" src="assets/grounds.webp" width="1536" height="1024" alt="">
          ${MAP_PLACES.map(place => `<button type="button" class="map-place" data-action="map-place" data-id="${place.id}" aria-pressed="${place === selected}" aria-controls="map-place-detail" aria-label="${place.room ? `${place.name} rooms ${place.sub}` : place.name}" style="--map-x:${place.x}%;top:${place.y}%">${place.name}</button>`).join("")}
        </div>
        <figcaption class="map-disclaimer">Illustrative layout, not to scale.</figcaption>
      </figure>
      <aside id="map-place-detail" class="map-place-detail" aria-live="polite">${renderMapPreview(selected, { category })}</aside>
    </div>
  </div>`;
}

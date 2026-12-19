import { money, ROOM_AMENITIES } from "./domain.js";
import { OUTLETS } from "./workflows.js";
import { souvenirPhotos } from "./souvenir-shop.js";
import { photoSources } from "./photos.js";

export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function roomPhotoFile(image, category) {
  if (category === "Air-conditioned") return `room-views/${image}-ac.jpg`;
  if (category === "Non air-conditioned") return `room-views/${image}-fan.jpg`;
  return `${image}.jpg`;
}

export function galleryMarkup(style, room, category = room?.category) {
  const photo = roomPhotoFile(style.image, category);
  const hasCoolingPhoto = photo.startsWith("room-views/");
  const cooling = category === "Non air-conditioned" ? "Without air conditioning" : category;
  return `<div class="room-profile">
    <div class="room-album${hasCoolingPhoto ? " room-album-variant" : ""}">
      ${hasCoolingPhoto
        ? `<figure>
            <img src="assets/${photo}"${photoSources("assets/" + photo, "(max-width: 680px) 92vw, 540px")} alt="Illustration of ${escapeHtml(style.name.toLowerCase())} with ${category === "Air-conditioned" ? "wall-mounted air conditioning" : "a ceiling fan"} and an open bathroom doorway" width="1104" height="672" decoding="async">
            <figcaption>Generated illustration of the room style and cooling. Check the listed amenities for this room.</figcaption>
          </figure>`
        : `<figure><img src="assets/${style.image}-wide.jpg" alt="${escapeHtml(style.name)} with air conditioning" width="880" height="536" decoding="async"><figcaption>Air-conditioned</figcaption></figure>
          <figure><img src="assets/${style.image}.jpg" alt="${escapeHtml(style.layout)}" width="880" height="536" decoding="async"><figcaption>Fan-cooled</figcaption></figure>`}
    </div>
    <section class="album-details" aria-label="Accommodation details">
      ${room ? `<p class="room-profile-name">${escapeHtml(room.name)} · Room ${escapeHtml(room.id)}</p>` : ""}
      <p>${escapeHtml(style.description)}</p>
      <dl class="room-details-list">
        <div><dt>Sleeping arrangement</dt><dd>${escapeHtml(style.layout)}</dd></div>
        <div><dt>Guest capacity</dt><dd>${room ? `Up to ${room.capacity} guest${room.capacity === 1 ? "" : "s"}` : style.capacity}</dd></div>
        ${cooling ? `<div><dt>Room cooling</dt><dd>${escapeHtml(cooling)}</dd></div>` : ""}
        ${room ? `<div><dt>Nightly rate</dt><dd>${money(room.rate)}</dd></div>` : ""}
        ${ROOM_AMENITIES.map(({ key, label }) => `<div><dt>${label}</dt><dd>${room?.amenities?.[key]
          ? escapeHtml(room.amenities[key])
          : '<span class="muted">Confirm with reception</span>'}</dd></div>`).join("")}
        <div><dt>Included in room rate</dt><dd>Your selected accommodation and its standard beds.</dd></div>
      </dl>
      <p class="room-amenity-note">Extra bedding, mattresses and beds are priced when you book.</p>
      ${hasCoolingPhoto ? "" : '<small class="muted">Illustrative room photos. Ask reception for the exact room configuration.</small>'}
    </section>
  </div>`;
}

export function experiencesMarkup({ location = "", directions = "" } = {}) {
  const cards = [
    { name: "Pool & garden", photo: "pool.jpg", copy: "Spend the afternoon by the outdoor pool, with garden paths and shaded loungers nearby.", map: "pool" },
    { name: "Garden dining", photo: OUTLETS.restaurant.photo, copy: "Browse the restaurant menu before your visit.", outlet: "restaurant" },
    { name: "Poolside Bar", photo: OUTLETS.bar.photo, copy: "Choose a drink and pick it up at the bar within 30 minutes.", outlet: "bar" },
    { name: "Souvenir Shop", photo: OUTLETS.souvenir.photo, copy: "Browse woven keepsakes and gifts at the resort shop.", outlet: "souvenir" },
  ];
  return `<section class="resort-experiences" id="resort-experiences" aria-labelledby="experiences-title">
    <div class="experiences-heading"><p class="eyebrow">AROUND THE RESORT</p><h2 id="experiences-title">Welcome to Albichide.</h2></div>
    <div class="experience-grid">${cards.map(card => `<article class="experience-card">
      <button class="experience-photo" type="button" aria-label="Open ${card.name}" data-action="${card.outlet ? "browse-outlet" : "resort-map"}" data-id="${card.outlet || card.map}">
      <img src="assets/${card.photo}"${photoSources("assets/" + card.photo, "(max-width: 680px) 92vw, (max-width: 1800px) 32vw, 550px")} alt="${card.name}" loading="lazy" width="1536" height="1024" decoding="async"></button>
      <div><h3>${card.name}</h3><p>${card.copy}</p>
      <button type="button" class="btn secondary" data-action="${card.outlet ? "browse-outlet" : "resort-map"}" data-id="${card.outlet || card.map}">${card.outlet ? `View ${card.outlet === "souvenir" ? "Souvenir Shop" : card.outlet === "bar" ? "bar menu" : "restaurant"}` : "Explore the resort map"}</button></div>
    </article>`).join("")}</div>
    <div class="visit-note"><div><h3>Getting here</h3><p>${location ? escapeHtml(location) : "Contact reception for directions and arrival information."}</p></div>
      ${/^https:\/\//i.test(directions) ? `<a class="btn secondary" href="${escapeHtml(directions)}" target="_blank" rel="noopener noreferrer">Open directions</a>` : `<button class="btn secondary" type="button" data-action="guest-help">Contact reception</button>`}
    </div>
  </section>`;
}

export function publicOutletMarkup(id, products, options = {}) {
  const outlet = OUTLETS[id];
  const intro = id === "souvenir" ? "Browse keepsakes before your visit. Purchase at the shop during your stay."
    : id === "bar" ? "Browse drinks and light refreshments served beside the pool. Order at the bar or charge to your checked-in room."
    : "Browse what’s available. Order in person during your stay.";
  const ownOrders = id === "souvenir" ? (options.orders || []) : [];
  const isGuest = options.user?.role === "Guest";
  return `<div class="public-outlet-hero"><img src="assets/${outlet.photo}"${photoSources("assets/" + outlet.photo, "(max-width: 950px) 90vw, 850px")} alt="${escapeHtml(outlet.name)}" width="1536" height="1024" decoding="async"><p>${intro}</p></div>
    ${products.length ? `<div class="public-product-grid">${products.map(product => {
      const photos = souvenirPhotos(product);
      const status = product.status || (product.available ? "Available" : "Unavailable");
      return `<article class="public-product">
        ${photos.length ? `<div class="public-product-gallery" data-souvenir-gallery="0">
          ${photos.map((photo, index) => `<img class="${index ? "gallery-slide" : "gallery-slide active"}" src="${escapeHtml(photo)}" alt="${escapeHtml(product.name)}" loading="lazy" width="500" height="400" decoding="async">`).join("")}
          ${photos.length > 1 ? `<div class="gallery-controls"><button type="button" data-action="souvenir-slide" data-souvenir-slide="-1" data-id="${escapeHtml(product.id)}" aria-label="Previous photo">‹</button><span>More photos · ${photos.length}</span><button type="button" data-action="souvenir-slide" data-souvenir-slide="1" data-id="${escapeHtml(product.id)}" aria-label="Next photo">›</button></div>` : ""}
        </div>` : ""}
        <div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description)}</p>
        <strong>${money(product.price)}</strong> <span class="product-status ${product.available ? "available" : "unavailable"}">${escapeHtml(status)}${typeof product.stock === "number" ? ` · ${product.stock} in stock` : ""}</span>
        ${id === "souvenir" && product.available && (!options.user || isGuest) ? `<div class="public-product-actions">
          ${isGuest ? `<button type="button" class="btn secondary" data-action="souvenir-add-cart" data-id="${escapeHtml(product.id)}">Add to cart</button>
          <button type="button" class="btn primary" data-action="souvenir-reserve" data-id="${escapeHtml(product.id)}">Reserve · full room charge</button>` : `<a class="btn primary" href="#signin">Sign in to order</a>`}
        </div>` : ""}</div></article>`;
    }).join("")}</div>` : '<p class="notice">Ask reception for what’s available today.</p>'}
    ${ownOrders.length ? `<section class="souvenir-purchases"><h3>Your souvenir purchases</h3>${ownOrders.slice().reverse().map(order =>
      `<div class="souvenir-purchase"><div><strong>${escapeHtml(order.status)}</strong><span>${escapeHtml(order.mode)} · ${money(order.amount)}</span></div><p>${order.items.map(item => `${escapeHtml(item.name)} × ${item.quantity}`).join(", ")}</p>${order.reservedUntil ? `<small>Reservation held until ${escapeHtml(new Date(order.reservedUntil).toLocaleString())}</small>` : ""}</div>`).join("")}</section>` : ""}`;
}

import { money } from "./domain.js";
import { OUTLETS } from "./workflows.js";
import { souvenirPhotos } from "./souvenir-shop.js";

export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function galleryMarkup(style, room) {
  return `<div class="room-album">
    <figure><img src="assets/${style.image}-wide.jpg" alt="${escapeHtml(style.name)} shown from the entrance" width="1300" height="867"><figcaption>Wide view</figcaption></figure>
    <figure><img src="assets/${style.image}.jpg" alt="${escapeHtml(style.layout)}" width="1000" height="667"><figcaption>Bed layout</figcaption></figure>
  </div>
  <section class="album-details">
    <p>${escapeHtml(style.description)}</p>
    <dl class="room-details-list">
      <div><dt>Sleeping arrangement</dt><dd>${escapeHtml(style.layout)}</dd></div>
      <div><dt>Guest capacity</dt><dd>${room ? `Up to ${room.capacity} guest${room.capacity === 1 ? "" : "s"}` : style.capacity}</dd></div>
      ${room ? `<div><dt>Room comfort</dt><dd>${escapeHtml(room.category)}</dd></div><div><dt>Nightly rate for ${escapeHtml(room.name)}</dt><dd>${money(room.rate)}</dd></div>` : ""}
      <div><dt>Included in room rate</dt><dd>Your selected accommodation and its standard beds.</dd></div>
      <div><dt>Optional extras</dt><dd>Extra bedding, mattresses and beds are priced when you book. Confirm pool hours and other inclusions with reception.</dd></div>
    </dl>
    <small class="muted">Illustrative room photos. Ask reception for the exact room configuration.</small>
  </section>`;
}

export function experiencesMarkup({ location = "", directions = "" } = {}) {
  const cards = [
    { name: "Pool & garden", photo: "pool.jpg", copy: "Spend the afternoon by the outdoor pool, with garden paths and shaded loungers nearby.", map: "pool" },
    { name: "Garden dining", photo: "map-restaurant.jpg", copy: "Explore the restaurant and poolside bar during your stay.", outlet: "restaurant" },
    { name: "Souvenir Shop", photo: "map-shop.jpg", copy: "Take a little of Albichide home. See what’s available at the resort shop.", outlet: "souvenir" },
  ];
  return `<section class="resort-experiences" id="resort-experiences" aria-labelledby="experiences-title">
    <div class="experiences-heading"><p class="eyebrow">AROUND THE RESORT</p><h2 id="experiences-title">Make a day of your stay.</h2></div>
    <div class="experience-grid">${cards.map(card => `<article class="experience-card">
      <img src="assets/${card.photo}" alt="" loading="lazy" width="800" height="530">
      <div><h3>${card.name}</h3><p>${card.copy}</p>
      <button type="button" class="btn secondary" data-action="${card.outlet ? "browse-outlet" : "resort-map"}" ${card.outlet ? `data-id="${card.outlet}"` : ""}>${card.outlet ? `View ${card.name === "Souvenir Shop" ? card.name : "restaurant"}` : "Explore the resort map"}</button></div>
    </article>`).join("")}</div>
    <div class="visit-note"><div><h3>Getting here</h3><p>${location ? escapeHtml(location) : "Contact reception for directions and arrival information."}</p></div>
      ${/^https:\/\//i.test(directions) ? `<a class="btn secondary" href="${escapeHtml(directions)}" target="_blank" rel="noopener noreferrer">Open directions</a>` : `<button class="btn secondary" type="button" data-action="guest-help">Contact reception</button>`}
    </div>
  </section>`;
}

export function publicOutletMarkup(id, products, options = {}) {
  const outlet = OUTLETS[id];
  const intro = id === "souvenir" ? "Browse keepsakes before your visit. Purchase at the shop during your stay."
    : "Browse what’s available. Order in person during your stay.";
  const ownOrders = id === "souvenir" ? (options.orders || []) : [];
  return `<div class="public-outlet-hero"><img src="assets/${outlet.photo}" alt="" width="1200" height="800"><p>${intro}</p></div>
    ${products.length ? `<div class="public-product-grid">${products.map(product => {
      const photos = product.images?.length ? souvenirPhotos(product) : souvenirPhotos(product);
      const status = product.status || (product.available ? "Available" : "Unavailable");
      return `<article class="public-product">
        ${photos.length ? `<div class="public-product-gallery" data-souvenir-gallery="0">
          ${photos.map((photo, index) => `<img class="${index ? "gallery-slide" : "gallery-slide active"}" src="${escapeHtml(photo)}" alt="${escapeHtml(product.name)}" loading="lazy" width="500" height="400">`).join("")}
          ${photos.length > 1 ? `<div class="gallery-controls"><button type="button" data-souvenir-slide="-1" data-id="${escapeHtml(product.id)}" aria-label="Previous photo">‹</button><span>More photos · ${photos.length}</span><button type="button" data-souvenir-slide="1" data-id="${escapeHtml(product.id)}" aria-label="Next photo">›</button></div>` : ""}
        </div>` : ""}
        <div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description)}</p>
        <strong>${money(product.price)}</strong> <span class="product-status ${product.available ? "available" : "unavailable"}">${escapeHtml(status)}${typeof product.stock === "number" ? ` · ${product.stock} in stock` : ""}</span>
        ${id === "souvenir" && product.available ? `<div class="public-product-actions">
          ${options.user ? `<button type="button" class="btn secondary" data-action="souvenir-add-cart" data-id="${escapeHtml(product.id)}">Add to cart</button>
          <button type="button" class="btn primary" data-action="souvenir-reserve" data-id="${escapeHtml(product.id)}">Reserve · full room charge</button>` : `<a class="btn primary" href="#signin">Sign in to order</a>`}
        </div>` : ""}</div></article>`;
    }).join("")}</div>` : '<p class="notice">Ask reception for what’s available today.</p>'}
    ${ownOrders.length ? `<section class="souvenir-purchases"><h3>Your souvenir purchases</h3>${ownOrders.slice().reverse().map(order =>
      `<div class="souvenir-purchase"><div><strong>${escapeHtml(order.status)}</strong><span>${escapeHtml(order.mode)} · ${money(order.amount)}</span></div><p>${order.items.map(item => `${escapeHtml(item.name)} × ${item.quantity}`).join(", ")}</p>${order.reservedUntil ? `<small>Reservation held until ${escapeHtml(new Date(order.reservedUntil).toLocaleString())}</small>` : ""}</div>`).join("")}</section>` : ""}`;
}

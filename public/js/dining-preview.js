// Read-only selection from the restaurant team's resort.html.
// A published catalogue always takes priority over this sample.
import { money } from "./domain.js";
import { escapeHtml as escape } from "./resort-extras.js";
import { OUTLETS } from "./workflows.js";
import { photoSources } from "./photos.js";

export const sampleMenu = [
  {"name": "Truffle Wild Mushroom Velouté", "category": "Starters", "servingLabel": "Good for 1 person", "desc": "Roasted forest mushrooms, herb oil, toasted sourdough soldiers.", "price": 320, "pax": 1, "photo": "assets/menu/mushroom-veloute.jpg"},
  {"name": "Crispy Calamari & Sea Salt Aioli", "category": "Starters", "servingLabel": "Good for 2 persons", "desc": "Lightly dusted local squid rings with calamansi-garlic aioli.", "price": 460, "pax": 2, "photo": "assets/menu/crispy-calamari.jpg"},
  {"name": "Herb-Crusted Pan-Seared Salmon", "category": "Mains", "servingLabel": "Good for 1 person", "desc": "Served over lemon-butter quinoa, charred asparagus, and caper jus.", "price": 680, "pax": 1, "photo": "assets/menu/herb-crusted-salmon.jpg"},
  {"name": "Slow-Braised Beef Caldereta", "category": "Mains", "servingLabel": "Good for 2 persons", "desc": "Tender beef short ribs in heirloom tomato-olive stew with steamed jasmine rice.", "price": 890, "pax": 2, "photo": "assets/menu/beef-caldereta.jpg"},
  {"name": "Chargrilled Chicken Inasal Duo", "category": "Seafood & Grill", "servingLabel": "Good for 2 persons", "desc": "Two quarter legs glazed in lemongrass-annatto oil with garlic rice and atchara.", "price": 720, "pax": 2, "photo": "assets/menu/chicken-inasal.jpg"},
  {"name": "Albichide Coastal Seafood Boodle", "category": "Sharing Platters", "servingLabel": "Good for 4–6 persons", "desc": "Grilled tiger prawns, stuffed squid, blue marlin belly, ensaladang mangga, and garlic rice.", "price": 2250, "pax": 5, "photo": "assets/menu/seafood-boodle.jpg"},
  {"name": "Crispy Pata & Pinakbet Feast", "category": "Sharing Platters", "servingLabel": "Good for 3–4 persons", "desc": "Golden crackled pork knuckle paired with sautéed garden vegetables and spiced vinegar.", "price": 1650, "pax": 4, "photo": "assets/menu/crispy-pata.jpg"},
  {"name": "Garlic Butter Tiger Prawns", "category": "Seafood & Grill", "servingLabel": "Good for 2–3 persons", "desc": "Fresh catch sautéed in roasted garlic, white wine, and garden parsley.", "price": 980, "pax": 3, "photo": "assets/menu/garlic-butter-prawns.jpg"},
  {"name": "Botanical Mango Panna Cotta", "category": "Desserts", "servingLabel": "Good for 1 person", "desc": "Silky vanilla bean cream topped with Zambales ripe mango compote and mint.", "price": 240, "pax": 1, "photo": "assets/menu/mango-panna-cotta.jpg"},
  {"name": "Artisanal Halo-Halo Tower", "category": "Desserts", "servingLabel": "Good for 2 persons", "desc": "Shaved milk ice, house ube halaya, leche flan, macapuno, and crispy pinipig.", "price": 420, "pax": 2, "photo": "assets/menu/halo-halo.jpg"},
  {"name": "Calamansi Lemongrass Cooler", "category": "Beverages", "servingLabel": "Good for 1 person", "desc": "Freshly pressed calamansi, steeped garden lemongrass, and wild honey.", "price": 150, "pax": 1, "photo": "assets/menu/calamansi-cooler.jpg"},
  {"name": "Canopy Sunset Sangria Pitcher", "category": "Beverages", "servingLabel": "Good for 3–4 persons", "desc": "Chilled red wine infused with tropical citrus, spiced rum, and crisp apples.", "price": 780, "pax": 4, "photo": "assets/menu/sangria.jpg"},
];

function restaurantDishes(products) {
  if (!products.length) return sampleMenu;
  return products.map(product => {
    const sample = sampleMenu.find(item => item.name.toLowerCase() === product.name.trim().toLowerCase());
    const photo = product.images?.find(path => /^assets\/[^\s]+$/.test(path));
    return {
      name: product.name,
      desc: product.description,
      category: product.category || "Menu",
      price: product.price,
      available: product.available,
      photo: photo || sample?.photo,
      illustrative: !photo && Boolean(sample?.photo),
    };
  });
}

export function diningPreview(products = [], { canBook = true, signedIn = false } = {}) {
  const sample = products.length === 0;
  const dishes = restaurantDishes(products);
  const categories = [...new Set(dishes.map(item => item.category))];
  return `<div class="menu-sample">
    <div class="dining-intro">
      <img src="assets/${OUTLETS.restaurant.photo}"${photoSources("assets/" + OUTLETS.restaurant.photo, "(max-width: 650px) 92vw, 550px")} alt="Guests dine under strings of lanterns beside the sea" width="1536" height="1024" decoding="async">
      <div class="dining-intro-copy">
        <h3>Garden dining</h3>
        <p>${sample
          ? "Sample menu with illustrative dish photos. Ask the restaurant team about today’s dishes and prices."
          : "Browse the restaurant’s published dishes. Order in person during your stay."}</p>
        <div class="dining-menu-actions">
          ${canBook ? '<button class="btn primary" type="button" data-action="dining-book">Reserve a table</button>' : ""}
          ${canBook && signedIn ? '<button class="btn secondary" type="button" data-action="dining-list">My table bookings</button>' : ""}
          <button class="btn secondary" type="button" data-action="resort-map" data-id="restaurant">Find on resort map</button>
        </div>
      </div>
    </div>
    <div class="menu-filter">
      <label>Search dishes<input type="search" name="dish" placeholder="Dish or ingredient" aria-controls="dish-list"></label>
      <label>Category<select name="category" aria-controls="dish-list"><option value="">All dishes</option>
        ${categories.map(name => `<option>${escape(name)}</option>`).join("")}
      </select></label>
      ${sample
        ? `<label>Serving size<select name="portion" aria-controls="dish-list"><option value="">All portions</option>
          <option value="1">Solo</option><option value="2">For two</option>
          <option value="3">Sharing (3–4)</option><option value="5">Group (5+)</option>
        </select></label>`
        : `<label>Availability<select name="availability" aria-controls="dish-list">
          <option value="">All dishes</option><option value="available">Available today</option>
        </select></label>`}
    </div>
    <div class="menu-results-heading">
      <p role="status" class="menu-count">${dishCount(dishes.length)}</p>
      <button type="button" class="menu-clear" hidden>Clear filters</button>
    </div>
    <ul id="dish-list" class="dish-grid">${dishes.map(item => `<li class="dish-card">
      ${item.photo ? `<img src="${escape(item.photo)}"${sample || item.illustrative ? photoSources(item.photo, "(max-width: 365px) 90vw, (max-width: 700px) 44vw, 320px") : ""} alt="${escape(item.name)}${sample || item.illustrative ? " (illustration)" : ""}" width="1536" height="1024" loading="lazy" decoding="async">` : ""}
      <div class="dish-body">
        <p class="dish-category">${escape(item.category)}${item.servingLabel ? ` · ${escape(item.servingLabel)}` : ""}</p>
        <div class="dish-title"><h3>${escape(item.name)}</h3><span class="dish-price">${money(item.price).replace(/\.00$/, "")}</span></div>
        ${item.desc ? `<p class="dish-desc">${escape(item.desc)}</p>` : ""}
        ${sample ? "" : `<span class="dish-availability${item.available ? "" : " dish-unavailable"}">${item.available ? "Available" : "Unavailable"}</span>`}
      </div>
    </li>`).join("")}</ul>
    <p class="dining-assistance">Ask the restaurant team about opening hours, table availability and dietary requests.</p>
  </div>`;
}

function dishCount(count) {
  return `${count} dish${count === 1 ? "" : "es"}`;
}

export function matchesDish(item, { search = "", category = "", size = 0, availableOnly = false } = {}) {
  const portion = item.pax >= 5 ? 5 : item.pax >= 3 ? 3 : item.pax;
  const text = [item.name, item.desc, item.category, item.servingLabel].join(" ").toLowerCase();
  return (!category || item.category === category) && (!Number(size) || portion === Number(size)) &&
    (!availableOnly || item.available) && text.includes(search.trim().toLowerCase());
}

export function bindDiningFilters(container, products = []) {
  const dishes = restaurantDishes(products);
  const search = container.querySelector("[name=dish]");
  const category = container.querySelector("[name=category]");
  const portion = container.querySelector("[name=portion]");
  const availability = container.querySelector("[name=availability]");
  const status = container.querySelector(".menu-count");
  const clear = container.querySelector(".menu-clear");
  const rows = [...container.querySelectorAll(".dish-card")];

  function filterDishes() {
    const criteria = {
      search: search.value,
      category: category.value,
      size: portion?.value,
      availableOnly: availability?.value === "available",
    };
    let count = 0;
    rows.forEach((row, index) => {
      row.hidden = !matchesDish(dishes[index], criteria);
      if (!row.hidden) count++;
    });
    status.textContent = count ? dishCount(count) : "No dishes match your filters.";
    clear.hidden = !(criteria.search || criteria.category || criteria.size || criteria.availableOnly);
  }

  container.querySelector(".menu-filter").addEventListener("input", filterDishes);
  clear.addEventListener("click", () => {
    search.value = "";
    category.value = "";
    if (portion) portion.value = "";
    if (availability) availability.value = "";
    filterDishes();
    search.focus();
  });
}

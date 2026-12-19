// Adapted from the bar team's Coastline menu, search, sorting and cart.
import { slide } from "./motion.js";
import { money, round } from "./domain.js";
import { escapeHtml as e } from "./resort-extras.js";

const pickup = order => new Date(order.expiresAt).toLocaleTimeString("en-PH", {
  hour:"numeric", minute:"2-digit", timeZone:"Asia/Manila"
});
const summary = order => `<div class="bar-ticket">
  <strong>#${e(order.id.slice(0,8).toUpperCase())} · ${e(order.status)}</strong>
  <p>${order.items.map(i => `${i.quantity} × ${e(i.name)}`).join(" · ")}</p>
  <p>${money(order.amount)} · ${order.reservationId ? "Room bill · " + e(order.reservationId) : "Cash at pickup"}</p>
  ${order.status === "Pending" ? `<p>Collect by ${pickup(order)} (Philippine time)${order.ageCheck ? " · Bring photo ID" : ""}</p>` : ""}
</div>`;

export function barQueue(orders = []) {
  const waiting = orders.filter(o => o.status === "Pending");
  return `<section class="card bar-queue"><h3>Bar pickups · ${waiting.length}</h3>
    ${waiting.map(order => `<article><div><strong>${e(order.name)}</strong>${summary(order)}</div>
      <button class="btn primary" data-action="bar-review" data-id="${order.id}">Review pickup</button></article>`).join("") ||
    '<p class="muted">No pickups waiting.</p>'}</section>`;
}

export function barReview(order, staff) {
  return `<form id="bar-review" data-id="${order.id}" class="workflow-form">
    <p class="form-error" role="alert" hidden></p>${summary(order)}
    ${staff ? `${order.ageCheck ? '<label class="checkbox-line"><input type="checkbox" name="age"> I checked photo ID and verified age 18+</label>' : ""}
    <label class="checkbox-line"><input type="checkbox" name="payment"> ${order.reservationId ?
      "I verified the guest and room charge" : "I received " + money(order.amount) + " in cash"}</label>
    <button type="submit" value="Collected" class="btn primary">Complete pickup</button>` : ""}
    <button type="submit" value="Cancelled" class="btn secondary">Cancel pickup and release stock</button>
  </form>`;
}

export function openBar({products, guest, staff, stays, orders, modal, openModal, submit, signIn}) {
  const pending = orders.find(o => o.status === "Pending");
  const categories = [...new Set(products.map(p => p.category).filter(Boolean))];
  openModal("Poolside Bar", `<div class="bar-shop">
    ${orders.length ? `<section class="bar-history">${summary(pending || orders.at(-1))}
      ${pending ? `<button class="btn secondary" data-action="bar-review" data-id="${pending.id}">Manage pickup</button>` : ""}</section>` : ""}
    <div class="bar-menu">
      <div class="bar-hero"><div><h3>Find your refreshment</h3><p>Order here and collect at the poolside bar.</p></div></div>
      <div class="bar-tools"><input type="search" placeholder="Search drinks…" aria-label="Search drinks">
      <select aria-label="Sort drinks"><option value="featured">Featured</option><option value="price-low">Price · low to high</option><option value="price-high">Price · high to low</option><option value="name">Name · A to Z</option></select></div>
      <div class="bar-filters">${["All",...categories].map(c=>`<button type="button" data-category="${e(c)}" aria-pressed="${c==="All"}">${e(c==="All"?"All drinks":c)}</button>`).join("")}</div>
      <p class="bar-count" role="status"></p><div class="bar-grid"></div>
    </div>
    <section class="bar-cart" hidden>
      <button class="btn secondary" type="button" data-back>← Keep browsing</button>
      <div class="bar-lines"></div>
      <label>Payment<select class="bar-method"><option value="">Cash at pickup</option>
      ${stays.map(r=>`<option value="${e(r.id)}">Charge room ${e(r.roomId)} at pickup</option>`).join("")}</select></label>
      <label class="bar-age"><input type="checkbox"> I am 18 or older and will present photo ID at pickup.</label>
      <p class="muted">We’ll hold your drinks for 30 minutes. Payment is recorded at collection.</p>
      <p role="alert" class="bar-error"></p>
    </section>
    <div class="bar-dock" hidden><strong aria-live="polite"></strong><button class="btn primary" type="button"></button></div>
  </div>`,true);
  modal.classList.add("bar-dialog");
  const root = modal.querySelector(".bar-shop");
  const find = selector => root.querySelector(selector);
  const searchInput = find("[type=search]"), sortSelect = find(".bar-tools select");
  const cart = new Map();
  const dock = find(".bar-dock"), checkout = find(".bar-dock button");
  let activeCategory = "All", reviewing = false, requestId = crypto.randomUUID(), busy = false;
  const lines = () => products.filter(p=>cart.has(p.id));
  const stepper = p => `<div class="bar-step">
    <button data-delta="-1" data-id="${e(p.id)}" aria-label="Remove one ${e(p.name)}">−</button>
    <strong>${cart.get(p.id)}</strong>
    <button data-delta="1" data-id="${e(p.id)}" aria-label="Add one ${e(p.name)}" ${cart.get(p.id)>=Math.min(100,typeof p.stock==="number"?p.stock:100)?"disabled":""}>+</button></div>`;

  function renderProducts() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const visible = products.filter(product =>
      (activeCategory === "All" || product.category === activeCategory) &&
      `${product.name} ${product.category} ${product.description || ""}`.toLowerCase().includes(searchTerm));
    if (sortSelect.value === "price-low") visible.sort((a,b)=>a.price-b.price);
    if (sortSelect.value === "price-high") visible.sort((a,b)=>b.price-a.price);
    if (sortSelect.value === "name") visible.sort((a,b)=>a.name.localeCompare(b.name));
    find(".bar-count").textContent = visible.length ? `${visible.length} drink${visible.length===1?"":"s"} · Alcoholic drinks require ID at pickup.` : "No drinks found. Try another category or search.";
    find(".bar-grid").innerHTML = visible.map(p=>`<article>
      <img src="${e(p.images?.[0] || "assets/map-bar.jpg")}" alt="" loading="lazy">
      <div><small>${e(p.category)}</small><h3>${e(p.name)}</h3><p>${e(p.description)}</p>
      <strong>${money(p.price)}</strong>
      ${!p.available ? '<span class="bar-empty">Sold out</span>' : pending || staff ? "" : !guest ? '<button class="btn secondary" data-login>Sign in to order</button>' :
        cart.has(p.id) ? stepper(p) : `<button class="btn secondary" data-id="${e(p.id)}" data-delta="1">Add to cart</button>`}</div>
    </article>`).join("");
  }
  function renderCart() {
    const list = lines();
    const amount = round(list.reduce((sum,p)=>sum+p.price*cart.get(p.id),0));
    const count = [...cart.values()].reduce((a,b)=>a+b,0);
    if (!count) reviewing = false;
    find(".bar-menu").hidden = reviewing;
    find(".bar-cart").hidden = !reviewing;
    dock.hidden = !count;
    find(".bar-dock strong").textContent = `${count} drink${count===1?"":"s"} · ${money(amount)}`;
    checkout.textContent = reviewing ? "Place order" : "View cart";
    find(".bar-lines").innerHTML = list.map(p=>`<div><span>${e(p.name)}<br>${money(round(cart.get(p.id)*p.price))}</span>${stepper(p)}</div>`).join("");
    find(".bar-age").hidden = !list.some(p=>!["Mocktails","Non-Alcoholic"].includes(p.category));
  }
  root.addEventListener("error", event => {
    if (event.target.matches("img") && !event.target.src.endsWith("/map-bar.jpg")) event.target.src = "assets/map-bar.jpg";
  },true);
  searchInput.oninput = sortSelect.onchange = renderProducts;
  find(".bar-method").onchange = () => {
    requestId = crypto.randomUUID();
    find(".bar-error").textContent = "";
  };
  root.onclick = async event => {
    const b = event.target.closest("button");
    if (!b || busy) return;
    if (b.hasAttribute("data-login")) return signIn();
    if (b.hasAttribute("data-category")) {
      activeCategory = b.dataset.category;
      root.querySelectorAll("[data-category]").forEach(chip=>chip.setAttribute("aria-pressed",String(chip===b)));
      renderProducts();
    } else if (b.dataset.delta) {
      const id = b.dataset.id;
      const qty = (cart.get(id)||0) + Number(b.dataset.delta);
      if (qty>0) cart.set(id,qty); else cart.delete(id);
      requestId = crypto.randomUUID();
      find(".bar-error").textContent = "";
      renderProducts();
      renderCart();
      const target = [...find(reviewing?".bar-cart":".bar-menu").querySelectorAll("[data-delta]")].filter(el=>el.dataset.id===id && !el.disabled);
      slide(target[0]?.closest(".bar-step")?.querySelector("strong"),Number(b.dataset.delta));
      (target.find(el=>el.dataset.delta===b.dataset.delta)||target[0]||checkout).focus({preventScroll:true});
    } else if (b.hasAttribute("data-back") || (b===checkout && !reviewing)) {
      reviewing = b===checkout;
      find(".bar-error").textContent = "";
      renderCart();
      slide(find(reviewing ? ".bar-cart" : ".bar-menu"),reviewing ? 1 : -1);
      modal.scrollTop = 0;
      (reviewing ? find("[data-back]") : searchInput).focus({preventScroll:true});
    } else if (b===checkout) {
      if (!guest) return signIn();
      find(".bar-error").textContent = "";
      if (!find(".bar-age").hidden && !find(".bar-age input").checked) {
        find(".bar-error").textContent = "Confirm your age before placing this order.";
        find(".bar-age input").focus();
        return;
      }
      busy = checkout.disabled = true;
      try {
        const order = await submit({requestId, reservationId:find(".bar-method").value,
          adult:find(".bar-age input").checked,items:lines().map(p=>({id:p.id,price:p.price,quantity:cart.get(p.id)}))});
        if (root.isConnected && modal.open) openModal("Your bar pickup",summary(order) + '<button class="btn primary" data-action="close-modal">Done</button>');
      } catch (error) {
        find(".bar-error").textContent = error.message;
        find(".bar-error").scrollIntoView({block:"nearest"});
      } finally { busy = checkout.disabled = false; }
    }
  };
  renderProducts();
  renderCart();
}

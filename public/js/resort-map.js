import { ROOM_CATEGORIES } from "./editorial.js";
import { roomPhotoFile } from "./resort-extras.js";
import { OUTLETS } from "./workflows.js";
import { photoSources } from "./photos.js";

export const MAP_PLACES = [
  { id: "reception", name: "Reception", sub: "Lobby", x: 304, y: 487, w: 181, d: 91, h: 43, photo: "map-reception.jpg", alt: "Two receptionists greet a guest at an open-air lobby desk", detail: "Check in, check out, or ask the team for help with your stay." },
  { id: "pool", name: "Pool", sub: "Garden courtyard", x: 286, y: 185, w: 207, d: 199, h: 0, photo: "pool.jpg", alt: "A pool attendant brings towels to the loungers by the garden pool", detail: "Find the outdoor pool and shaded loungers in the garden courtyard." },
  { id: "restaurant", name: "Restaurant", sub: "Dining", x: 547, y: 83, w: 150, d: 109, h: 43, outlet: "restaurant", alt: "Guests dining at timber tables in a warmly lit resort restaurant", detail: "Browse the menu and ask the restaurant team about dining hours." },
  { id: "bar", name: "Bar", sub: "Refreshments", x: 555, y: 234, w: 122, d: 75, h: 25, outlet: "bar", alt: "Two guests chatting on woven stools at the poolside bar", detail: "Collect your drinks beside the pool. Pay in cash or charge them to your checked-in room." },
  { id: "shop", name: "Souvenir Shop", sub: "Resort shop", x: 544, y: 387, w: 131, d: 86, h: 32, outlet: "souvenir", alt: "A shop attendant helping a guest among bamboo shelves of woven goods", detail: "Browse keepsakes and locally inspired gifts near the reception path." },
  { id: "single", name: "Single", sub: "101–102", x: 70, y: 70, w: 145, d: 79, h: 26, room: "single", detail: "One single bed for one guest." },
  { id: "double", name: "Double", sub: "201–204", x: 70, y: 203, w: 158, d: 83, h: 28, room: "double", detail: "One double bed for up to two guests." },
  { id: "family", name: "Family", sub: "301–303", x: 70, y: 338, w: 158, d: 89, h: 29, room: "family", detail: "Two double beds sleep four. Add an extra mattress or bed for a fifth guest." },
  { id: "group", name: "Multi-bed", sub: "401–403", x: 70, y: 480, w: 182, d: 89, h: 35, room: "company", detail: "Shared rooms with individual beds for up to twelve guests." },
];

const MAP_WIDTH = 980;
const MAP_HEIGHT = 594;
const groundCorners = [[0, 0], [740, 0], [740, 625], [0, 625]];

// Project the site plan and the marker coordinates through the same viewpoint.
const project = ([x, y, z = 0]) => [332 + .83 * x - .50 * y, 47 + .32 * x + .47 * y - z];
const points = vertices => vertices.map(vertex => project(vertex).map(n => n.toFixed(1)).join(",")).join(" ");
const polygon = (vertices, fill, stroke = "none") =>
  `<polygon points="${points(vertices)}" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`;
const rect = (x, y, w, d, fill, stroke) => polygon([[x,y],[x+w,y],[x+w,y+d],[x,y+d]], fill, stroke);

const paths = [
  [[391,625],[391,440],[249,440],[249,115],[520,115],[520,440],[391,440]],
  [[249,118],[207,118]], [[249,252],[216,252]], [[249,379],[217,379]], [[249,440],[264,516],[224,516]],
  [[520,136],[582,136]], [[518,276],[570,276]], [[519,431],[567,431]], [[356,440],[356,354]],
];
const planted = [
  [30,25,14], [73,26,15], [117,23,13], [163,29,17], [212,38,17], [261,33,12], [313,37,17],
  [360,37,17], [404,49,13], [468,32,16], [510,29,12], [563,29,16], [629,37,15], [694,27,17],
  [26,105,18], [23,163,15], [34,208,17], [22,264,15], [35,313,18], [21,370,16],
  [29,426,17], [25,484,19], [36,544,17], [46,596,14], [101,598,17], [162,602,15], [209,595,13],
  [261,590,16], [296,611,14], [462,604,13], [518,570,15], [572,550,19], [621,584,18], [675,565,16], [701,595,13],
  [716,102,14], [719,167,17], [702,215,12], [719,284,17], [706,344,16], [718,389,14], [705,462,17], [711,514,15],
  [283,155,11], [334,155,14], [439,151,14], [481,147,11], [278,395,13], [323,407,12], [440,409,11],
  [481,402,15], [570,348,12], [608,351,17], [652,350,14], [264,475,12], [509,503,13],
];

function tree(x, y, size, palm) {
  const [px, py] = project([x, y]);
  return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${size / 14})">
    <ellipse cx="3" cy="0" rx="12" ry="5" fill="#40563c" opacity=".18"/>
    ${palm ? `<path d="M0 2q-3-9 0-22" stroke="#8d6a3b" stroke-width="3" fill="none"/>
      <path d="M0-20q-13-10-19 6 10-8 19-6q-12 0-13 15 7-12 13-15q-1-16 12-16-8 7-12 16q16-12 21 2-10-6-21-2q14 1 17 13-8-9-17-13Z" fill="#527447"/>
      <path d="M0-20q-4-11-14-10 8 4 14 10" fill="#88a75f"/>`
      : `<path d="M0 1v-12" stroke="#775d37" stroke-width="2.5"/>
      <path d="M-10-8q-7-6 0-12-1-8 7-7 7-7 12 0 8 2 6 10 5 9-3 12-8 6-22-3Z" fill="#55794c"/>
      <path d="M-10-17q0-8 7-9 8-4 12 3-5 7-19 6Z" fill="#80a466"/>`}
  </g>`;
}

function building(place) {
  const {x, y, w, d, h} = place;
  const right = x + w, front = y + d, mid = y + d / 2;
  const roof = place.room ? ["#ae7750", "#905943"] : ["#986e52", "#775643"];
  const roofTop = h + d * .18;
  const windows = [0.16, 0.34, 0.67, 0.84].map(ratio => {
    const left = x + ratio * w - 5;
    return polygon([[left,front+1,h*.58],[left+11,front+1,h*.58],[left+11,front+1,h*.25],[left,front+1,h*.25]], "#597c7a", "#f0d8b6");
  }).join("");
  return `<g>
    ${rect(x-7,y-7,w+14,d+15,"#e7dcb8")}
    ${rect(x+5,y+6,w+9,d+8,"#76865e")}
    ${polygon([[x,front],[right,front],[right,front,h],[x,front,h]], "#efdab3", "#b99c76")}
    ${polygon([[right,y],[right,front],[right,front,h],[right,y,h]], "#ccb18c", "#ad9572")}
    ${polygon([[x+w*.46,front+1,0],[x+w*.54,front+1,0],[x+w*.54,front+1,h*.60],[x+w*.46,front+1,h*.60]], "#735a45")}
    ${windows}
    ${polygon([[right+1,y+d*.22,h*.57],[right+1,y+d*.63,h*.57],[right+1,y+d*.63,h*.28],[right+1,y+d*.22,h*.28]], "#65817e", "#e8cfa7")}
    ${polygon([[right,y-5,h],[right,mid,roofTop],[right,front+5,h]], "#d3b38b", "#a98861")}
    ${polygon([[x-6,y-5,h],[right+6,y-5,h],[right+6,mid,roofTop],[x-6,mid,roofTop]], roof[0], "#7d5b41")}
    ${polygon([[x-6,mid,roofTop],[right+6,mid,roofTop],[right+6,front+5,h],[x-6,front+5,h]], roof[1], "#7d5b41")}
    <polyline points="${points([[x-6,mid,roofTop],[right+6,mid,roofTop]])}" fill="none" stroke="#dfba8b" stroke-width="2"/>
  </g>`;
}

function pool(place) {
  const {x, y, w, d} = place;
  const waterX = x + 24, waterY = y + 18, waterW = w - 48, waterD = d - 67;
  return `<g>
    ${rect(x,y,w,d,"#e0cda6","#ada77d")}
    ${rect(waterX-4,waterY-4,waterW+8,waterD+8,"#f2e4bd")}
    ${rect(waterX,waterY,waterW,waterD,"#49a9a8","#378587")}
    ${rect(waterX+7,waterY+6,waterW-14,waterD-12,"#72c8c4")}
    <g fill="none" stroke="#dcf7e9" stroke-linecap="round" opacity=".75">
      <polyline points="${points([[waterX+18,waterY+21],[waterX+86,waterY+21],[waterX+120,waterY+21]])}"/>
      <polyline points="${points([[waterX+38,waterY+55],[waterX+83,waterY+55],[waterX+128,waterY+55]])}"/>
      <polyline points="${points([[waterX+19,waterY+91],[waterX+70,waterY+91]])}"/>
    </g>
    ${[38, 66, 111, 139].map(offset => rect(x+offset,y+d-35,13,25,"#fff2cd","#aa8863")).join("")}
  </g>`;
}

function plotMarkup() {
  const scenery = [
    ...MAP_PLACES.map(place => ({
      depth: .32 * (place.x + place.w) + .47 * (place.y + place.d),
      markup: place.id === "pool" ? pool(place) : building(place),
    })),
    ...planted.map(([x,y,size], i) => ({ depth: .32*x + .47*y, markup: tree(x,y,size,i % 4 === 0) })),
  ].sort((a,b) => a.depth - b.depth);
  const pathLines = paths.map(walk => `<polyline points="${points(walk)}"/>`).join("");
  return `<svg viewBox="0 0 ${MAP_WIDTH} ${MAP_HEIGHT}" aria-hidden="true" focusable="false">
    ${polygon([[0,625],[740,625],[740,625,-14],[0,625,-14]], "#8a9c6e")}
    ${polygon([[740,0],[740,625],[740,625,-14],[740,0,-14]], "#6b875e")}
    ${polygon(groundCorners, "#bbce97", "#809665")}
    ${rect(13,14,714,596,"#c7d6a3")}
    ${rect(12,15,50,590,"#b0c68e")}
    ${rect(687,17,40,584,"#adc68d")}
    ${rect(218,12,302,75,"#b1c690")}
    ${rect(336,573,106,51,"#d6c9a8")}
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <g stroke="#b3ad83" stroke-width="15">${pathLines}</g>
      <g stroke="#f2e5be" stroke-width="11">${pathLines}</g>
    </g>
    ${scenery.map(item => item.markup).join("")}
  </svg>`;
}

function markerPosition(place) {
  const [x, y] = project([place.x + place.w / 2, place.y + place.d / 2, place.h + (place.h ? place.d * .18 : 0)]);
  return `left:${100 * x / MAP_WIDTH}%;top:${100 * y / MAP_HEIGHT}%`;
}

export function renderMapPreview(place, { category = ROOM_CATEGORIES[0], animate = false } = {}) {
  const photo = place.room ? roomPhotoFile(place.room, category) : place.photo || OUTLETS[place.outlet].photo;
  const alt = place.room
    ? `${place.name} room illustration with ${category === ROOM_CATEGORIES[0] ? "wall-mounted air conditioning" : "a ceiling fan"} and a bathroom doorway`
    : place.alt;
  return `<div class="map-place-preview${animate ? " preview-entering" : ""}">
    <img src="assets/${photo}"${photoSources("assets/" + photo, "(max-width: 760px) 92vw, 460px")} alt="${alt}" width="1536" height="1024" decoding="async">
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
          ${plotMarkup()}
          ${MAP_PLACES.map(place => `<button type="button" class="map-place" data-action="map-place" data-id="${place.id}" aria-pressed="${place === selected}" aria-controls="map-place-detail" aria-label="${place.room ? `${place.name} rooms ${place.sub}` : place.name}" style="${markerPosition(place)}">${place.name}</button>`).join("")}
        </div>
        <figcaption class="map-disclaimer">Illustrative layout, not to scale.</figcaption>
      </figure>
      <aside id="map-place-detail" class="map-place-detail" aria-live="polite">${renderMapPreview(selected, { category })}</aside>
    </div>
  </div>`;
}

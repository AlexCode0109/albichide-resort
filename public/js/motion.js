// Motion is optional. Keep navigation, validation and content available without it.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const mouse = matchMedia("(hover:hover) and (pointer:fine)");
const easing = "cubic-bezier(.2,.75,.25,1)";

export function slide(node, direction) {
  if (!node || reduced.matches || !direction) return;
  node.animate([{transform:`translateX(${Math.sign(direction)*32}px)`},{transform:"translateX(0)"}],
    {duration:250,easing});
}

export function flagPassword(field) {
  if (!field) return;
  field.setAttribute("aria-invalid","true");
  field.focus();
  if (!reduced.matches) field.animate([0,-6,5,-4,3,-1,0].map(x=>({transform:`translateX(${x}px)`})),{duration:340});
}
document.addEventListener("input",event=>{
  if (event.target.matches('input[autocomplete$="password"]')) event.target.removeAttribute("aria-invalid");
});

// Close disclosures on outside interaction, including keyboard navigation.
function closeMenus(except) {
  document.querySelectorAll(".quick-menu[open]").forEach(menu=>{
    if (menu !== except) menu.open = false;
  });
}
document.addEventListener("focusin",e=>closeMenus(e.target.closest(".quick-menu")));
document.addEventListener("click",e=>{
  const summary = e.target.closest("summary");
  closeMenus(summary?.closest(".quick-menu"));
  if (!summary || reduced.matches || summary.closest(".quick-menu") || e.target.closest("button,input,a,select")) return;
  const details = summary.parentElement;
  if (details.tagName !== "DETAILS") return;
  e.preventDefault();
  const start = details.offsetHeight;
  const opening = !details.open || details.dataset.closing === "true";
  details.getAnimations().forEach(a=>a.cancel());
  details.open = false;
  const collapsed = details.offsetHeight;
  details.open = true;
  details.dataset.closing = String(!opening);
  const end = opening ? details.offsetHeight : collapsed;
  const tween = details.animate([{height:start+"px",overflow:"clip"},{height:end+"px",overflow:"clip"}],
    {duration:240,easing});
  tween.onfinish = () => { details.open = opening; delete details.dataset.closing; };
});
document.addEventListener("keydown",e=>{
  if (e.key !== "Escape") return;
  const menu = document.querySelector(".quick-menu[open]");
  if (menu) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});

let observer;
export function reveal(root) {
  observer?.disconnect();
  if (reduced.matches || !root) return;
  observer = new IntersectionObserver(entries=>{
    let delay = 0;
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (reduced.matches || target.matches(":focus-within")) continue;
      target.animate([{opacity:.35,translate:"0 18px",scale:.97},{opacity:1,translate:"0 0",scale:1}],
        {duration:430,delay:Math.min(150,delay),easing,fill:"backwards"});
      delay+=48;
    }
  },{threshold:.03});
  for (const item of root.querySelectorAll(".rooms-intro,.stay-card,.experience-card,.experiences-heading,.visit-note,.compact-policies details,.dashboard-grid > section,.room-card,.stay-record")) {
    if (item.getBoundingClientRect().top >= innerHeight - 10) observer.observe(item);
  }
}

let tilted, frame;
function stopTilt() {
  cancelAnimationFrame(frame);
  tilted?.style.removeProperty("--lean");
  tilted = null;
}
document.addEventListener("pointermove",event=>{
  const card = event.target.closest(".experience-card");
  if (card !== tilted) stopTilt();
  if (!card || event.pointerType !== "mouse" || reduced.matches || !mouse.matches) return;
  tilted = card;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(()=>{
    const rect = card.getBoundingClientRect();
    const x = (event.clientX-rect.left)/rect.width-.5;
    const y = (event.clientY-rect.top)/rect.height-.5;
    card.style.setProperty("--lean",`perspective(950px) translateY(-4px) rotateX(${-y*7}deg) rotateY(${x*9}deg)`);
  });
},{passive:true});
document.addEventListener("pointerout",event=>{
  if (tilted && !tilted.contains(event.relatedTarget)) stopTilt();
});
window.addEventListener("blur",stopTilt);
reduced.addEventListener("change",stopTilt);

const back = document.querySelector("#to-top");
if (back) {
  function syncBack() {
    back.hidden = scrollY < Math.max(350,innerHeight*.7);
  }
  window.addEventListener("scroll",syncBack,{passive:true});
  window.addEventListener("resize",syncBack);
  syncBack();
  back.onclick = () => {
    const home = document.querySelector(".compact-resort .resort-logo");
    if (home) home.click();
    else window.scrollTo({top:0,behavior:reduced.matches?"instant":"smooth"});
    const target = home || document.querySelector(".page-heading h1,.guest-page-heading h1");
    if (target) {
      if (!home) target.tabIndex = -1;
      target.focus({preventScroll:true});
    }
  };
}

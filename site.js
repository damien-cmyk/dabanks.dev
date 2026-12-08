// The page is its own demo: what the visitor captures is cut out of the page, described, and banked.
// Everything happens in the tab, nothing is sent anywhere.
import { SHOWN, REFS, PEOPLE, FEATURED } from "./bank.js?v=b4ab3cc0";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = matchMedia("(max-width: 720px), (hover: none)");
const desk = $("desk"), notch = $("notch");

// ---------- the bank: real refs, each with its designer ----------
const esc = (t) => t.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const face = (handle) => (PEOPLE[handle].face ? `<img class="face" src="people/${handle}.jpg" alt="" loading="lazy">` : `<span class="face">${esc(PEOPLE[handle].name[0])}</span>`);
const byline = (id, text) => {
  const { by, url } = REFS[id];
  return `<a class="by" href="${url}" target="_blank" rel="noopener" title="See the post by @${by}">${face(by)}<b>${esc(text ?? `${PEOPLE[by].name} @${by}`)}</b></a>`;
};
const fit = new ResizeObserver((list) => { for (const { target, contentRect } of list) target.style.setProperty("--k", contentRect.width / target.dataset.w); });
/** A ref, as wide as the place it is given. */
function screen(id) {
  const r = REFS[id], s = el("div", r.dark ? "s dark" : "s", `<img src="refs/${id}.jpg" alt="${esc(r.title)}, by ${esc(PEOPLE[r.by].name)}" loading="lazy" decoding="async" draggable="false">`);
  s.style.aspectRatio = `${r.w} / ${r.h}`;
  return s;
}
/** The recording of a ref, laid over its picture once it plays. */
const moves = (id) => REFS[id].clip && !still && !navigator.connection?.saveData;
function play(s, id) {
  let v = s.querySelector("video");
  if (!v) {
    v = Object.assign(el("video", ""), { src: `clips/${id}.mp4`, muted: true, loop: true, playsInline: true, tabIndex: -1 });
    v.setAttribute("aria-hidden", "true");
    v.addEventListener("playing", () => v.classList.add("on"), { once: true });
    s.append(v);
  }
  v.play().catch(() => {});
}
const onScreen = new IntersectionObserver((list) => {
  for (const { target, isIntersecting } of list) if (isIntersecting) play(target, target.dataset.clip); else target.querySelector("video")?.pause();
}, { threshold: 0.2 });
const live = (s, id) => { if (moves(id)) { s.dataset.clip = id; onScreen.observe(s); } };
/** A piece of the page, cut out where the visitor drew: a copy of what was under it, shifted and clipped. */
function cutout(rect) {
  const d = desk.getBoundingClientRect(), s = el("div", "s cut"), i = el("div", "i"), copy = desk.cloneNode(false);
  s.dataset.w = rect.w;
  s.style.aspectRatio = `${rect.w} / ${rect.h}`;
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", "Your capture");
  i.style.cssText = `width:${rect.w}px;height:${rect.h}px`;
  copy.removeAttribute("id");
  copy.style.cssText = `position:absolute;margin:0;width:${desk.offsetWidth}px;height:${desk.offsetHeight}px;left:${-rect.x}px;top:${-rect.y}px;pointer-events:none`;
  for (const node of desk.children) {
    const b = node.getBoundingClientRect();
    if (node.dataset.ui !== undefined || b.right < d.left + rect.x || b.left > d.left + rect.x + rect.w || b.bottom < d.top + rect.y || b.top > d.top + rect.y + rect.h) continue;
    const c = node.cloneNode(true), v = node.querySelector("video.on");
    c.querySelector("video")?.remove();
    if (v?.videoWidth) {
      const k = Math.min(1, (v.clientWidth * 2) / v.videoWidth), frame = Object.assign(document.createElement("canvas"), { width: v.videoWidth * k, height: v.videoHeight * k });
      frame.getContext("2d").drawImage(v, 0, 0, frame.width, frame.height);
      c.querySelector("img").src = frame.toDataURL("image/jpeg", 0.85);
    }
    for (const n of [c, ...c.querySelectorAll("*")]) { n.removeAttribute("id"); n.removeAttribute("tabindex"); if (n.tagName === "A" || n.tagName === "BUTTON") n.tabIndex = -1; }
    copy.append(c);
  }
  i.append(copy);
  s.append(i);
  return s;
}
const again = (cut) => { const c = cut.cloneNode(true); fit.observe(c); return c; };

/** @type {{title:string, tags:string[], text:string, id?:string, draw:() => HTMLElement, mine?:boolean}[]} */
const words = (id) => { const r = REFS[id]; return [r.title, r.by, PEOPLE[r.by].name, r.use, ...r.tags, ...r.patterns].join(" ").toLowerCase(); };
const bank = SHOWN.map((id) => ({ id, title: REFS[id].title, tags: REFS[id].tags, text: words(id), draw: () => screen(id) }));
let mine = 0;

/** As large as its frame allows, whatever its shape. */
const fitIn = (shot, height) => {
  const [w, h] = shot.style.aspectRatio.split("/").map(Number);
  shot.style.width = `min(100%, ${Math.round((height * w) / h)}px)`;
};
const thumb = (ref) => { const t = el("div", "thumb"); t.append(ref.draw()); return t; };

function bankIt(ref) {
  bank.unshift(ref);
  if (ref.mine) {
    mine += 1;
    $("tally").textContent = mine === 1 ? "You banked 1 screen while you were here." : `You banked ${mine} screens while you were here.`;
  }
  paintRecent();
}
const paintRecent = () => $("recent").replaceChildren(...bank.slice(0, 4).map(thumb));

// ---------- notch ----------
let timer;
const phase = (p, status) => {
  notch.dataset.phase = p;
  $("ears").setAttribute("aria-expanded", p === "menu");
  $("status").textContent = status ?? (p === "idle" ? `${bank.length}` : `${bank.length} refs`);
};
let flying = false;
const working = () => flying || ["busy", "saved"].includes(notch.dataset.phase);
const inside = () => notch.matches(":hover") || notch.contains(document.activeElement);
const settle = () => working() || phase(inside() ? "menu" : "idle");
const later = () => { clearTimeout(timer); timer = setTimeout(settle, 220); };
notch.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && settle());
notch.addEventListener("pointerleave", later);
notch.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && settle());
notch.addEventListener("focusout", later);
$("ears").addEventListener("click", () => working() || phase(notch.dataset.phase === "menu" && !notch.matches(":hover") ? "idle" : "menu"));
addEventListener("keydown", (e) => e.key === "Escape" && !working() && (document.activeElement.blur?.(), phase("idle")));
document.addEventListener("pointerdown", (e) => !notch.contains(e.target) && !working() && phase("idle"));

/** Puts a ref in the notch, whole: its picture and what is known of it so far. */
function present(ref) {
  const t = thumb(ref), text = el("div", "", "<b></b><span></span>");
  fitIn(t.firstChild, 64);
  for (const i of t.querySelectorAll("img")) { i.loading = "eager"; i.decoding = "sync"; }
  $("result").replaceChildren(t, text);
  return t;
}
const tell = (title, sub) => { const [b, span] = $("result").lastChild.children; b.textContent = title; span.textContent = sub; };
/** Runs a ref through the notch: reading, saved, then back to rest. */
async function take(ref, landed) {
  clearTimeout(timer);
  if (!landed) present(ref);
  tell("Reading the screen", "Naming its patterns");
  phase("busy", "Analyzing");
  await wait(1250);
  bankIt(ref);
  tell(ref.title, [ref.id ? `by ${PEOPLE[REFS[ref.id].by].name}` : "", ...ref.tags.slice(0, 3)].filter(Boolean).join(", "));
  phase("saved", "Saved");
  await wait(2000);
  if (notch.dataset.phase === "saved") { notch.dataset.phase = "idle"; settle(); }
}

notch.querySelector(".tiles").addEventListener("click", (e) => {
  const what = e.target.closest("button")?.dataset.do;
  if (!what || working()) return;
  document.activeElement.blur();
  if (what === "capture") return void toDesk(demo);
  take({ ...bank.find((r) => r.id === what && !r.mine), mine: true });
});

// ---------- capture ----------
/** Says what a rectangle of the desk covers: the part it overlaps most, else the headline, else nothing known. */
function describe(rect) {
  const d = desk.getBoundingClientRect();
  const area = (node) => {
    const b = node.getBoundingClientRect();
    const w = Math.min(b.right, d.left + rect.x + rect.w) - Math.max(b.left, d.left + rect.x);
    const h = Math.min(b.bottom, d.top + rect.y + rect.h) - Math.max(b.top, d.top + rect.y);
    return w > 0 && h > 0 ? w * h : 0;
  };
  const top = (nodes, f = area) => [...nodes].map((n) => [f(n), n]).sort((a, b) => b[0] - a[0])[0] ?? [0];
  const [sArea, s] = top(desk.querySelectorAll(".ref > .s"));
  const [hArea] = top(desk.querySelectorAll("h1, .hero p"));
  if (!sArea && !hArea) return { title: "Empty space", tags: ["negative space", "layout"], text: "empty space whitespace negative layout" };
  if (hArea > sArea) return { title: "Dabanks headline", tags: ["typography", "hero", "headline"], text: "dabanks headline typography hero type landing page" };
  const id = s.parentElement.dataset.ref, r = REFS[id], box = s.getBoundingClientRect();
  // what the rectangle holds among the pieces that were read, unless it holds nearly all of the screen
  const cover = (r.parts ?? []).map(([name, tags, l, t, w, h]) => {
    const p = { left: box.left + (l / 100) * box.width, top: box.top + (t / 100) * box.height, width: (w / 100) * box.width, height: (h / 100) * box.height };
    const a = area({ getBoundingClientRect: () => ({ ...p, right: p.left + p.width, bottom: p.top + p.height }) });
    return [a / (p.width * p.height) > 0.6 ? a : 0, name, tags];
  }).sort((a, b) => b[0] - a[0])[0];
  const part = cover?.[0] && sArea < box.width * box.height * 0.6 ? cover : null;
  return { id, title: part ? part[1] : r.title, tags: part ? part[2].split(", ") : r.tags.slice(0, 4), text: `${part ? part[1] : ""} ${words(id)}`.toLowerCase() };
}

async function capture(rect, byHand, id) {
  const info = describe(rect);
  const master = id ? null : cutout(rect);
  const ref = { ...info, draw: () => (id ? screen(id) : again(master)), mine: byHand };
  if (still) return take(ref);
  flying = true;
  try {
    await fly(ref, rect);
  } finally {
    flying = false;
  }
  await take(ref, true);
}

const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
/** The capture lifts off, bends toward the notch, and lands exactly where its thumbnail is. */
async function fly(ref, rect, from = desk) {
  clearTimeout(timer);
  const d = from.getBoundingClientRect(), shot = ref.draw(), slot = present(ref);
  tell("Reading the screen", "Naming its patterns");
  shot.classList.add("fly");
  shot.style.setProperty("--k", 1);
  Object.assign(shot.style, { left: `${d.left + rect.x}px`, top: `${d.top + rect.y}px`, width: `${rect.w}px` });
  for (const i of shot.querySelectorAll("img")) { i.loading = "eager"; i.decoding = "sync"; }
  await Promise.all([...shot.querySelectorAll("img"), ...slot.querySelectorAll("img")].map((i) => i.decode().catch(() => {})));
  slot.style.visibility = "hidden";
  document.body.append(shot);

  // where the thumbnail will be once the notch is open: the panel never moves, only its frame grows
  const panel = $("result").getBoundingClientRect(), wide = Math.min(600, desk.clientWidth - 24), n = notch.getBoundingClientRect();
  const left = n.left + n.width / 2 - wide / 2 + (panel.left - n.left) + slot.offsetLeft, top = panel.top + slot.offsetTop;
  const w = Math.min(slot.offsetWidth, (64 * rect.w) / rect.h), k = w / rect.w, h = rect.h * k;
  const dx = left + slot.offsetWidth / 2 - (d.left + rect.x + rect.w / 2), dy = top + slot.offsetHeight / 2 - (d.top + rect.y + rect.h / 2);
  const tilt = Math.max(-7, Math.min(7, dx / 70)), LIFT = 0.17, N = 48;
  const frames = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N, l = Math.min(1, t / LIFT), u = Math.max(0, (t - LIFT) / (1 - LIFT));
    const x = ease(Math.min(1, u * 1.12)), y = ease(Math.max(0, u * 1.08 - 0.08)), s = ease(u);
    const size = (1 + 0.035 * Math.sin((l * Math.PI) / 2) * (1 - s)) * (1 + (k - 1) * s);
    return { transform: `translate(${dx * x}px, ${dy * y - 8 * Math.sin((l * Math.PI) / 2) * (1 - s)}px) rotate(${tilt * Math.sin(Math.PI * u) ** 2}deg) scale(${size})`, borderRadius: `${14 + (Math.min(8, h / 4) / k - 14) * s}px` };
  });
  setTimeout(() => phase("busy", "Analyzing"), 430); // the notch opens in time to catch it
  await shot.animate(frames, { duration: 1050, fill: "forwards" }).finished;
  slot.style.visibility = "";
  slot.firstChild.style.borderRadius = `${Math.min(8, h / 4)}px`;
  shot.remove();
  notch.animate([{ scale: 1 }, { scale: "1.018 1.05" }, { scale: 1 }], { duration: 380, easing: "cubic-bezier(.3,.7,.3,1)" });
}

const sel = $("sel");
const paintSel = (x, y, w, h) => {
  sel.hidden = false;
  sel.classList.remove("flash");
  Object.assign(sel.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  $("size").textContent = `${Math.round(w)} × ${Math.round(h)}`;
};
const shoot = async (rect, byHand = true, id) => {
  sel.classList.add("flash");
  await wait(still ? 0 : 110);
  sel.hidden = true;
  await capture(rect, byHand, id);
};

let drag = null, ran = false;
const here = (e) => { const d = desk.getBoundingClientRect(); return [Math.max(0, Math.min(d.width, e.clientX - d.left)), Math.max(0, Math.min(d.height, e.clientY - d.top))]; };
desk.addEventListener("pointerdown", (e) => {
  if (e.button || e.target.closest("a, button") || notch.contains(e.target) || e.pointerType !== "mouse" || small.matches || working()) return;
  ran = true;
  stopDemo();
  drag = here(e);
  desk.setPointerCapture(e.pointerId);
  e.preventDefault();
});
const box = (e) => { const [x, y] = here(e); return { x: Math.min(x, drag[0]), y: Math.min(y, drag[1]), w: Math.abs(x - drag[0]), h: Math.abs(y - drag[1]) }; };
desk.addEventListener("pointermove", (e) => { if (drag) { const r = box(e); paintSel(r.x, r.y, r.w, r.h); } });
desk.addEventListener("pointerup", (e) => {
  if (!drag) return;
  const r = box(e);
  drag = null;
  if (r.w < 24 || r.h < 24) return void (sel.hidden = true);
  shoot(r);
});
desk.addEventListener("pointercancel", () => { drag = null; sel.hidden = true; });

/** The whole screen, for a tap or the keyboard. */
const takeScreen = (s) => {
  if (working()) return;
  ran = true;
  stopDemo();
  const d = desk.getBoundingClientRect(), b = s.getBoundingClientRect();
  const x = Math.max(0, b.left - d.left), y = Math.max(0, b.top - d.top);
  shoot({ x, y, w: Math.min(b.right - d.left, d.width) - x, h: Math.min(b.bottom - d.top, d.height) - y }, true, s.parentElement.dataset.ref);
};
for (const id of SHOWN.slice(0, 9)) {
  const f = el("div", "ref"), s = screen(id);
  f.dataset.ref = id;
  s.querySelector("img").loading = "eager";
  live(s, id);
  s.tabIndex = 0;
  s.setAttribute("role", "button");
  s.setAttribute("aria-label", `Capture ${REFS[id].title}, by ${PEOPLE[REFS[id].by].name}`);
  s.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); takeScreen(s); } });
  s.addEventListener("click", () => small.matches && takeScreen(s));
  f.append(s);
  f.insertAdjacentHTML("beforeend", byline(id, PEOPLE[REFS[id].by].name === REFS[id].by ? `@${REFS[id].by}` : PEOPLE[REFS[id].by].name));
  desk.insertBefore(f, sel);
}

// ---------- the first capture plays by itself, so nobody has to read the hint ----------
let playing = 0, demos = 0;
const ghost = $("ghost");
const stopDemo = () => { playing += 1; ghost.style.opacity = 0; };
async function demo() {
  if (small.matches || still || working()) return;
  const run = ++playing, gone = () => run !== playing;
  const d = desk.getBoundingClientRect();
  const on = desk.querySelector(`[data-ref="${demos++ % 2 ? "2ef4ffd8" : "0ab5ac08"}"] .s`).getBoundingClientRect();
  const a = [on.left - d.left - 12, on.top - d.top - 12], b = [on.right - d.left + 12, on.bottom - d.top + 34];
  const at = (x, y) => { ghost.style.left = `${x}px`; ghost.style.top = `${y}px`; };
  const move = (from, to, ms, each) => new Promise((ok) => {
    const t0 = performance.now();
    const step = (t) => {
      if (gone()) return ok();
      const u = Math.min(1, (t - t0) / ms), k = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      const x = from[0] + (to[0] - from[0]) * k, y = from[1] + (to[1] - from[1]) * k;
      at(x, y);
      each?.(x, y);
      u < 1 ? requestAnimationFrame(step) : ok();
    };
    requestAnimationFrame(step);
  });
  at(d.width * 0.56, d.height * 0.66);
  ghost.style.opacity = 1;
  await move([d.width * 0.56, d.height * 0.66], a, 900);
  if (gone()) return;
  await wait(160);
  await move(a, b, 800, (x, y) => paintSel(a[0], a[1], x - a[0], y - a[1]));
  if (gone()) return void (sel.hidden = !drag);
  ghost.style.opacity = 0;
  if (desk.getBoundingClientRect().bottom < innerHeight * 0.5) return void (sel.hidden = true);
  shoot({ x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] }, false);
}

/** Brings the desk into view, then runs what was asked once it is there. */
const toDesk = (then) => {
  const top = desk.getBoundingClientRect().top + scrollY - Math.max(64, (innerHeight - desk.offsetHeight) / 2);
  const far = Math.abs(scrollY - top) > 80;
  if (far) scrollTo({ top, behavior: still ? "auto" : "smooth" });
  setTimeout(then, far ? 700 : 60);
};
$("try").addEventListener("click", () => toDesk(() => {
  if (!small.matches && !still) return void demo();
  takeScreen(desk.querySelector('[data-ref="5c3268de"] .s'));
}));

// ---------- designers: pick someone, their screens fall into a masonry ----------
{
  const list = $("who-list"), wall = $("wall");
  let who = -1, near = false;
  const tiles = () => [...wall.children];
  /** Clips play while the pointer is on them, only when the wall is in view. */
  const hover = (a, id, shot) => {
    if (!moves(id)) return;
    a.addEventListener("pointerenter", () => near && play(shot, id));
    a.addEventListener("pointerleave", () => shot.querySelector("video")?.pause());
  };
  const show = (n) => {
    if (n === who) return;
    const d = FEATURED[n], name = PEOPLE[d.handle].name, first = who < 0;
    who = n;
    [...list.children].forEach((b, i) => { b.classList.toggle("on", i === n); b.setAttribute("aria-pressed", i === n); });
    mark(n);
    $("who-id").innerHTML = `${face(d.handle)}<div><b>${esc(name)}</b><span>${d.count} refs, stands out for ${esc(d.traits.slice(0, 2).join(", "))} and ${esc(d.traits[2])}</span></div><a class="pill" href="https://x.com/${d.handle}" target="_blank" rel="noopener">@${d.handle}</a>`;
    wall.replaceChildren(...d.refs.map((id, i) => {
      const r = REFS[id], a = Object.assign(el("a", "tile"), { href: r.url, target: "_blank", rel: "noopener", draggable: false }), shot = screen(id);
      a.append(shot, el("span", "", esc(r.title)));
      a.setAttribute("aria-label", `${r.title}, by ${name}, on X`);
      hover(a, id, shot);
      if (!still && !first) a.animate([{ opacity: 0, transform: "translateY(12px) scale(0.98)" }, {}], { duration: 420, delay: i * 45, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" });
      return a;
    }));
  };
  /** The highlight slides from one name to the other. */
  const mark = (n) => {
    const b = list.children[n];
    for (const [k, v] of [["x", b.offsetLeft], ["y", b.offsetTop], ["w", b.offsetWidth], ["h", b.offsetHeight]]) list.style.setProperty(`--${k}`, `${v}px`);
  };
  list.append(...FEATURED.map((d, n) => {
    const b = el("button", "", `${face(d.handle)}<b>${esc(PEOPLE[d.handle].name)}</b><i>${d.count}</i>`);
    b.type = "button";
    b.addEventListener("click", () => show(n));
    return b;
  }));
  show(0);
  new ResizeObserver(() => mark(who)).observe(list);
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (!near) for (const t of tiles()) t.querySelector("video")?.pause(); }, { threshold: 0.1 }).observe(wall);
}

// ---------- mcp: an agent's window, what it calls and what it opens ----------
{
  const built = (cls) => { const b = el("div", "built"); b.append(document.querySelector(`#cmp ${cls}`).cloneNode(true)); return b; };
  // what each call answers in the bank, as it really did
  const ASKS = [
    { name: "Payouts screen", short: "Payouts", ask: "Design the Payouts screen", calls: [["search_refs", "table filter"], ["get_ref", "2ef4ffd8"], ["search_refs", "kpi chart"], ["get_ref", "d8161c08"], ["search_refs", "selection modal"], ["get_ref", "57795fa1"]],
      says: "Built on three screens you kept.", out: () => built(".with .po") },
    { name: "Onboarding like disarto's", short: "Like disarto's", ask: "Make our onboarding feel like disarto's", calls: [["list_designers", ""], ["search_refs", "onboarding by @disarto_max"], ["get_ref", "b6d2e961"]],
      says: "The checklist folds away, counts progress in segments and grays out what is done. I'll start from that." },
    { name: "Command palettes", short: "Palettes", ask: "Which command palettes did I keep?", calls: [["search_refs", "command palette"], ["get_ref", "2b96f482"], ["get_ref", "9b3c4c37"]],
      says: "Five. These two are the closest to ours." },
  ];
  const log = $("talk"), seen = $("seen"), asks = $("asks");
  let run = 0, held = false, shown = false, next = -1; // next: the ask the cycle waits to show until the window is back in view
  async function ask(n) {
    const id = ++run, gone = () => id !== run, t = ASKS[n], pause = (ms) => wait(still ? 0 : ms);
    for (const [i, b] of [...asks.children].entries()) { b.classList.toggle("on", i === n); b.setAttribute("aria-pressed", i === n); }
    log.replaceChildren(el("p", "you", esc(t.ask)));
    seen.replaceChildren();
    await pause(600);
    if (gone()) return;
    const calls = log.appendChild(el("ul", "calls"));
    const opened = t.calls.filter(([tool]) => tool === "get_ref").length, small = Boolean(t.out);
    let refs = null;
    for (const [tool, arg] of t.calls) {
      const ref = tool === "get_ref" && REFS[arg];
      const li = calls.appendChild(el("li", "", `<code>${tool}</code><span>${esc(ref ? ref.title : arg)}</span>`));
      await pause(ref ? 650 : 800);
      if (gone()) return;
      li.className = "done";
      if (!ref) continue;
      if (!refs) { refs = seen.appendChild(el("div", small ? "refs small" : "refs")); refs.style.setProperty("--n", small ? opened : Math.min(opened, 2)); }
      const got = el("div", "");
      got.style.setProperty("--r", ref.w / ref.h);
      got.append(small ? thumb({ draw: () => screen(arg) }) : screen(arg));
      got.insertAdjacentHTML("beforeend", byline(arg, PEOPLE[ref.by].name));
      refs.append(got);
    }
    await pause(450);
    if (gone()) return;
    log.append(el("p", "says", esc(t.says)));
    if (t.out) { await pause(350); if (gone()) return; seen.append(t.out()); }
    if (still || held || small.matches) return; // on a phone the window's height changes with each ask: it moves on only when tapped
    await wait(6500);
    if (gone() || held) return;
    if (shown) ask((n + 1) % ASKS.length); else next = (n + 1) % ASKS.length;
  }
  asks.append(...ASKS.map((t, n) => {
    const b = el("button", "", `<span class="long">${esc(t.name)}</span><span class="short">${esc(t.short)}</span>`);
    b.type = "button";
    b.addEventListener("click", () => { held = true; ask(n); });
    return b;
  }));
  new IntersectionObserver(([e]) => {
    shown = e.isIntersecting;
    if (!shown) return;
    if (!run) ask(0);
    else if (next >= 0 && !held) { ask(next); next = -1; }
  }, { threshold: 0.6 }).observe($("ag"));
}

paintRecent();
phase("idle");
// the first capture plays by itself once the desk is well in view
document.fonts.ready.then(() => new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  o.disconnect();
  setTimeout(() => { if (!ran && !document.hidden) demo(); }, 700);
}, { threshold: 0.75 }).observe(desk));

// ---------- Chrome: a post saved on a site lands in the bank ----------
{
  const ICONS = {
    x: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.7 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#e60023"/><path fill="#fff" d="M12.3 5C8.3 5 6.3 7.8 6.3 10.2c0 1.4.5 2.7 1.7 3.2.2.1.4 0 .4-.2l.2-.7c.1-.2 0-.3-.1-.5-.4-.4-.6-1-.6-1.8 0-2.3 1.7-4.3 4.5-4.3 2.4 0 3.8 1.5 3.8 3.5 0 2.6-1.2 4.8-2.9 4.8-.9 0-1.6-.8-1.4-1.7.3-1.1.8-2.4.8-3.2 0-.7-.4-1.4-1.2-1.4-1 0-1.7 1-1.7 2.3 0 .8.3 1.4.3 1.4l-1.1 4.6c-.3 1.4 0 3.1 0 3.3 0 .1.2.1.2 0 .1-.1 1.3-1.6 1.7-3.1l.6-2.5c.3.6 1.3 1.1 2.3 1.1 3 0 5-2.7 5-6.3C17.9 7.6 15.6 5 12.3 5z"/></svg>',
    dr: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.2" fill="#ea4c89" stroke="#c32361" stroke-width="1.2"/><path fill="none" stroke="#c32361" stroke-width="1.2" d="M8.2 2.9c3.4 4.4 5.9 10.4 6.9 18.4M2.1 10.5c5.3.3 11.6-.9 16-4.9M4.5 19c3.4-4.6 8.6-6.4 17.2-4.6"/></svg>',
  };
  const ACT = {
    reply: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11.5a6.5 6.5 0 0 1 6.5-6.5h1a6.5 6.5 0 0 1 0 13H11l-4 3v-3.6A6.5 6.5 0 0 1 5 11.5z"/></svg>',
    again: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9.5V8a2 2 0 0 1 2-2h11l-3-3M19 14.5V16a2 2 0 0 1-2 2H6l3 3"/></svg>',
    like: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/></svg>',
  };
  const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1z"/></svg>';
  const SITES = [
    { key: "x", name: "X", id: "bb1d07b9", url: (by) => `x.com/${by}/status/1931` },
    { key: "pin", name: "Pinterest", id: "12bf053c", url: () => "pinterest.com/pin/880453" },
    { key: "dr", name: "Dribbble", id: "63b3d242", url: (by) => `dribbble.com/shots/2604-${by}` },
  ];
  const tabs = document.querySelector(".b-tabs"), page = $("b-page"), url = $("b-url");
  const kept = new Set();
  let at = -1;
  /** Saves the post the way the site does, and the extension sends it on to the notch. */
  async function keep(site, button, shot) {
    if (kept.has(site.key) || working()) return;
    kept.add(site.key);
    button.classList.add("on");
    button.setAttribute("aria-pressed", "true");
    const label = button.querySelector("span");
    if (label) label.textContent = "Saved";
    const ref = { ...bank.find((r) => r.id === site.id && !r.mine), mine: true };
    const n = notch.getBoundingClientRect();
    if (still || n.bottom < 0 || n.top > innerHeight) return void take(ref);
    const b = shot.getBoundingClientRect();
    flying = true;
    try {
      await fly(ref, { x: 0, y: 0, w: b.width, h: b.height }, shot);
    } finally {
      flying = false;
    }
    await take(ref, true);
  }
  function show(n) {
    if (n === at) return;
    at = n;
    const site = SITES[n], r = REFS[site.id], who = PEOPLE[r.by], shot = screen(site.id), done = kept.has(site.key);
    for (const [i, t] of [...tabs.children].entries()) { t.classList.toggle("on", i === n); t.setAttribute("aria-selected", i === n); }
    url.textContent = site.url(r.by);
    shot.querySelector("img").loading = "eager";
    const save = Object.assign(el("button", done ? "keep on" : "keep"), { type: "button" });
    save.setAttribute("aria-pressed", done);
    const head = `<a class="who" href="${r.url}" target="_blank" rel="noopener">${face(r.by)}<span><b>${esc(who.name)}</b><small>@${esc(r.by)}</small></span></a>`;
    const post = el("article", `post ${site.key}`);
    if (site.key === "x") {
      save.innerHTML = MARK;
      save.setAttribute("aria-label", "Bookmark");
      post.innerHTML = `${head}<p class="text">${esc(r.title.split(" · ").pop())}. Some details I'm proud of in this one.</p><div class="media"></div><div class="acts-x"><span>${ACT.reply}12</span><span>${ACT.again}48</span><span>${ACT.like}1.2K</span></div>`;
      post.querySelector(".media").append(shot);
      post.querySelector(".acts-x").append(save);
    } else {
      save.innerHTML = `<span>${done ? "Saved" : "Save"}</span>`;
      post.innerHTML = `<div class="media"></div><div class="side"><div class="bar"></div><h3>${esc(r.title)}</h3>${head}</div>`;
      post.querySelector(".media").append(shot);
      post.querySelector(".bar").append(save);
    }
    save.addEventListener("click", () => keep(site, save, shot));
    page.replaceChildren(post);
  }
  tabs.append(...SITES.map((site, n) => {
    const t = el("button", "", `<i>${ICONS[site.key]}</i><span>${site.name}</span>`);
    t.type = "button";
    t.setAttribute("role", "tab");
    t.addEventListener("click", () => show(n));
    return t;
  }));
  show(0);
}

// Ribbon on the app icon: its eyes look at the pointer and grow as it comes close, blink now and then,
// and turn to ^ ^ when you click it.
{
  const faces = [...document.querySelectorAll(".live")].map((root) => ({ root, eyes: [...root.querySelectorAll(".eye")], x: 0, y: 0, n: 0.25, tx: 0, ty: 0, tn: 0.25, shut: 1 }));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  const paint = (f) => {
    const u = f.root.offsetWidth / 100, sx = (0.9 + 0.75 * f.n) / 1.0875, sy = ((0.97 + 0.3 * f.n) / 1.045) * f.shut;
    for (const e of f.eyes) e.style.transform = `translate(${(f.x * 4.2 * u).toFixed(2)}px, ${(f.y * 3.2 * u).toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  };
  const draw = () => {
    let moving = false;
    for (const f of faces) {
      for (const k of ["x", "y", "n"]) { const d = f[`t${k}`] - f[k]; if (Math.abs(d) > 0.002) { f[k] += d * 0.14; moving = true; } else f[k] = f[`t${k}`]; }
      paint(f);
    }
    frame = moving ? requestAnimationFrame(draw) : 0;
  };
  const go = () => { frame ||= requestAnimationFrame(draw); };
  addEventListener("pointermove", (e) => {
    if (calm.matches) return;
    for (const f of faces) {
      const r = f.root.getBoundingClientRect();
      if (!r.width || r.bottom < -200 || r.top > innerHeight + 200) continue;
      const cx = r.left + r.width * 0.4, cy = r.top + r.height * 0.68, dx = e.clientX - cx, dy = e.clientY - cy;
      let x = Math.max(-1, Math.min(1, dx / 380)), y = Math.max(-1, Math.min(1, dy / 600));
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      Object.assign(f, { tx: x, ty: y, tn: Math.max(0, Math.min(1, (520 - Math.hypot(dx, dy)) / 440)) });
    }
    go();
  }, { passive: true });
  const blink = () => {
    if (!calm.matches && !document.hidden) for (const f of faces) {
      if (f.root.classList.contains("happy")) continue;
      f.shut = 0.12; paint(f);
      setTimeout(() => { f.shut = 1; paint(f); }, 120);
    }
    setTimeout(blink, 2800 + Math.random() * 3700);
  };
  setTimeout(blink, 1800);
  // the opening: Ribbon arrives with its eyes shut, opens them once it has landed, then smiles hello
  const hello = faces.find((f) => f.root.closest(".hero"));
  if (hello && !calm.matches) {
    hello.shut = 0.12; paint(hello);
    setTimeout(() => { hello.shut = 1; paint(hello); }, 700);
    setTimeout(() => {
      hello.root.classList.add("happy");
      setTimeout(() => hello.root.classList.remove("happy"), 1000);
    }, 1350);
  }
  for (const f of faces) {
    let t;
    f.root.addEventListener("click", () => {
      f.root.classList.add("happy");
      clearTimeout(t);
      t = setTimeout(() => f.root.classList.remove("happy"), 1400);
      if (!calm.matches) f.root.animate([{ transform: "scale(1)" }, { transform: "scale(1.06) rotate(-3deg)" }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
    });
  }
  go();
}

// The Mac App Store button: Apple's lookup says whether the app is published yet; until it is, it says "Coming soon".
{
  const stores = [...document.querySelectorAll(".store")];
  if (stores.length) {
    const back = `dabanksStore${Date.now()}`;
    window[back] = (r) => {
      delete window[back];
      const app = r?.results?.[0];
      if (!app) return;
      for (const store of stores) {
        store.classList.remove("soon");
        store.removeAttribute("aria-disabled");
        store.href = app.trackViewUrl || store.href;
      }
    };
    const s = document.createElement("script");
    s.src = `https://itunes.apple.com/lookup?id=6840568569&entity=macSoftware&callback=${back}`;
    s.onerror = () => delete window[back];
    document.head.append(s);
  }
}

// Ribbon, the little character: in the notch and in its own section. Its eyes follow the cursor (sideways first),
// and it blinks. The section's switch turns it off, the way Preferences does in the app.
{
  const ribbons = [...document.querySelectorAll(".ribbon")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  // the eyes grow round as the cursor comes close, and thin out as it goes away
  const eyesOf = new Map(ribbons.map((ribbon) => [ribbon, {
    near: 0, target: 0,
    eyes: [...ribbon.querySelectorAll(".eye")].map((el) => {
      const w = +el.getAttribute("width"), h = +el.getAttribute("height");
      return { el, w, h, cx: +el.getAttribute("x") + w / 2, cy: +el.getAttribute("y") + h / 2 };
    }),
  }]));
  const draw = (state) => {
    const t = state.near;
    for (const e of state.eyes) {
      const w = e.w * (0.8 + 1.1 * t), h = e.h * (0.85 + 0.35 * t);
      e.el.setAttribute("width", w.toFixed(2));
      e.el.setAttribute("height", h.toFixed(2));
      e.el.setAttribute("x", (e.cx - w / 2).toFixed(2));
      e.el.setAttribute("y", (e.cy - h / 2).toFixed(2));
      e.el.setAttribute("rx", (w / 2).toFixed(2));
    }
  };
  let easing = false;
  const ease = () => {
    let moving = false;
    for (const state of eyesOf.values()) {
      const d = state.target - state.near;
      if (Math.abs(d) > 0.004) { state.near += d * 0.16; moving = true; } else state.near = state.target;
      draw(state);
    }
    easing = moving;
    if (moving) requestAnimationFrame(ease);
  };
  for (const state of eyesOf.values()) draw(state);
  if (ribbons.length) {
    addEventListener("pointermove", (e) => {
      if (still.matches) return;
      for (const ribbon of ribbons) {
        const r = ribbon.getBoundingClientRect();
        if (!r.width) continue;
        const dist = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        eyesOf.get(ribbon).target = Math.max(0, Math.min(1, (520 - dist) / 440));
        if (!easing) { easing = true; requestAnimationFrame(ease); }
        let x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 380));
        let y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 700));
        const len = Math.hypot(x, y);
        if (len > 1) { x /= len; y /= len; }
        ribbon.querySelector(".eyes").style.transform = `translate(${(x * 1.8).toFixed(2)}px, ${(y * 1.3).toFixed(2)}px)`;
      }
    }, { passive: true });
    const blink = () => {
      if (!still.matches && !document.hidden) {
        for (const ribbon of ribbons) ribbon.classList.add("blink");
        setTimeout(() => { for (const ribbon of ribbons) ribbon.classList.remove("blink"); }, 120);
      }
      setTimeout(blink, 2800 + Math.random() * 3700);
    };
    setTimeout(blink, 2000);
  }
}

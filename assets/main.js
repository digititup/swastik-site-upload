const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const saveData = navigator.connection?.saveData;

// Header: solid once the page scrolls (or always, on pages without a hero)
const head = $(".site-head");
const plain = document.body.classList.contains("plain");
const onScroll = () => head.classList.toggle("solid", plain || scrollY > 40);
onScroll();
addEventListener("scroll", onScroll, { passive: true });

// Mobile menu
const menuBtn = $(".menu-btn"), nav = $(".nav");
menuBtn.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
  head.classList.add("solid");
});

// Phone menu: Services opens and closes on tap
for (const t of $$(".dd-toggle")) {
  t.addEventListener("click", () => {
    const open = t.parentElement.classList.toggle("open");
    t.setAttribute("aria-expanded", open);
  });
}

// Reveal on scroll and count-up numbers
const seen = new IntersectionObserver((items) => {
  for (const it of items) {
    if (!it.isIntersecting) continue;
    it.target.classList.add("in");
    seen.unobserve(it.target);
    const n = it.target.querySelector("[data-count]");
    if (n && !calm) countUp(n);
  }
}, { rootMargin: "0px 0px -8% 0px" });
$$(".rv").forEach((el) => seen.observe(el));
$$(".stats").forEach((el) => $$("[data-count]", el).forEach((n) => !calm && countUp(n)));
function countUp(el) {
  if (el.dataset.done) return;
  el.dataset.done = 1;
  const end = +el.dataset.count, suffix = el.dataset.suffix || "", t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / 1600);
    el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Background videos: pick the phone or wide file, play only while on screen
const wide = matchMedia("(min-width: 761px)").matches;
const bgVideos = $$("video[data-wide],video[data-src]");
const vio = new IntersectionObserver((items) => {
  for (const it of items) {
    const v = it.target;
    if (it.isIntersecting) {
      if (!v.src) v.src = wide ? v.dataset.wide || v.dataset.src : v.dataset.phone || v.dataset.src;
      v.play().catch(() => {});
    } else v.pause();
  }
}, { threshold: 0.15 });
if (!saveData && !calm) bgVideos.forEach((v) => vio.observe(v));

// Project cards: preview the site reel on hover (mouse only)
if (matchMedia("(hover: hover)").matches && !saveData) {
  for (const card of $$(".pcard[data-preview]")) {
    let v;
    card.addEventListener("mouseenter", () => {
      if (!v) {
        v = Object.assign(document.createElement("video"), { muted: true, loop: true, playsInline: true, src: card.dataset.preview });
        v.setAttribute("aria-hidden", "true");
        card.prepend(v);
      }
      v.play().then(() => card.classList.add("playing")).catch(() => {});
    });
    card.addEventListener("mouseleave", () => { card.classList.remove("playing"); v?.pause(); });
  }
}

// Project filters + search
for (const box of $$("[data-filter]")) {
  const chips = $$(".chip", box), items = $$("[data-tags]", box);
  const search = $(".search", box), count = $(".count", box), empty = $(".empty", box);
  let tag = chips[0]?.value || "all";
  const apply = () => {
    const q = (search?.value || "").trim().toLowerCase();
    let n = 0;
    for (const it of items) {
      const ok = it.dataset.tags.split(" ").includes(tag) && (!q || it.dataset.name.includes(q));
      it.hidden = !ok;
      if (ok && !it.classList.contains("pin")) n++;
    }
    if (count) count.textContent = `${n} project${n === 1 ? "" : "s"}`;
    if (empty) empty.hidden = n > 0;
  };
  chips.forEach((c) => c.addEventListener("click", () => {
    tag = c.value;
    chips.forEach((x) => x.setAttribute("aria-pressed", x === c));
    apply();
  }));
  search?.addEventListener("input", apply);
  // a link like /our-works/?f=renovation-remodeling-and-retrofitting opens with that filter on
  const want = new URLSearchParams(location.search).get("f");
  const pre = chips.find((c) => c.value === want);
  if (pre) pre.click(); else apply();
}

// One modal for photos, site videos, YouTube and Facebook
const modal = $("dialog.modal");
const stage = $(".stage", modal), info = $(".info", modal);
let list = [], at = 0;
function show(i) {
  at = (i + list.length) % list.length;
  const it = list[at];
  stage.replaceChildren();
  if (it.fb) {
    const f = document.createElement("iframe");
    f.src = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(`https://www.facebook.com/reel/${it.fb}/`)}&show_text=false&autoplay=true&width=560`;
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.title = it.title || "Facebook video";
    stage.append(f);
  } else if (it.yt) {
    const f = document.createElement("iframe");
    f.src = `https://www.youtube-nocookie.com/embed/${it.yt}?autoplay=1&rel=0&playsinline=1`;
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.title = it.title || "YouTube video";
    if (it.wide) f.className = "wide";
    stage.append(f);
  } else if (it.video) {
    const v = Object.assign(document.createElement("video"), { src: it.video, controls: true, autoplay: true, playsInline: true, loop: !it.sound, muted: !it.sound });
    if (it.poster) v.poster = it.poster;
    stage.append(v);
  } else {
    const img = Object.assign(document.createElement("img"), { src: it.full, alt: it.title || "" });
    stage.append(img);
  }
  info.textContent = [it.title, list.length > 1 ? `${at + 1} / ${list.length}` : ""].filter(Boolean).join(" · ");
  $$(".prev,.next", modal).forEach((b) => (b.hidden = list.length < 2));
}
const itemOf = (el) => ({ full: el.dataset.full, video: el.dataset.video, yt: el.dataset.yt, fb: el.dataset.fb, wide: "wide" in el.dataset, sound: "sound" in el.dataset, poster: el.dataset.poster, title: el.dataset.title || el.querySelector("img")?.alt });
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-full],[data-video],[data-yt],[data-fb]");
  if (!el) return;
  e.preventDefault();
  const group = el.closest("[data-gallery]");
  const members = group ? $$("[data-full],[data-video],[data-yt],[data-fb]", group) : [el];
  list = members.map(itemOf);
  show(members.indexOf(el));
  modal.showModal();
});
const close = () => { stage.replaceChildren(); modal.close(); };
$(".x", modal).addEventListener("click", close);
$(".prev", modal).addEventListener("click", () => show(at - 1));
$(".next", modal).addEventListener("click", () => show(at + 1));
modal.addEventListener("close", () => stage.replaceChildren());
modal.addEventListener("click", (e) => { if (e.target === modal || e.target === stage) close(); });
modal.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") show(at - 1);
  if (e.key === "ArrowRight") show(at + 1);
});
let x0 = null;
modal.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
modal.addEventListener("touchend", (e) => {
  if (x0 === null || list.length < 2) return;
  const dx = e.changedTouches[0].clientX - x0;
  if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  x0 = null;
});

// Project page: highlight the section in view
const links = $$(".subnav a[href^='#']");
if (links.length) {
  const spy = new IntersectionObserver((items) => {
    for (const it of items) if (it.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.hash === "#" + it.target.id));
  }, { rootMargin: "-40% 0px -55% 0px" });
  links.forEach((a) => { const s = document.getElementById(a.hash.slice(1)); if (s) spy.observe(s); });
}

// Copy link
for (const b of $$("[data-copy]")) {
  b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(location.href); b.textContent = "Link copied"; } catch { prompt("Copy this link", location.href); }
  });
}

// Enquiry forms: no server, so the message opens in WhatsApp or email for the visitor to send
for (const form of $$("form.form")) {
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const lines = [form.dataset.subject];
    for (const [name, value] of new FormData(form)) if (value.trim()) lines.push(`${name}: ${value.trim()}`);
    const text = encodeURIComponent(lines.join("\n"));
    if (e.submitter?.value === "email") location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(form.dataset.subject)}&body=${text}`;
    else window.open(`https://wa.me/${form.dataset.phone}?text=${text}`, "_blank", "noopener");
  });
}

// Our Works map: pins placed from map coordinates; the valley button zooms the map into Kathmandu Valley
for (const map of $$(".nmap")) {
  const svg = $("svg", map), pins = $$(".pin,.cluster", map);
  const views = { nepal: map.dataset.nepal.split(" ").map(Number), valley: map.dataset.valley.split(" ").map(Number) };
  let vb = views.nepal.slice();
  const place = () => {
    svg.setAttribute("viewBox", vb.join(" "));
    for (const p of pins) {
      p.style.left = ((+p.dataset.x - vb[0]) / vb[2]) * 100 + "%";
      p.style.top = ((+p.dataset.y - vb[1]) / vb[3]) * 100 + "%";
    }
  };
  const go = (name) => {
    const from = vb.slice(), to = views[name], t0 = performance.now(), dur = calm ? 0 : 900;
    map.dataset.view = name;
    $$("[data-view-btn]", map.closest("section")).forEach((b) => b.setAttribute("aria-pressed", b.dataset.viewBtn === name));
    const step = (t) => {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      vb = from.map((v, i) => v + (to[i] - v) * e);
      place();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  $$("[data-view-btn]", map.closest("section")).forEach((b) => b.addEventListener("click", () => go(b.dataset.viewBtn)));
  $(".cluster", map)?.addEventListener("click", () => go("valley"));
  place();
}

// Offer popup: shown when someone arrives from outside the site or reloads the page,
// not when they move between pages of the site or go back/forward.
const welcome = $("dialog.welcome");
const navType = (performance.getEntriesByType("navigation")[0] || {}).type;
let fromInside = false;
try { fromInside = new URL(document.referrer).origin === location.origin; } catch {}
if (welcome && (navType === "reload" || (navType !== "back_forward" && !fromInside))) {
  const open = () => {
    if (modal.open || welcome.open) return;
    if (document.hidden) { document.addEventListener("visibilitychange", open, { once: true }); return; }
    welcome.showModal();
  };
  addEventListener("load", () => setTimeout(open, 1500));
  const shut = () => welcome.close();
  $(".w-x", welcome).addEventListener("click", shut);
  $(".w-later", welcome).addEventListener("click", shut);
  $(".wa-btn", welcome).addEventListener("click", () => setTimeout(shut, 300));
  welcome.addEventListener("click", (e) => { if (e.target === welcome) shut(); });
}

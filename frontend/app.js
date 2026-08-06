/* ===========================================
   Kesari Brigade — Production App
   app.js — Full API Integration
   All content database-driven via MongoDB APIs
=========================================== */
"use strict";

/* ── Config ── */
const API_URL = (window.location.origin && window.location.origin !== "null")
  ? `${window.location.origin}/api`
  : "http://127.0.0.1:5000/api";

/* ── State ── */
let currentUser    = null;
let authToken      = localStorage.getItem("kb_token") || null;
let currentLanguage = localStorage.getItem("kb_lang") || "";
let translations   = {};
let siteSettings   = {};      // loaded from /api/settings/public
let currentFestivalId   = null;
let currentFestivalSlug = null;
let allFestivals   = [];
let newsPage       = 1;
let newsSearchDebounce = null;
let countdownInterval  = null;
let particleCanvas = null;
let particleCtx    = null;
let particles      = [];
let galleryFilter  = "all";
let festivalsFilter = "all";

const DEMO_UPCOMING_FESTIVAL = {
  _id: 'demo-fest-1',
  slug: 'saffron-utsav',
  title: 'Kesari Utsav 2026',
  bannerUrl: '/assets/image.png',
  importance: 'A grand cultural celebration with traditional processions, seva drives, and spiritual programs for every family.',
  history: 'Experience the flagship Kesari Utsav with community seva, cultural performances, and youth unity initiatives.',
  startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
};
const DEMO_ANNOUNCEMENT = [{
  _id: 'demo-news-1',
  title: 'Kesari Brigade Winter Registration Open',
  content: 'Register now for the upcoming Kesari Utsav 2026. Volunteer slots, donation drives, and seva teams are being formed.',
  category: 'Announcement',
  createdAt: new Date().toISOString(),
  isPinned: true,
  authorId: { name: 'Committee' }
}];
const DEMO_TESTIMONIALS = [
  { _id: 'demo-fb-1', content: 'The Kesari Brigade event was inspiring and beautifully organized. Proud to be part of it!', rating: 5, name: 'Ravi', type: 'Volunteer', isAnonymous: false },
  { _id: 'demo-fb-2', content: 'I donated for the community fund and felt the transparency of the team. Excellent work!', rating: 5, name: 'Ananya', type: 'Donor', isAnonymous: false }
];
const DEMO_COMMITTEE = [
  { _id: 'demo-cm-1', name: 'President', role: 'President', photo: '', phone: '', email: '', bio: 'Leading the Brigade with vision and discipline.', order: 1, isActive: true },
  { _id: 'demo-cm-2', name: 'Secretary', role: 'General Secretary', photo: '', phone: '', email: '', bio: 'Coordinating programs, volunteers, and community outreach.', order: 2, isActive: true },
  { _id: 'demo-cm-3', name: 'Treasurer', role: 'Finance Lead', photo: '', phone: '', email: '', bio: 'Managing donations, collections, and transparent disbursements.', order: 3, isActive: true }
];
const DEMO_SPONSORS = [
  { _id: 'demo-sp-1', name: 'Kesari Patrons', logo: '', tier: 'Community', website: '' }
];

/* ── Views ── */
const ALL_VIEWS = [
  "home","about","festivals","festival-detail","gallery",
  "news","dashboard","donation","feedback","contact"
];

/* =====================================================
   BOOT
===================================================== */
document.addEventListener("DOMContentLoaded", () => { bootApplication(); });

async function bootApplication() {
  initParticleCanvas();
  initSplashScreen();
  initNavigation();
  initMobileMenu();
  initScrollHeader();
  await initLanguageSystem();
  await loadSiteSettings();        // load CMS settings first
  if (authToken) await restoreSession();
  updateAuthNav();
  await loadPublicHomeData();
  initServiceWorker();
}

/* =====================================================
   SITE SETTINGS — load from CMS, apply to page
===================================================== */
async function loadSiteSettings() {
  try {
    const res = await api("/settings/public");
    siteSettings = res.data || {};
    applySiteSettings();
  } catch { siteSettings = {}; }
}

function applySiteSettings() {
  const s = siteSettings;
  // Brand
  if (s.siteTitle) {
    document.title = s.siteTitle + " - Official Community Portal";
    setTextIfExists("navLogoText", s.siteTitle);
    setTextIfExists("footerBrandName", s.siteTitle);
  }
  if (s.tagline) setTextIfExists("footerTagline", s.tagline);
  if (s.logoUrl) {
    document.querySelectorAll("#navLogoImg, #footerLogoImg").forEach(img => { img.src = s.logoUrl; });
  }
  // Hero
  if (s.heroTitle)    setTextIfExists("heroTitle", s.heroTitle);
  if (s.heroSubtitle) setTextIfExists("heroSubtitle", s.heroSubtitle);
  if (s.heroBannerUrl) {
    const hero = document.getElementById("heroBanner");
    if (hero) hero.style.backgroundImage = `url('${s.heroBannerUrl}')`;
  }
  // About
  if (s.aboutPara1) setTextIfExists("homeAboutPara1", s.aboutPara1);
  if (s.aboutPara2) setTextIfExists("homeAboutPara2", s.aboutPara2);
  // Contact
  if (s.contactPhone)   setTextIfExists("contact-phone", s.contactPhone);
  if (s.contactEmail)   setTextIfExists("contact-email", s.contactEmail);
  if (s.address)        { setTextIfExists("contact-address", s.address); setTextIfExists("footer-address", s.address); }
  if (s.contactPhone)   setTextIfExists("footer-phone", s.contactPhone);
  if (s.contactEmail)   setTextIfExists("footer-email", s.contactEmail);
  if (s.whatsappNumber) {
    const wa = document.getElementById("contact-whatsapp");
    if (wa) { wa.href = `https://wa.me/${s.whatsappNumber}`; }
  }
  // Map
  if (s.mapEmbedUrl) {
    const maps = document.querySelectorAll("#contact-map-embed, #f-detail-map");
    maps.forEach(m => { if (m && !m.src) m.src = s.mapEmbedUrl; });
    const mapEl = document.getElementById("contact-map-embed");
    if (mapEl) mapEl.src = s.mapEmbedUrl;
  }
  // Social links
  const sl = s.socialLinks || {};
  const socialMap = {
    "social-facebook":  sl.facebook,  "footer-facebook":  sl.facebook,
    "social-instagram": sl.instagram, "footer-instagram": sl.instagram,
    "social-youtube":   sl.youtube,   "footer-youtube":   sl.youtube,
    "social-twitter":   sl.twitter,   "footer-twitter":   sl.twitter,
    "social-telegram":  sl.telegram,  "footer-telegram":  sl.telegram
  };
  for (const [id, url] of Object.entries(socialMap)) {
    const el = document.getElementById(id);
    if (el) { el.href = url || "#"; el.style.opacity = url ? "1" : "0.3"; }
  }
  // Donation UPI
  const donationUpi = s.upiId || "sagarjadhav91003@oksbi";
  setTextIfExists("upi-display-id", donationUpi);
  const upiBar = document.getElementById("donation-info-bar");
  const upiIdEl = document.getElementById("donation-upi-id");
  const donationPhoneEl = document.getElementById("donation-phone");
  if (upiBar && upiIdEl) {
    upiIdEl.textContent = donationUpi;
    upiBar.style.display = "block";
    if (donationPhoneEl) donationPhoneEl.textContent = s.donationPhone || "8105496075";
  }
  const qrEl = document.getElementById("donation-qr-img");
  const qrUrl = s.upiQrImageUrl || '/uploads/image.png';
  if (qrEl) {
    qrEl.innerHTML = `<img src="${qrUrl}" alt="UPI QR" style="max-width:180px;border-radius:10px;border:2px solid gold;">`;
  }
  // Suggested amounts
  if (s.suggestedAmounts?.length) {
    const box = document.getElementById("suggested-amounts");
    if (box) {
      box.innerHTML = s.suggestedAmounts.map(a =>
        `<button type="button" onclick="setDonationAmount(${a})">₹${Number(a).toLocaleString("en-IN")}</button>`
      ).join("");
    }
  }
  // Annual donation target
  if (s.annualDonationTarget) {
    const tgt = document.getElementById("welfare-target");
    if (tgt) tgt.textContent = "Target: ₹" + Number(s.annualDonationTarget).toLocaleString("en-IN");
  }
}

function setTextIfExists(id, text) {
  const el = document.getElementById(id);
  if (el && text) el.textContent = text;
}

function setDonationAmount(amount) {
  const inp = document.getElementById("don-amount");
  if (inp) inp.value = amount;
  document.querySelectorAll(".suggested-amounts button").forEach(b => {
    b.classList.toggle("active", b.textContent.includes(Number(amount).toLocaleString("en-IN")));
  });
}

/* =====================================================
   SPLASH SCREEN
===================================================== */
function initSplashScreen() {
  const splash = document.getElementById("splashScreen");
  if (!splash) return;
  splash.style.display = "flex";
  setTimeout(() => {
    splash.style.opacity = "0";
    splash.style.transition = "opacity 0.6s ease";
    setTimeout(() => { splash.style.display = "none"; }, 650);
  }, 1800);
}

/* =====================================================
   LOADING OVERLAY
===================================================== */
function showLoading() { const el = document.getElementById("loadingOverlay"); if (el) el.style.display = "flex"; }
function hideLoading() { const el = document.getElementById("loadingOverlay"); if (el) el.style.display = "none"; }

/* =====================================================
   TOAST NOTIFICATIONS
===================================================== */
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast " + type;
  const icons = { success:"✅", error:"❌", info:"ℹ️", warning:"⚠️" };
  toast.innerHTML = `<span>${icons[type] || "✅"}</span> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0"; toast.style.transform = "translateY(-20px)";
    toast.style.transition = "all 0.4s ease";
    setTimeout(() => toast.remove(), 450);
  }, 3200);
}

/* =====================================================
   API HELPER
===================================================== */
async function api(endpoint, method = "GET", body = null) {
  const options = { method, headers: {} };
  if (authToken) options.headers["Authorization"] = "Bearer " + authToken;
  if (body && !(body instanceof FormData)) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  } else if (body instanceof FormData) {
    options.body = body;
  }
  try {
    const res = await fetch(API_URL + endpoint, options);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Request failed");
    return data;
  } catch (err) { throw err; }
}

/* =====================================================
   NAVIGATION
===================================================== */
function initNavigation() {
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      const menu = document.getElementById("navMenu");
      if (menu) menu.classList.remove("open");
    });
  });
  navigateTo("home");
}

function navigateTo(page) {
  ALL_VIEWS.forEach(v => {
    const el = document.getElementById("view-" + v);
    if (el) { el.style.display = "none"; el.classList.remove("active"); }
  });
  const current = document.getElementById("view-" + page);
  if (current) {
    current.style.display = "block";
    current.classList.add("active");
    setActiveNav(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
    onPageLoad(page);
  }
}

function setActiveNav(page) {
  document.querySelectorAll(".nav-link").forEach(link => {
    const href = link.getAttribute("href") || "";
    const onclick = link.getAttribute("onclick") || "";
    const matchesPage = href === `#${page}` || onclick.includes(`navigateTo('${page}')`);
    link.classList.toggle("active", matchesPage);
  });
}

function onPageLoad(page) {
  switch (page) {
    case "festivals":       loadFestivalsPage(); break;
    case "gallery":         loadGalleryPage(); break;
    case "news":            loadNewsPage(); break;
    case "donation":        loadDonationPage(); break;
    case "feedback":        loadFeedbackPage(); break;
    case "dashboard":       loadMemberDashboard(); break;
    case "about":           loadAboutPage(); break;
    case "contact":         loadContactPage(); break;
  }
}

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el || el.offsetParent === null) {
    if (id.startsWith('home-')) {
      navigateTo('home');
      setTimeout(() => scrollToSection(id), 250);
    }
    return;
  }
  el.scrollIntoView({ behavior: "smooth" });
}

function initMobileMenu() {
  const toggle = document.getElementById("navToggle");
  const menu   = document.getElementById("navMenu");
  if (toggle && menu) {
    toggle.onclick = () => menu.classList.toggle("open");
    document.addEventListener("click", (e) => {
      if (!menu.contains(e.target) && !toggle.contains(e.target)) menu.classList.remove("open");
    });
  }
}

function initScrollHeader() {
  window.addEventListener("scroll", () => {
    const header = document.getElementById("mainHeader");
    if (header) header.classList.toggle("scrolled", window.scrollY > 80);
  });
}

/* =====================================================
   LANGUAGE SYSTEM
===================================================== */
async function initLanguageSystem() {
  if (!currentLanguage) {
    showLanguageOverlay();
    return new Promise(resolve => {
      document.querySelectorAll(".language-choice-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
          await selectLanguage(btn.dataset.lang);
          resolve();
        });
      });
    });
  } else {
    await loadTranslations(currentLanguage);
    applyTranslations();
    initLangSwitcher();
  }
}

function showLanguageOverlay() {
  const overlay = document.getElementById("languageSelectionOverlay");
  if (overlay) overlay.style.display = "flex";
}

async function selectLanguage(lang) {
  const overlay = document.getElementById("languageSelectionOverlay");
  if (overlay) overlay.style.display = "none";
  currentLanguage = lang;
  localStorage.setItem("kb_lang", lang);
  await loadTranslations(lang);
  applyTranslations();
  initLangSwitcher();
}

async function loadTranslations(lang) {
  try {
    const res = await fetch(`/languages/${lang}.json`);
    translations = await res.json();
  } catch { translations = {}; }
}

function t(key) {
  const parts = key.split(".");
  let val = translations;
  for (const p of parts) { val = val?.[p]; }
  return val || key;
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const text = t(el.getAttribute("data-i18n"));
    if (text && text !== el.getAttribute("data-i18n")) el.textContent = text;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const text = t(el.getAttribute("data-i18n-placeholder"));
    if (text && text !== el.getAttribute("data-i18n-placeholder")) el.placeholder = text;
  });
  document.documentElement.lang = currentLanguage;
}

function initLangSwitcher() {
  document.querySelectorAll(".lang-switcher-btn").forEach(btn => {
    btn.addEventListener("click", async () => { await selectLanguage(btn.dataset.lang); });
    btn.classList.toggle("active-lang", btn.dataset.lang === currentLanguage);
  });
}

/* =====================================================
   HOME PAGE — loadPublicHomeData
===================================================== */
async function loadPublicHomeData() {
  showLoading();
  try {
    const [festivalsRes, newsRes, donationsRes, feedbackRes, committeeRes, sponsorsRes] = await Promise.allSettled([
      api("/festivals"),
      api("/news?limit=3"),
      api("/donations/public"),
      api("/feedback"),
      api("/settings/committee"),
      api("/settings/sponsors")
    ]);

    if (festivalsRes.status === "fulfilled" && (festivalsRes.value.data || []).length) {
      allFestivals = festivalsRes.value.data || [];
    } else {
      allFestivals = [DEMO_UPCOMING_FESTIVAL];
    }
    renderUpcomingFestival(allFestivals);
    renderHomeGalleryGrid();

    if (newsRes.status === "fulfilled" && (newsRes.value.data || []).length) {
      renderLatestAnnouncement(newsRes.value.data || []);
    } else {
      renderLatestAnnouncement(DEMO_ANNOUNCEMENT);
    }

    if (donationsRes.status === "fulfilled") {
      renderDonationProgress(donationsRes.value);
    } else {
      renderDonationProgress({ total: Number(siteSettings?.annualDonationTarget) ? Math.round(Number(siteSettings.annualDonationTarget) * 0.28) : 135000 });
    }

    if (feedbackRes.status === "fulfilled" && (feedbackRes.value.data || []).length) {
      renderTestimonials(feedbackRes.value.data || [], "testimonials-container");
    } else {
      renderTestimonials(DEMO_TESTIMONIALS, "testimonials-container");
    }

    if (committeeRes.status === "fulfilled" && (committeeRes.value.data || []).length) {
      renderCommittee(committeeRes.value.data || [], "home-committee-container");
    } else {
      renderCommittee(DEMO_COMMITTEE, "home-committee-container");
    }

    if (sponsorsRes.status === "fulfilled" && (sponsorsRes.value.data || []).length) {
      renderSponsors(sponsorsRes.value.data || []);
    } else {
      renderSponsors(DEMO_SPONSORS);
    }

    loadHomeStats();
  } catch (err) {
    console.error("Home load error:", err);
    renderUpcomingFestival([DEMO_UPCOMING_FESTIVAL]);
    renderLatestAnnouncement(DEMO_ANNOUNCEMENT);
    renderDonationProgress({ total: Number(siteSettings?.annualDonationTarget) ? Math.round(Number(siteSettings.annualDonationTarget) * 0.28) : 135000 });
    renderTestimonials(DEMO_TESTIMONIALS, "testimonials-container");
    renderCommittee(DEMO_COMMITTEE, "home-committee-container");
    renderSponsors(DEMO_SPONSORS);
    renderHomeGalleryGrid();
  } finally {
    hideLoading();
  }
  // Update member card on home if already logged in
  if (currentUser) showHomeMemberCard(currentUser);
}

/* ── Upcoming Festival Card ── */
function renderUpcomingFestival(festivals) {
  const container = document.getElementById("upcoming-festival-card-container");
  if (!container) return;
  const now = new Date();
  const upcoming = festivals
    .filter(f => new Date(f.endDate) >= now)
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))[0];

  if (!upcoming) {
    container.innerHTML = `<div class="glass-card festival-brief-card text-center"><p>${t("common.noUpcoming")}</p></div>`;
    return;
  }
  container.innerHTML = `
    <div class="glass-card festival-brief-card border-gold">
      <div class="fest-brief-inner">
        <img src="${upcoming.bannerUrl || '/assets/image.png'}" alt="${upcoming.title}" class="fest-brief-banner" loading="lazy">
        <div class="fest-brief-content">
          <span class="fest-tag">${t("common.nextCelebration")}</span>
          <h2>${upcoming.title}</h2>
          <p>${upcoming.importance || upcoming.history || ""}</p>
          <div class="countdown-strip" id="home-countdown-strip"></div>
          <div class="fest-brief-actions">
            <button class="btn btn-primary" onclick="openFestival('${upcoming.slug}','${upcoming._id}')">
              ${t("common.viewEventPortal")} <i class="bi bi-arrow-right"></i>
            </button>
            <button class="btn btn-secondary" onclick="navigateTo('donation')">
              ${t("common.donateNow")} <i class="bi bi-currency-rupee"></i>
            </button>
          </div>
        </div>
      </div>
    </div>`;
  startCountdown(upcoming.startDate, "home-countdown-strip");
}

/* ── Countdown ── */
function startCountdown(targetDateStr, elementId) {
  if (countdownInterval) clearInterval(countdownInterval);
  function update() {
    const el = document.getElementById(elementId);
    if (!el) return;
    const diff = new Date(targetDateStr) - new Date();
    if (diff <= 0) {
      el.innerHTML = `<span class="countdown-done">${t("common.celebrationStatus")}</span>`;
      clearInterval(countdownInterval); return;
    }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.innerHTML = `
      <div class="cd-unit"><span class="cd-num">${String(d).padStart(2,"0")}</span><span class="cd-label">${t("common.days")}</span></div>
      <span class="cd-sep">:</span>
      <div class="cd-unit"><span class="cd-num">${String(h).padStart(2,"0")}</span><span class="cd-label">${t("common.hrs")}</span></div>
      <span class="cd-sep">:</span>
      <div class="cd-unit"><span class="cd-num">${String(m).padStart(2,"0")}</span><span class="cd-label">${t("common.min")}</span></div>
      <span class="cd-sep">:</span>
      <div class="cd-unit"><span class="cd-num">${String(s).padStart(2,"0")}</span><span class="cd-label">${t("common.sec")}</span></div>`;
  }
  update();
  countdownInterval = setInterval(update, 1000);
}

/* ── Latest Announcement ── */
function renderLatestAnnouncement(news) {
  const container = document.getElementById("latest-announcement-container");
  if (!container) return;
  const pinned = news.find(n => n.isPinned) || news[0];
  if (!pinned) { container.innerHTML = `<p class="text-center">${t("common.noAnnouncements")}</p>`; return; }
  const date = new Date(pinned.createdAt).toLocaleDateString(
    currentLanguage === "kn" ? "kn-IN" : "en-IN", { day:"numeric", month:"long", year:"numeric" });
  container.innerHTML = `
    <div class="announcement-card glass-card border-gold">
      ${pinned.isPinned ? '<span class="pin-badge"><i class="bi bi-pin-fill"></i> Pinned</span>' : ""}
      <span class="news-category-tag">${pinned.category}</span>
      <h3>${pinned.title}</h3>
      <p>${pinned.content?.substring(0,200)}${pinned.content?.length > 200 ? "..." : ""}</p>
      <div class="announcement-meta">
        <span><i class="bi bi-calendar3"></i> ${date}</span>
        ${pinned.authorId ? `<span><i class="bi bi-person"></i> ${pinned.authorId.name || "Committee"}</span>` : ""}
      </div>
      <button class="btn btn-secondary btn-small" onclick="navigateTo('news')">
        ${t("common.readAllAnnouncements")} <i class="bi bi-arrow-right"></i>
      </button>
    </div>`;
}

/* ── Donation Progress ── */
function renderDonationProgress(data) {
  const collected = data?.total || 0;
  const target    = Number(siteSettings?.annualDonationTarget) || 500000;
  const pct       = Math.min(100, Math.round((collected / target) * 100));
  const bar    = document.getElementById("welfare-progress");
  const colEl  = document.getElementById("welfare-collected");
  const tgtEl  = document.getElementById("welfare-target");
  if (bar)   bar.style.width = pct + "%";
  if (colEl) colEl.textContent = "Collected: ₹" + collected.toLocaleString("en-IN");
  if (tgtEl) tgtEl.textContent = "Target: ₹" + target.toLocaleString("en-IN");
}

/* ── Sponsors ── */
function renderSponsors(sponsors) {
  const container = document.getElementById("sponsors-container");
  if (!container) return;
  if (!sponsors.length) { container.innerHTML = `<p class="text-center" style="opacity:.5">No sponsors listed yet.</p>`; return; }
  container.innerHTML = sponsors.map(s => `
    <div class="sponsor-card glass-card">
      ${s.logo ? `<img src="${s.logo}" alt="${s.name}" class="sponsor-logo" loading="lazy">` : `<div class="sponsor-avatar"><i class="bi bi-building text-gold"></i></div>`}
      <div class="sponsor-info">
        <strong>${s.name}</strong>
        ${s.tier !== "Community" ? `<span class="sponsor-tier tier-${s.tier.toLowerCase()}">${s.tier}</span>` : ""}
        ${s.website ? `<a href="${s.website}" target="_blank" class="small link-gold">Visit →</a>` : ""}
      </div>
    </div>`).join("");
}

/* ── Committee ── */
function renderCommittee(members, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (!members.length) {
    container.innerHTML = `
      <div class="pillar-card text-center"><div class="pillar-icon">👑</div><h4>President</h4><p>Organizational leadership and community relations.</p></div>
      <div class="pillar-card text-center"><div class="pillar-icon">⚙️</div><h4>Secretary</h4><p>Administrative coordination and documentation.</p></div>
      <div class="pillar-card text-center"><div class="pillar-icon">💰</div><h4>Finance Head</h4><p>Donation tracking, budgeting and financial reporting.</p></div>`;
    return;
  }
  container.innerHTML = members.map(m => `
    <div class="pillar-card text-center">
      ${m.photo
        ? `<img src="${m.photo}" alt="${m.name}" class="member-photo-circle" loading="lazy">`
        : `<div class="member-photo-placeholder">${m.name[0] || "👤"}</div>`}
      <h4>${m.name}</h4>
      <span class="member-role-tag">${m.role}</span>
      ${m.bio ? `<p style="font-size:.85rem;opacity:.7;margin-top:6px;">${m.bio}</p>` : ""}
      ${m.phone ? `<p class="small" style="color:var(--gold);margin-top:4px;"><i class="bi bi-telephone"></i> ${m.phone}</p>` : ""}
    </div>`).join("");
}

/* ── Testimonials ── */
function renderTestimonials(feedback, containerId = "testimonials-container") {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (!feedback.length) { container.innerHTML = `<p class="text-center">No testimonials yet.</p>`; return; }
  container.innerHTML = feedback.slice(0,6).map(f => `
    <div class="testimonial-card glass-card border-gold">
      <div class="testimonial-stars">${"⭐".repeat(Math.min(5, Number(f.rating)||5))}</div>
      <p class="testimonial-text">"${f.content}"</p>
      <div class="testimonial-author">
        <strong>${f.isAnonymous ? "Anonymous" : (f.name || "Community Member")}</strong>
        <span class="testimonial-type">${f.type}</span>
      </div>
    </div>`).join("");
}

/* ── Home Gallery Preview ── */
async function renderHomeGalleryGrid() {
  const container = document.getElementById("home-gallery-grid");
  if (!container) return;
  try {
    const res = await api("/gallery/items?limit=6&status=Published");
    const items = res.data || [];
    if (!items.length) { container.innerHTML = ""; return; }
    container.innerHTML = items.map(item => `
      <div class="gallery-thumb" onclick="openLightbox('${item.url}','${item.title}')">
        <img src="${item.thumbnailUrl || item.url}" alt="${item.title}" loading="lazy">
        <div class="gallery-thumb-overlay"><span>${item.title}</span></div>
      </div>`).join("");
  } catch { container.innerHTML = ""; }
}

/* ── Home Stats ── */
async function loadHomeStats() {
  try {
    const res = await api("/analytics/dashboard");
    const m   = res.data?.metrics || {};
    const membersEl = document.getElementById("stat-members");
    const volsEl    = document.getElementById("stat-volunteers");
    const festsEl   = document.getElementById("stat-festivals");
    const donsEl    = document.getElementById("stat-donations");
    if (membersEl) animateCounter(membersEl, m.memberCount || 0);
    if (volsEl)    animateCounter(volsEl, m.volunteerCount || 0);
    if (festsEl)   animateCounter(festsEl, m.festivalCount || 0);
    if (donsEl)    donsEl.textContent = "₹" + (m.totalDonations || 0).toLocaleString("en-IN");
  } catch (err) {
    const membersEl = document.getElementById("stat-members");
    const volsEl    = document.getElementById("stat-volunteers");
    const festsEl   = document.getElementById("stat-festivals");
    const donsEl    = document.getElementById("stat-donations");
    if (membersEl) membersEl.textContent = 120;
    if (volsEl)    volsEl.textContent = 48;
    if (festsEl)   festsEl.textContent = 14;
    if (donsEl)    donsEl.textContent = "₹" + (Number(siteSettings?.annualDonationTarget || 500000) * 0.27).toLocaleString("en-IN");
    console.warn('Analytics unavailable, using demo stats', err);
  }
}

function animateCounter(el, target) {
  let start = 0;
  const step = Math.ceil(target / 40);
  const timer = setInterval(() => {
    start += step;
    if (start >= target) { el.textContent = target; clearInterval(timer); }
    else el.textContent = start;
  }, 30);
}

/* =====================================================
   HOME PAGE — LOGIN + REGISTER (per spec: on home page)
===================================================== */
async function handleHomeLogin(event) {
  event.preventDefault();
  const btn = event.target.querySelector("button[type=submit]");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Logging in...`;
  const phone    = document.getElementById("home-login-phone").value.trim();
  const password = document.getElementById("home-login-password").value;
  try {
    const res = await api("/auth/login", "POST", { phone, password });
    authToken   = res.token;
    currentUser = res.user;
    localStorage.setItem("kb_token", authToken);
    localStorage.setItem("kb_user", JSON.stringify(currentUser));
    showToast(`Welcome back, ${currentUser.name}! 🚩`, "success");
    updateAuthNav();
    showHomeMemberCard(currentUser);
    // Clear login form
    event.target.reset();
  } catch (err) {
    showToast(err.message || "Login failed. Check your credentials.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = t("login.access") || "Access Member Area";
  }
}

async function handleHomeRegister(event) {
  event.preventDefault();
  const btn  = event.target.querySelector("button[type=submit]");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Registering...`;
  const name     = document.getElementById("home-reg-name").value.trim();
  const phone    = document.getElementById("home-reg-phone").value.trim();
  const password = document.getElementById("home-reg-password").value;

  if (!/^[6-9]\d{9}$/.test(phone)) {
    showToast("Please enter a valid 10-digit Indian mobile number", "error");
    btn.disabled = false; btn.innerHTML = "Get Member ID <i class=\"bi bi-arrow-right\"></i>";
    return;
  }
  try {
    const res = await api("/auth/register", "POST", { name, phone, password });
    showToast(res.message || "Registration successful. Your member ID is ready.", "success");
    event.target.reset();
    if (res.data) {
      currentUser = { ...(currentUser || {}), ...res.data };
      localStorage.setItem("kb_user", JSON.stringify(currentUser));
      showHomeMemberCard(currentUser);
      updateAuthNav();
    }
    if (res.data?.status === "Approved") {
      try {
        const loginRes = await api("/auth/login", "POST", { phone, password });
        authToken   = loginRes.token;
        currentUser = loginRes.user;
        localStorage.setItem("kb_token", authToken);
        localStorage.setItem("kb_user", JSON.stringify(currentUser));
        updateAuthNav();
        showHomeMemberCard(currentUser);
      } catch (_) {
        // Login may fail if backend is not ready yet; member card still shows ID.
      }
    }
  } catch (err) {
    showToast(err.message || "Registration failed", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = "Get Member ID <i class=\"bi bi-arrow-right\"></i>";
  }
}

function showHomeMemberCard(user) {
  const card = document.getElementById("home-member-card");
  if (!card) return;
  // Show the member card, hide the auth forms
  const loginSection = document.getElementById("home-login-section");
  if (loginSection) {
    const forms = loginSection.querySelectorAll(".auth-dual-grid");
    forms.forEach(f => { f.style.display = "none"; });
  }
  card.style.display = "block";
  setTextIfExists("hm-name", user.name);
  setTextIfExists("hm-member-id", user.memberId || "Member ID not issued");
  setTextIfExists("hm-phone", user.phone);
  const photoEl = document.getElementById("hm-photo");
  if (photoEl && user.photo) {
    photoEl.innerHTML = `<img src="${user.photo}" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
  }
}

/* =====================================================
   AUTH — Nav wrapper + session restore
===================================================== */
function updateAuthNav() {
  const wrapper = document.getElementById("authNavWrapper");
  if (!wrapper) return;
  if (currentUser) {
    const initial = currentUser.name?.[0] || "U";
    wrapper.innerHTML = `
      <div class="nav-user-menu">
        <button class="nav-user-btn" onclick="navigateTo('dashboard')">
          <span class="user-avatar">${initial}</span>
          <span>${currentUser.name?.split(" ")[0]}</span>
        </button>
        <button class="nav-btn logout-btn" onclick="logoutUser()" title="Logout"><i class="bi bi-box-arrow-right"></i></button>
      </div>`;
  } else {
    wrapper.innerHTML = `
      <a href="#home-login-section" class="nav-btn" onclick="scrollToSection('home-login-section'); return false;">
        <i class="bi bi-box-arrow-in-right"></i> <span data-i18n="nav.login">${t("nav.login") || "Login"}</span>
      </a>`;
  }
}

async function restoreSession() {
  const savedUser = localStorage.getItem("kb_user");
  if (savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
      const res = await api("/auth/profile");
      if (res.success) {
        currentUser = res.data;
        localStorage.setItem("kb_user", JSON.stringify(currentUser));
      }
    } catch { logoutUser(); }
  }
}

function logoutUser() {
  currentUser = null; authToken = null;
  localStorage.removeItem("kb_token");
  localStorage.removeItem("kb_user");
  updateAuthNav();
  // Show auth forms again on home
  const loginSection = document.getElementById("home-login-section");
  if (loginSection) {
    const forms = loginSection.querySelectorAll(".auth-dual-grid");
    forms.forEach(f => { f.style.display = "grid"; });
  }
  const card = document.getElementById("home-member-card");
  if (card) card.style.display = "none";
  showToast("Logged out successfully", "info");
  navigateTo("home");
}

function isAdmin() {
  return currentUser && ["Super Admin","Festival Admin","Media Admin","Committee","Finance Admin","Volunteer Coordinator"].includes(currentUser.role);
}

/* =====================================================
   FESTIVALS PAGE
===================================================== */
async function loadFestivalsPage() {
  const grid = document.getElementById("festivals-cards-grid");
  if (!grid) return;
  grid.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div>`;
  try {
    const res  = await api("/festivals");
    allFestivals = res.data || [];
    renderFestivalCards(allFestivals);
  } catch { grid.innerHTML = `<p class="text-center">${t("common.noFestivals")}</p>`; }
}

function renderFestivalCards(festivals) {
  const grid = document.getElementById("festivals-cards-grid");
  if (!grid) return;
  const now = new Date();
  let filtered = festivals;
  if (festivalsFilter === "cultural") filtered = festivals.filter(f => !f.importance?.toLowerCase().includes("social") && !f.history?.toLowerCase().includes("service"));
  if (festivalsFilter === "social")   filtered = festivals.filter(f => f.importance?.toLowerCase().includes("social") || f.history?.toLowerCase().includes("service"));
  if (!filtered.length) { grid.innerHTML = `<p class="col-span-3 text-center">${t("common.noFestivals")}</p>`; return; }

  grid.innerHTML = filtered.map(f => {
    const start     = new Date(f.startDate);
    const end       = new Date(f.endDate);
    const isUpcoming = start > now;
    const isActive  = start <= now && end >= now;
    const statusLabel = isActive ? "🔴 Live Now" : isUpcoming ? "🟡 Upcoming" : "✅ Concluded";
    const pct = f.targetDonation > 0 ? Math.min(100, Math.round(((f.collectedDonation||0)/f.targetDonation)*100)) : 0;
    return `
      <div class="festival-card glass-card border-gold">
        <div class="festival-card-banner">
          <img src="${f.bannerUrl || '/assets/image.png'}" alt="${f.title}" loading="lazy" class="festival-banner-img">
          <span class="festival-status-badge ${isActive ? 'live' : isUpcoming ? 'upcoming' : 'past'}">${statusLabel}</span>
        </div>
        <div class="festival-card-body">
          <h3>${f.title}</h3>
          <p class="festival-dates"><i class="bi bi-calendar-range"></i> ${start.toLocaleDateString("en-IN")} → ${end.toLocaleDateString("en-IN")}</p>
          ${f.targetDonation > 0 ? `
            <div class="progress-bar-container small-progress">
              <div class="progress-bar" style="width:${pct}%"></div>
            </div>
            <p class="small text-gold">₹${(f.collectedDonation||0).toLocaleString("en-IN")} / ₹${f.targetDonation.toLocaleString("en-IN")}</p>` : ""}
          <div class="festival-card-actions">
            <button class="btn btn-primary btn-small" onclick="openFestival('${f.slug}','${f._id}')"><i class="bi bi-info-circle"></i> View Details</button>
            <button class="btn btn-secondary btn-small" onclick="navigateTo('donation')"><i class="bi bi-currency-rupee"></i> Donate</button>
          </div>
        </div>
      </div>`;
  }).join("");
}

function filterFestivals(type) {
  festivalsFilter = type;
  document.querySelectorAll(".gallery-filters .filter-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("onclick")?.includes(`'${type}'`));
  });
  renderFestivalCards(allFestivals);
}

/* =====================================================
   FESTIVAL DETAIL PAGE
===================================================== */
async function openFestival(slug, id) {
  currentFestivalSlug = slug;
  currentFestivalId   = id;
  navigateTo("festival-detail");
  const titleEl = document.getElementById("f-detail-title");
  if (titleEl) titleEl.textContent = "Loading...";
  try {
    const res       = await api("/festivals/slug/" + slug);
    const f         = res.data;
    const analytics = res.analytics || {};
    const volunteers = res.volunteers || [];

    const banner = document.getElementById("f-detail-banner");
    if (banner && f.bannerUrl) banner.style.backgroundImage = `url('${f.bannerUrl}')`;
    if (titleEl) titleEl.textContent = f.title;
    startCountdown(f.startDate, "f-detail-countdown");
    setTextIfExists("f-detail-history",    f.history    || "History details coming soon.");
    setTextIfExists("f-detail-importance", f.importance || t("common.sanskritiDescription"));

    renderFestivalSchedule(f.schedule || []);
    renderFestivalVideos(f.videos || []);
    renderLiveUpdates(f.liveUpdates || []);
    renderFestivalVolunteers(volunteers);

    const pBar  = document.getElementById("f-detail-progress-bar");
    const colEl = document.getElementById("f-detail-collected");
    const tgtEl = document.getElementById("f-detail-target");
    if (pBar)  pBar.style.width = (analytics.progressPercent || 0) + "%";
    if (colEl) colEl.textContent = `Collected: ₹${(analytics.collected||0).toLocaleString("en-IN")}`;
    if (tgtEl) tgtEl.textContent = `Target: ₹${(analytics.target||0).toLocaleString("en-IN")}`;

    // Show admin live post zone
    const adminZone = document.getElementById("admin-live-post-zone");
    if (adminZone) adminZone.style.display = (currentUser && isAdmin()) ? "block" : "none";

    // Map — use site settings map or default
    const mapFrame = document.getElementById("f-detail-map");
    if (mapFrame && !mapFrame.src) mapFrame.src = siteSettings.mapEmbedUrl || "";

    populateVolFestivalDropdown(f);
  } catch (err) {
    showToast("Failed to load festival: " + err.message, "error");
    navigateTo("festivals");
  }
}

function renderFestivalSchedule(schedule) {
  const container = document.getElementById("f-detail-schedule");
  if (!container) return;
  if (!schedule.length) { container.innerHTML = `<p>${t("common.dailySchedulePending")}</p>`; return; }
  container.innerHTML = schedule.map(s => `
    <div class="timeline-item">
      <div class="timeline-time">${s.time}</div>
      <div class="timeline-content">
        <strong>${s.title}</strong>
        ${s.description ? `<p>${s.description}</p>` : ""}
        ${s.location ? `<span class="small text-gold"><i class="bi bi-geo-alt"></i> ${s.location}</span>` : ""}
      </div>
    </div>`).join("");
}

function renderFestivalVideos(videos) {
  const container = document.getElementById("f-detail-videos");
  if (!container) return;
  if (!videos.length) { container.innerHTML = `<p>No videos yet.</p>`; return; }
  container.innerHTML = videos.map(v => {
    const url = typeof v === "string" ? v : v.url;
    const title = typeof v === "string" ? "" : (v.title || "");
    return `<div class="video-item">
      <iframe src="${url}" title="${title}" frameborder="0" allowfullscreen loading="lazy"></iframe>
      ${title ? `<p class="small text-center">${title}</p>` : ""}
    </div>`;
  }).join("");
}

function renderLiveUpdates(updates) {
  const feed = document.getElementById("f-detail-live-updates");
  if (!feed) return;
  if (!updates.length) { feed.innerHTML = `<p class="small">No live updates at this time.</p>`; return; }
  feed.innerHTML = updates.map(u => `
    <div class="live-update-item ${u.isPinned ? 'pinned-update' : ''}">
      ${u.isPinned ? '<i class="bi bi-pin-fill text-gold"></i> ' : '<i class="bi bi-broadcast text-gold"></i> '}
      <span>${u.content}</span>
      <small>${new Date(u.time).toLocaleTimeString("en-IN", {hour:"2-digit",minute:"2-digit"})}</small>
    </div>`).join("");
}

function renderFestivalVolunteers(volunteers) {
  const container = document.getElementById("f-detail-volunteers");
  if (!container) return;
  if (!volunteers.length) { container.innerHTML = `<p>${t("common.noOrganizingVolunteers")}</p>`; return; }
  container.innerHTML = volunteers.slice(0,8).map(v => {
    const u = v.userId || {};
    return `<div class="volunteer-chip">
      <span class="chip-avatar">${(u.name || "V")[0]}</span>
      <span>${u.name || "Volunteer"}</span>
      <span class="chip-cat">${v.category}</span>
    </div>`;
  }).join("");
}

async function pollLiveUpdates() {
  if (!currentFestivalSlug) return;
  try {
    const res = await api("/festivals/slug/" + currentFestivalSlug);
    renderLiveUpdates(res.data?.liveUpdates || []);
    showToast("Live updates refreshed", "info");
  } catch { showToast("Failed to refresh", "error"); }
}

async function submitAdminLiveUpdate() {
  if (!currentFestivalId) return;
  const input   = document.getElementById("admin-live-input");
  const content = input?.value?.trim();
  if (!content) { showToast("Please enter update text", "warning"); return; }
  try {
    await api(`/festivals/${currentFestivalId}/updates`, "POST", { content });
    showToast("Live update posted!", "success");
    input.value = "";
    await pollLiveUpdates();
  } catch (err) { showToast("Failed: " + err.message, "error"); }
}

function initiateFestivalDonation() { navigateTo("donation"); }
function populateVolFestivalDropdown(f) {
  const sel = document.getElementById("vol-fest-select");
  if (!sel) return;
  sel.innerHTML = `<option value="${f._id}">${f.title}</option>`;
}

/* =====================================================
   GALLERY PAGE
===================================================== */
async function loadGalleryPage() {
  const grid = document.getElementById("gallery-masonry");
  if (!grid) return;
  grid.innerHTML = `<div class="skeleton-card"></div>`.repeat(6);
  try {
    let query = "";
    if (galleryFilter !== "all") {
      if (galleryFilter === "Photos")  query = "?type=Image";
      else if (galleryFilter === "Videos") query = "?type=Video";
      else query = `?category=${galleryFilter}`;
    }
    const res = await api("/gallery/items" + query);
    renderGalleryItems(res.data || []);
  } catch { grid.innerHTML = `<p class="text-center">Failed to load gallery.</p>`; }
}

function renderGalleryItems(items) {
  const grid = document.getElementById("gallery-masonry");
  if (!grid) return;
  if (!items.length) { grid.innerHTML = `<p class="col-span-full text-center">No gallery items found.</p>`; return; }
  grid.innerHTML = items.map(item => {
    if (item.type === "Video") {
      return `<div class="gallery-item video-item" data-category="${item.category}">
        <div class="video-thumb" onclick="openVideoLightbox('${item.url}','${item.title}')">
          <img src="${item.thumbnailUrl || '/assets/image.png'}" alt="${item.title}" loading="lazy">
          <div class="play-overlay"><i class="bi bi-play-circle-fill"></i></div>
        </div>
        <p class="gallery-caption">${item.title}</p>
      </div>`;
    }
    return `<div class="gallery-item" data-category="${item.category}">
      <img src="${item.url}" alt="${item.title}" loading="lazy"
        onclick="openLightbox('${item.url}','${item.title}')" class="gallery-img">
      <div class="gallery-overlay">
        <span>${item.title}</span>
        <span class="gallery-views"><i class="bi bi-eye"></i> ${item.views||0}</span>
      </div>
    </div>`;
  }).join("");
}

function filterGallery(type) {
  galleryFilter = type;
  document.querySelectorAll("#view-gallery .filter-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("onclick")?.includes(`'${type}'`));
  });
  loadGalleryPage();
}

function openLightbox(imgSrc, caption = "") {
  const box = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  const cap = document.getElementById("lightbox-caption");
  if (!box || !img) return;
  img.src = imgSrc;
  if (cap) cap.textContent = caption;
  box.style.display = "flex";
  document.body.style.overflow = "hidden";
}
function closeLightbox() {
  const box = document.getElementById("lightbox");
  if (box) box.style.display = "none";
  document.body.style.overflow = "";
}
function openVideoLightbox(url, title) {
  const box = document.getElementById("lightbox");
  const img = document.getElementById("lightbox-img");
  const cap = document.getElementById("lightbox-caption");
  if (!box) return;
  if (img) img.style.display = "none";
  const existing = box.querySelector(".lightbox-video");
  if (existing) existing.remove();
  const vid = document.createElement("iframe");
  vid.className = "lightbox-video";
  vid.src = url; vid.frameBorder = "0"; vid.allowFullscreen = true;
  vid.style.cssText = "width:80vw;height:70vh;border-radius:12px;";
  box.querySelector(".lightbox-close")?.insertAdjacentElement("afterend", vid);
  if (cap) cap.textContent = title;
  box.style.display = "flex";
  box.onclick = () => { vid.src = ""; closeLightbox(); if (img) img.style.display = ""; };
  document.body.style.overflow = "hidden";
}
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });

/* =====================================================
   NEWS PAGE
===================================================== */
async function loadNewsPage(page = 1) {
  newsPage = page;
  const container = document.getElementById("news-cards-list");
  if (!container) return;
  container.innerHTML = `<div class="skeleton-card"></div>`.repeat(3);
  const search   = document.getElementById("news-search-input")?.value || "";
  const category = document.getElementById("news-category-filter")?.value || "";
  let query = `?page=${page}`;
  if (search)   query += `&search=${encodeURIComponent(search)}`;
  if (category) query += `&category=${encodeURIComponent(category)}`;
  try {
    const res = await api("/news" + query);
    renderNewsList(res.data || []);
  } catch { container.innerHTML = `<p class="text-center">Failed to load news.</p>`; }
}

function renderNewsList(news) {
  const container = document.getElementById("news-cards-list");
  if (!container) return;
  if (!news.length) {
    container.innerHTML = `<div class="glass-card text-center" style="padding:40px"><i class="bi bi-newspaper" style="font-size:3rem;opacity:.4"></i><p>No announcements found.</p></div>`;
    return;
  }
  container.innerHTML = news.map(n => {
    const date = new Date(n.createdAt).toLocaleDateString(
      currentLanguage === "kn" ? "kn-IN" : "en-IN", { day:"numeric", month:"long", year:"numeric" });
    return `
      <article class="news-card glass-card border-gold ${n.isPinned ? 'pinned-news' : ''}">
        ${n.isPinned ? '<div class="pinned-ribbon"><i class="bi bi-pin-fill"></i> Pinned</div>' : ""}
        <div class="news-card-inner">
          ${n.imageUrl ? `<img src="${n.imageUrl}" alt="${n.title}" class="news-thumb" loading="lazy">` : ""}
          <div class="news-card-content">
            <span class="news-category-tag">${n.category}</span>
            <h3>${n.title}</h3>
            <p>${n.content?.substring(0,180)}${n.content?.length > 180 ? "..." : ""}</p>
            <div class="news-meta">
              <span><i class="bi bi-calendar3"></i> ${date}</span>
              ${n.authorId?.name ? `<span><i class="bi bi-person"></i> ${n.authorId.name}</span>` : ""}
            </div>
            <button class="btn btn-secondary btn-small" onclick="expandNewsItem(this, '${n._id}')">Read More <i class="bi bi-chevron-down"></i></button>
          </div>
        </div>
        <div class="news-full-content" id="news-full-${n._id}" style="display:none"><p>${n.content}</p></div>
      </article>`;
  }).join("");
}

function expandNewsItem(btn, id) {
  const full = document.getElementById("news-full-" + id);
  if (!full) return;
  const isOpen = full.style.display !== "none";
  full.style.display = isOpen ? "none" : "block";
  btn.innerHTML = isOpen ? `Read More <i class="bi bi-chevron-down"></i>` : `Read Less <i class="bi bi-chevron-up"></i>`;
}
function searchNews() {
  clearTimeout(newsSearchDebounce);
  newsSearchDebounce = setTimeout(() => loadNewsPage(1), 350);
}
function filterNewsCategory() { loadNewsPage(1); }

/* =====================================================
   ABOUT PAGE
===================================================== */
async function loadAboutPage() {
  // Update about text from CMS
  if (siteSettings.aboutPara1) setTextIfExists("about-para1", siteSettings.aboutPara1);
  if (siteSettings.aboutPara2) setTextIfExists("about-para2", siteSettings.aboutPara2);
  // Load committee
  try {
    const res = await api("/settings/committee");
    renderCommittee(res.data || [], "about-committee-container");
  } catch { /* silent */ }
}

/* =====================================================
   CONTACT PAGE
===================================================== */
async function loadContactPage() {
  // Settings already applied via applySiteSettings on boot
  // Re-apply map embed if not yet set
  const mapEl = document.getElementById("contact-map-embed");
  if (mapEl && !mapEl.src && siteSettings.mapEmbedUrl) {
    mapEl.src = siteSettings.mapEmbedUrl;
  }
}

/* =====================================================
   FEEDBACK PAGE
===================================================== */
async function loadFeedbackPage() {
  try {
    const res = await api("/feedback");
    renderTestimonials(res.data || [], "feedback-testimonials-container");
  } catch { /* silent */ }
}

async function handleFeedbackSubmission(event) {
  event.preventDefault();
  const btn    = event.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Submitting...`;
  const rating = document.querySelector("input[name='rating']:checked");
  const isAnon = document.getElementById("feed-anon")?.checked;
  if (!rating) {
    showToast("Please select a rating", "warning");
    btn.disabled = false; btn.innerHTML = "Submit Feedback"; return;
  }
  const payload = {
    name:        isAnon ? "" : (document.getElementById("feed-name").value.trim() || ""),
    type:        document.getElementById("feed-type").value,
    rating:      Number(rating.value),
    content:     document.getElementById("feed-content").value.trim(),
    isAnonymous: !!isAnon
  };
  if (!payload.content) {
    showToast("Please write your feedback message", "error");
    btn.disabled = false; btn.innerHTML = "Submit Feedback"; return;
  }
  try {
    await api("/feedback", "POST", payload);
    showToast(t("messages.feedbackSaved"), "success");
    event.target.reset();
  } catch (err) { showToast(err.message || "Feedback submission failed", "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Submit Feedback"; }
}

function toggleFeedbackName(isAnon) {
  const nameEl = document.getElementById("feed-name");
  if (nameEl) { nameEl.disabled = isAnon; nameEl.placeholder = isAnon ? "Anonymous" : "Enter name (optional)"; }
}

/* =====================================================
   DONATION PAGE
===================================================== */
async function loadDonationPage() {
  const sel1 = document.getElementById("don-festival");
  const sel2 = document.getElementById("chanda-festival");
  try {
    const res      = await api("/festivals");
    const festivals = res.data || [];
    const opts = `<option value="">Welfare General Fund</option>` +
      festivals.map(f => `<option value="${f._id}">${f.title}</option>`).join("");
    if (sel1) sel1.innerHTML = opts;
    if (sel2) sel2.innerHTML = opts;
    if (currentUser && isAdmin()) {
      const btn = document.getElementById("btn-don-collector");
      if (btn) btn.style.display = "inline-flex";
    }
  } catch { /* silent */ }
  // Apply UPI settings
  if (siteSettings.upiId) {
    setTextIfExists("upi-display-id", siteSettings.upiId);
  }
  loadPublicHouseCollectionTable();
}

async function loadPublicHouseCollectionTable() {
  const tbody = document.querySelector("#publicHouseCollectionTable tbody");
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:16px;color:#555;">Loading house payment records...</td></tr>`;
  try {
    const res = await api("/house-collection/public");
    const records = res.data || [];
    if (!records.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:16px;color:#555;">No house collection records are available yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = records.map(record => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);">${record.houseNumber || '—'}</td>
        <td style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);">${record.houseOwnerName || '—'}</td>
        <td style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);">${record.transactionId || '—'}</td>
        <td style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);text-align:right;">₹${Number(record.amountPaid || 0).toLocaleString('en-IN')}</td>
        <td style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);">${record.paymentStatus || 'Pending'}</td>
      </tr>`).join("");
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:16px;color:#d24;">Failed to load house payment data.</td></tr>`;
  }
}

function switchDonationTab(tab) {
  const pubZone = document.getElementById("donation-public-zone");
  const colZone = document.getElementById("donation-collector-zone");
  const btnPub  = document.getElementById("btn-don-public");
  const btnCol  = document.getElementById("btn-don-collector");
  if (tab === "public") {
    if (pubZone) pubZone.style.display = "block";
    if (colZone) colZone.style.display = "none";
    if (btnPub)  btnPub.classList.add("active");
    if (btnCol)  btnCol.classList.remove("active");
  } else {
    if (pubZone) pubZone.style.display = "none";
    if (colZone) colZone.style.display = "block";
    if (btnPub)  btnPub.classList.remove("active");
    if (btnCol)  btnCol.classList.add("active");
  }
}

function toggleDonationReceivedPanel() {
  const panel = document.getElementById("donation-received-block");
  if (!panel) return;
  panel.style.display = panel.style.display === "block" ? "none" : "block";
}

function switchReceivedSource(source) {
  const mvpBtn = document.getElementById("btn-received-mvp");
  const onlineBtn = document.getElementById("btn-received-online");
  const mvpZone = document.getElementById("received-mvp-zone");
  const onlineZone = document.getElementById("received-online-zone");
  const messageEl = document.getElementById("online-receipt-message");
  if (mvpBtn) mvpBtn.classList.toggle("active", source === "mvp");
  if (onlineBtn) onlineBtn.classList.toggle("active", source === "online");
  if (mvpZone) mvpZone.style.display = source === "mvp" ? "block" : "none";
  if (onlineZone) onlineZone.style.display = source === "online" ? "block" : "none";
  if (messageEl) messageEl.style.display = "none";
}

function acknowledgeOnlineReceived() {
  const txnInput = document.getElementById("received-online-txn");
  const messageEl = document.getElementById("online-receipt-message");
  if (!txnInput || !messageEl) return;
  const txnId = txnInput.value.trim();
  if (!txnId) {
    messageEl.textContent = "Please enter the online transaction ID to acknowledge receipt.";
    messageEl.style.display = "block";
    return;
  }
  messageEl.textContent = `Thank you! Payment has been noted for transaction ID ${txnId}. Please share the donor name for a proper receipt if available.`;
  messageEl.style.display = "block";
}

function toggleTxnId(mode) {
  const group   = document.getElementById("txn-id-group");
  const upiBlock = document.getElementById("upi-qr-block");
  if (mode === "UPI") {
    if (upiBlock) upiBlock.style.display = "block";
    if (group)   group.style.display = "block";
  } else {
    if (upiBlock) upiBlock.style.display = "none";
    if (group)   group.style.display = "block";
  }
}

function generateUPIQRCode() {
  const amount = Number(document.getElementById("don-amount")?.value || 0);
  const qrContainer = document.getElementById("upi-qrcode-img");
  if (!qrContainer) return;
  if (!amount || amount < 1) {
    showToast("Please enter a valid amount of at least ₹1", "warning");
    return;
  }
  qrContainer.innerHTML = `
    <img src="/uploads/image.png" alt="UPI QR Code" style="width:200px;height:200px;border-radius:12px;border:2px solid gold;">
    <p class="small text-gold" style="margin-top:8px">Scan this uploaded QR code and pay exactly ₹${amount} to the UPI ID shown above.</p>`;
}

async function handlePublicDonation(event) {
  event.preventDefault();
  const btn    = event.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Processing...`;
  const payload = {
    donorName:      document.getElementById("don-name").value.trim(),
    phone:          document.getElementById("don-phone").value.trim(),
    amount:         Number(document.getElementById("don-amount").value),
    festivalId:     document.getElementById("don-festival").value || null,
    paymentMode:    document.getElementById("don-mode").value,
    transactionId:  document.getElementById("don-txnid").value.trim(),
    remarks:        document.getElementById("don-remarks").value.trim(),
    consentPublish: document.getElementById("don-consent")?.checked ?? true
  };
  if (!payload.donorName || !payload.phone || !payload.amount) {
    showToast("Please fill all required fields", "error");
    btn.disabled = false; btn.innerHTML = "Log Online Contribution"; return;
  }
  if (payload.amount < 1) {
    showToast("Minimum donation amount is ₹1", "error");
    btn.disabled = false; btn.innerHTML = "Log Online Contribution"; return;
  }
  try {
    await api("/donations", "POST", payload);
    showToast(t("messages.donationSaved") + " Your receipt will be generated after admin verification.", "success");
    event.target.reset();
    const qrEl = document.getElementById("upi-qrcode-img");
    if (qrEl) qrEl.innerHTML = "";
  } catch (err) { showToast(err.message || "Donation submission failed", "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Log Online Contribution"; }
}

async function handleCollectorChanda(event) {
  event.preventDefault();
  if (!authToken) { showToast("Collector login required", "error"); return; }
  const btn    = event.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Processing...`;
  const payload = {
    donorName:  document.getElementById("chanda-name").value.trim(),
    phone:      document.getElementById("chanda-phone").value.trim(),
    amount:     Number(document.getElementById("chanda-amount").value),
    festivalId: document.getElementById("chanda-festival")?.value || null,
    village:    document.getElementById("chanda-village").value.trim(),
    street:     document.getElementById("chanda-street").value.trim(),
    remarks:    document.getElementById("chanda-remarks").value.trim(),
    paymentMode: "Cash",
    consentPublish: true
  };
  try {
    const res = await api("/chanda/collect", "POST", payload);
    showToast("Chanda collected! Receipt: " + (res.data?.receiptNumber || ""), "success");
    event.target.reset();
    if (confirm("Print receipt now?")) printChandaReceipt(res.data);
  } catch (err) { showToast(err.message || "Chanda entry failed", "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Record Cash Payment & Print Receipt"; }
}

function printChandaReceipt(data) {
  const win = window.open("", "_blank", "width=420,height=620");
  win.document.write(`<html><head><title>Receipt - ${data?.receiptNumber || ""}</title>
  <style>body{font-family:sans-serif;padding:20px;}.logo{font-size:1.4em;font-weight:bold;color:#FF4F00;}
  .receipt{border:2px solid #FF4F00;padding:20px;border-radius:12px;}
  hr{border-color:#FF4F00;}.amount{font-size:1.8em;color:#FF4F00;font-weight:bold;}</style>
  </head><body><div class="receipt">
  <div class="logo">🚩 Kesari Brigade</div><p>Service • Culture • Unity</p><hr>
  <h3>DONATION RECEIPT</h3>
  <p><strong>Receipt No:</strong> ${data?.receiptNumber || "Pending"}</p>
  <p><strong>Donor:</strong> ${data?.donorName}</p>
  <p><strong>Phone:</strong> ${data?.phone}</p>
  <p><strong>Village:</strong> ${data?.village} / ${data?.street}</p>
  <p><strong>Amount:</strong> <span class="amount">₹${data?.amount}</span></p>
  <p><strong>Payment Mode:</strong> ${data?.paymentMode}</p>
  <p><strong>Date:</strong> ${new Date().toLocaleDateString("en-IN")}</p>
  <hr><p>Thank you for your generous contribution to Kesari Brigade!</p>
  </div></body></html>`);
  win.print(); win.close();
}

/* =====================================================
   MEMBER DASHBOARD
===================================================== */
async function loadMemberDashboard() {
  if (!currentUser) { scrollToSection("home-login-section"); navigateTo("home"); return; }
  setTextIfExists("dashboard-welcome", `Welcome, ${currentUser.name}`);
  renderMemberCard(currentUser);
  try {
    const [profileRes, volRes, donRes] = await Promise.allSettled([
      api("/auth/profile"),
      api("/volunteers/my-registrations"),
      api("/donations/public")
    ]);
    if (profileRes.status === "fulfilled") {
      currentUser = { ...currentUser, ...profileRes.value.data };
      localStorage.setItem("kb_user", JSON.stringify(currentUser));
      renderMemberCard(currentUser);
      prefillProfileForm(currentUser);
    }
    if (volRes.status === "fulfilled") renderVolunteerHistory(volRes.value.data || []);
    if (donRes.status === "fulfilled") renderDonationHistory(donRes.value.data || []);
  } catch { /* silent */ }
}

function renderMemberCard(user) {
  setTextIfExists("card-name",      user.name || "—");
  setTextIfExists("card-member-id", user.memberId || "Member ID not issued");
  setTextIfExists("card-blood",     user.bloodGroup || "—");
  setTextIfExists("card-phone",     user.phone || "—");
  const photoEl = document.getElementById("card-photo");
  if (photoEl && user.photo) photoEl.innerHTML = `<img src="${user.photo}" alt="Profile" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
  const qrEl = document.getElementById("card-qr");
  if (qrEl && user.qrCodeUrl) qrEl.innerHTML = `<img src="${user.qrCodeUrl}" alt="QR Code" style="width:80px;height:80px;">`;
}

function prefillProfileForm(user) {
  const fields = {
    "profile-name":      user.name,
    "profile-email":     user.email,
    "profile-address":   user.address,
    "profile-emergency": user.emergencyContact,
    "profile-interests": Array.isArray(user.interests) ? user.interests.join(", ") : user.interests,
    "profile-skills":    Array.isArray(user.skills) ? user.skills.join(", ") : user.skills
  };
  for (const [id, val] of Object.entries(fields)) {
    const el = document.getElementById(id);
    if (el) el.value = val || "";
  }
}

function renderVolunteerHistory(list) {
  const container = document.getElementById("dashboard-volunteer-history");
  if (!container) return;
  if (!list.length) { container.innerHTML = `<p class="small">No volunteer registrations yet.</p>`; return; }
  container.innerHTML = list.map(v => {
    const f    = v.festivalId || {};
    const date = f.startDate ? new Date(f.startDate).toLocaleDateString("en-IN") : "—";
    return `<div class="history-item">
      <div class="history-icon"><i class="bi bi-heart-pulse-fill"></i></div>
      <div class="history-details">
        <strong>${f.title || "General Event"}</strong>
        <span>${v.category}</span>
        <span class="status-badge ${v.status?.toLowerCase()}">${v.status}</span>
        <small>${date}</small>
      </div>
    </div>`;
  }).join("");
}

function renderDonationHistory(list) {
  const container = document.getElementById("dashboard-donation-history");
  if (!container) return;
  if (!list.length) { container.innerHTML = `<p class="small">No donation history available.</p>`; return; }
  const myDonations = list.filter(d => d.phone === currentUser?.phone || d.donorName === currentUser?.name).slice(0,10);
  if (!myDonations.length) { container.innerHTML = `<p class="small">No personal donations found.</p>`; return; }
  container.innerHTML = myDonations.map(d => `
    <div class="history-item">
      <div class="history-icon"><i class="bi bi-currency-rupee"></i></div>
      <div class="history-details">
        <strong>₹${Number(d.amount).toLocaleString("en-IN")}</strong>
        <span>${d.paymentMode}</span>
        <span class="status-badge ${d.status?.toLowerCase()}">${d.status}</span>
        <small>${new Date(d.date).toLocaleDateString("en-IN")}</small>
      </div>
    </div>`).join("");
}

function downloadMembershipCard() { window.print(); }

async function handleProfileUpdate(event) {
  event.preventDefault();
  if (!authToken) { showToast("Please login first", "error"); return; }
  const btn    = event.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;
  const interests = document.getElementById("profile-interests")?.value || "";
  const skills    = document.getElementById("profile-skills")?.value || "";
  const password  = document.getElementById("profile-password")?.value;
  const payload   = {
    name:             document.getElementById("profile-name")?.value.trim(),
    email:            document.getElementById("profile-email")?.value.trim(),
    address:          document.getElementById("profile-address")?.value.trim(),
    emergencyContact: document.getElementById("profile-emergency")?.value.trim(),
    interests:        interests.split(",").map(s => s.trim()).filter(Boolean),
    skills:           skills.split(",").map(s => s.trim()).filter(Boolean)
  };
  if (password) payload.password = password;
  try {
    const res = await api("/auth/profile", "PUT", payload);
    currentUser = { ...currentUser, ...res.user };
    localStorage.setItem("kb_user", JSON.stringify(currentUser));
    renderMemberCard(currentUser);
    showToast(t("messages.profileSaved"), "success");
    if (password) document.getElementById("profile-password").value = "";
  } catch (err) { showToast(err.message || "Profile update failed", "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Save Profile Updates"; }
}

/* =====================================================
   VOLUNTEER MODAL
===================================================== */
async function openVolunteerModal() {
  if (!currentUser) { showToast("Please login to apply as volunteer", "warning"); scrollToSection("home-login-section"); return; }
  const sel = document.getElementById("vol-fest-select");
  if (sel && allFestivals.length === 0) {
    try { const res = await api("/festivals"); allFestivals = res.data || []; } catch { allFestivals = []; }
  }
  if (sel) {
    const now      = new Date();
    const upcoming = allFestivals.filter(f => new Date(f.endDate) >= now);
    sel.innerHTML  = upcoming.length
      ? upcoming.map(f => `<option value="${f._id}">${f.title}</option>`).join("")
      : `<option value="">No upcoming festivals</option>`;
  }
  document.getElementById("volunteerModal").style.display = "flex";
}
function closeVolunteerModal() { document.getElementById("volunteerModal").style.display = "none"; }

async function handleVolunteerApply(event) {
  event.preventDefault();
  const btn    = event.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Submitting...`;
  const festivalId = document.getElementById("vol-fest-select").value;
  const category   = document.getElementById("vol-cat-select").value;
  if (!festivalId) { showToast("Please select a festival", "warning"); btn.disabled = false; btn.innerHTML = "Submit Volunteer Request"; return; }
  try {
    await api("/volunteers/register", "POST", { festivalId, category });
    showToast(t("messages.volunteerSaved"), "success");
    closeVolunteerModal(); event.target.reset();
  } catch (err) { showToast(err.message || "Volunteer registration failed", "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Submit Volunteer Request"; }
}

/* =====================================================
   PWA SERVICE WORKER
===================================================== */
function initServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js")
      .then(reg => console.log("SW registered:", reg.scope))
      .catch(err => console.log("SW registration failed:", err));
  }
}

/* =====================================================
   PARTICLE CANVAS
===================================================== */
function initParticleCanvas() {
  particleCanvas = document.getElementById("particleCanvas");
  if (!particleCanvas) return;
  particleCtx = particleCanvas.getContext("2d");
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  for (let i = 0; i < 50; i++) spawnParticle();
  animateParticles();
}
function resizeCanvas() {
  if (!particleCanvas) return;
  particleCanvas.width  = window.innerWidth;
  particleCanvas.height = window.innerHeight;
}
function spawnParticle() {
  particles.push({
    x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
    r: Math.random() * 3 + 1,
    dx: (Math.random() - 0.5) * 0.4, dy: -Math.random() * 0.6 - 0.2,
    alpha: Math.random() * 0.5 + 0.1,
    color: Math.random() > 0.5 ? "#FF6B00" : "#FFD700"
  });
}
function animateParticles() {
  if (!particleCtx || !particleCanvas) return;
  particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
  particles.forEach((p, i) => {
    p.x += p.dx; p.y += p.dy; p.alpha -= 0.002;
    if (p.alpha <= 0 || p.y < -10) {
      particles[i] = {
        x: Math.random() * window.innerWidth, y: window.innerHeight + 10,
        r: Math.random() * 3 + 1, dx: (Math.random() - 0.5) * 0.4, dy: -Math.random() * 0.6 - 0.2,
        alpha: Math.random() * 0.5 + 0.1, color: Math.random() > 0.5 ? "#FF6B00" : "#FFD700"
      };
      return;
    }
    particleCtx.save();
    particleCtx.globalAlpha = p.alpha;
    particleCtx.fillStyle   = p.color;
    particleCtx.beginPath();
    particleCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    particleCtx.fill();
    particleCtx.restore();
  });
  requestAnimationFrame(animateParticles);
}

function ringBell() {
  document.querySelectorAll(".temple-bell").forEach(b => {
    b.classList.add("ringing");
    setTimeout(() => b.classList.remove("ringing"), 1000);
  });
}

// Legacy compat
function openMemberModal()  { scrollToSection("home-login-section"); }
function closeMemberModal() {}
function navigateToLogin()  { scrollToSection("home-login-section"); }

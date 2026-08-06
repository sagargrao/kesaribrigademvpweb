"use strict";
/* =====================================================
   Kesari Brigade — Secure Admin Console
   Completely separate from public frontend app.js
===================================================== */

const API = (window.location.origin && window.location.origin !== "null")
  ? `${window.location.origin}/api`
  : "http://127.0.0.1:5000/api";

// Admin roles that are allowed to access this panel
const ADMIN_ROLES = ["Super Admin","Festival Admin","Finance Admin","Media Admin","Volunteer Coordinator","Committee"];

let adminToken = sessionStorage.getItem("kb_admin_token") || null;
let adminUser  = null;
let currentFestId = null; // Festival selected in sub-manage modal

/* =====================================================
   BOOT
===================================================== */
document.addEventListener("DOMContentLoaded", async () => {
  // If already have a token, verify it
  if (adminToken) {
    try {
      const res = await apiFetch("/auth/profile");
      if (res.success && ADMIN_ROLES.includes(res.data.role)) {
        adminUser = res.data;
        bootDashboard();
        return;
      }
    } catch { /* fall through to login */ }
    sessionStorage.removeItem("kb_admin_token");
    adminToken = null;
  }
  showScreen("login");
  hideLoader();
});

/* =====================================================
   API HELPER
===================================================== */
async function apiFetch(endpoint, method = "GET", body = null) {
  const opts = { method, headers: {} };
  if (adminToken) opts.headers["Authorization"] = "Bearer " + adminToken;
  if (body && !(body instanceof FormData)) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  } else if (body instanceof FormData) {
    opts.body = body;
  }
  const res = await fetch(API + endpoint, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}

/* =====================================================
   SCREEN MANAGEMENT
===================================================== */
function showScreen(name) {
  document.querySelectorAll(".admin-screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById("screen" + name.charAt(0).toUpperCase() + name.slice(1));
  if (el) el.classList.add("active");
}

function hideLoader() {
  const l = document.getElementById("adminLoader");
  if (l) l.classList.add("hidden");
}

/* =====================================================
   TOAST
===================================================== */
function toast(msg, type = "success") {
  const wrap = document.getElementById("adminToast");
  if (!wrap) return;
  const el = document.createElement("div");
  el.className = "admin-toast " + type;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

/* =====================================================
   LOGIN
===================================================== */
document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btnAdminLogin");
  const errEl = document.getElementById("loginError");
  errEl.style.display = "none";
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Verifying...`;

  const phone    = document.getElementById("admin-phone").value.trim();
  const password = document.getElementById("admin-pass").value;

  try {
    const res = await apiFetch("/auth/login", "POST", { phone, password });
    if (!ADMIN_ROLES.includes(res.user?.role)) {
      errEl.textContent = "Access denied. You do not have admin privileges.";
      errEl.style.display = "block";
      btn.disabled = false;
      btn.innerHTML = `<i class="bi bi-shield-lock-fill"></i> Access Console`;
      return;
    }
    adminToken = res.token;
    adminUser  = res.user;
    sessionStorage.setItem("kb_admin_token", adminToken);
    bootDashboard();
  } catch (err) {
    errEl.textContent = err.message || "Login failed. Check credentials.";
    errEl.style.display = "block";
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-shield-lock-fill"></i> Access Console`;
  }
});

function togglePass() {
  const inp = document.getElementById("admin-pass");
  const ico = document.getElementById("passEyeIcon");
  if (inp.type === "password") {
    inp.type = "text";
    ico.className = "bi bi-eye-slash";
  } else {
    inp.type = "password";
    ico.className = "bi bi-eye";
  }
}

/* =====================================================
   DASHBOARD BOOT
===================================================== */
function bootDashboard() {
  showScreen("dashboard");
  hideLoader();
  document.getElementById("adminNameDisplay").textContent = adminUser?.name || "Admin";
  document.getElementById("adminRoleTag").textContent     = adminUser?.role  || "Admin";

  // Wire sidebar tab buttons
  document.querySelectorAll(".sidebar-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      activateTab(tab);
    });
  });

  activateTab("overview");
}

function activateTab(tab) {
  document.querySelectorAll(".sidebar-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
  const pane = document.getElementById("pane-" + tab);
  if (pane) pane.classList.add("active");

  switch (tab) {
    case "overview":          loadOverview();          break;
    case "members":           loadMembers();           break;
    case "volunteers":        loadVolunteers();        break;
    case "festivals":         loadFestivals();         break;
    case "gallery":           loadGallery();           break;
    case "news":              loadNews();              break;
    case "donations":         loadDonations();         break;
    case "chanda":            loadChanda();            break;
    case "feedback":          loadFeedback();          break;
    case "committee":         loadCommittee();         break;
    case "sponsors":          loadSponsors();          break;
    case "house-collection":  loadHouseCollections();  break;
    case "festival-expenses": loadFestivalExpenses();  break;
    case "settings":          loadSettings();          break;
    case "audit":             loadAudit();             break;
  }
}

function adminLogout() {
  sessionStorage.removeItem("kb_admin_token");
  adminToken = null; adminUser = null;
  showScreen("login");
  document.getElementById("adminLoginForm").reset();
}

function toggleSidebar() {
  document.getElementById("adminSidebar").classList.toggle("mobile-open");
}

/* =====================================================
   OVERVIEW
===================================================== */
async function loadOverview() {
  try {
    const res = await apiFetch("/analytics/dashboard");
    const m   = res.data?.metrics || {};
    const rd  = res.data?.recentDonations || [];
    const ab  = res.data?.areaBreakdown   || [];

    setText("m-members",   m.memberCount    || 0);
    setText("m-pending",   m.pendingMembers || 0);
    setText("m-donations", "₹" + (m.totalDonations || 0).toLocaleString("en-IN"));
    setText("m-volunteers", m.volunteerCount || 0);
    setText("badge-members", m.pendingMembers || 0);

    document.getElementById("tbl-recent-donations").innerHTML =
      rd.length ? rd.map(d => `<tr>
        <td>${d.donorName}</td>
        <td>₹${Number(d.amount).toLocaleString("en-IN")}</td>
        <td>${d.paymentMode}</td>
        <td>${new Date(d.date).toLocaleDateString("en-IN")}</td>
      </tr>`).join("") : `<tr><td colspan="4" style="text-align:center;color:#555">No donations yet</td></tr>`;

    document.getElementById("tbl-area-breakdown").innerHTML =
      ab.length ? ab.map(a => `<tr>
        <td>${a._id || "Unknown"}</td>
        <td>₹${Number(a.total).toLocaleString("en-IN")}</td>
      </tr>`).join("") : `<tr><td colspan="2" style="text-align:center;color:#555">No data</td></tr>`;
  } catch (err) {
    toast("Failed to load overview: " + err.message, "error");
  }
}

/* =====================================================
   MEMBERS
===================================================== */
async function loadMembers() {
  const tbody  = document.getElementById("tbl-members");
  const search = document.getElementById("memberSearch")?.value || "";
  tbody.innerHTML = loadingRow(7);
  try {
    const res     = await apiFetch("/auth/members" + (search ? `?search=${encodeURIComponent(search)}` : ""));
    const members = res.data || [];
    if (!members.length) { tbody.innerHTML = emptyRow(7, "No members found"); return; }

    tbody.innerHTML = members.map(m => `<tr>
      <td>
        <div style="display:flex;align-items:center;gap:8px;">
          ${m.photo ? `<img src="${m.photo}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;">` : `<span style="width:30px;height:30px;border-radius:50%;background:#333;display:flex;align-items:center;justify-content:center;font-size:0.8rem;">${m.name[0]}</span>`}
          <span>${m.name}</span>
        </div>
      </td>
      <td>${m.phone}</td>
      <td>${m.bloodGroup || "—"}</td>
      <td><span class="status-badge ${(m.status||"").toLowerCase()}">${m.status}</span></td>
      <td>${m.memberId || "—"}</td>
      <td><span style="font-size:0.75rem;color:#aaa;">${m.role}</span></td>
      <td>
        <div class="action-cell">
          ${m.status === "Pending" ? `
            <button class="btn-approve" onclick="setMemberStatus('${m._id}','Approved')">✅ Approve</button>
            <button class="btn-reject"  onclick="setMemberStatus('${m._id}','Rejected')">❌ Reject</button>` : ""}
          ${m.status === "Approved" ? `
            <button class="btn-reject"  onclick="setMemberStatus('${m._id}','Suspended')">⛔ Suspend</button>` : ""}
          <select class="role-select" onchange="changeMemberRole('${m._id}',this.value)">
            <option value="">Role...</option>
            ${["Member","Committee","Volunteer Coordinator","Finance Admin","Media Admin","Festival Admin","Super Admin"]
              .map(r => `<option value="${r}" ${m.role===r?"selected":""}>${r}</option>`).join("")}
          </select>
        </div>
      </td>
    </tr>`).join("");
  } catch (err) {
    tbody.innerHTML = emptyRow(7, err.message);
  }
}

async function setMemberStatus(id, status) {
  if (!confirm(`Set status to "${status}"?`)) return;
  try {
    await apiFetch(`/auth/members/${id}/status`, "PUT", { status });
    toast(`Member ${status}`, "success"); loadMembers();
  } catch (err) { toast(err.message, "error"); }
}

async function changeMemberRole(id, role) {
  if (!role) return;
  try {
    await apiFetch(`/auth/members/${id}/status`, "PUT", { role });
    toast("Role updated to " + role, "success");
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   VOLUNTEERS
===================================================== */
async function loadVolunteers() {
  const tbody  = document.getElementById("tbl-volunteers");
  const festSel = document.getElementById("volFestFilter");
  tbody.innerHTML = loadingRow(6);

  // Populate festival dropdown once
  if (festSel && festSel.options.length <= 1) {
    try {
      const fr = await apiFetch("/festivals");
      (fr.data || []).forEach(f => {
        const o = document.createElement("option");
        o.value = f._id; o.textContent = f.title;
        festSel.appendChild(o);
      });
    } catch { /* silent */ }
  }

  const festId = festSel?.value;
  if (!festId) { tbody.innerHTML = emptyRow(6, "Select a festival to view volunteers"); return; }

  try {
    const res  = await apiFetch("/volunteers/festival/" + festId);
    const list = res.data || [];
    if (!list.length) { tbody.innerHTML = emptyRow(6, "No volunteers for this festival"); return; }
    tbody.innerHTML = list.map(v => {
      const u = v.userId || {};
      return `<tr>
        <td>${u.name || "—"}</td>
        <td>${u.phone || "—"}</td>
        <td>${v.category}</td>
        <td><span class="status-badge ${(v.status||"").toLowerCase()}">${v.status}</span></td>
        <td>${v.assignedWork || "—"}</td>
        <td>
          <div class="action-cell">
            ${v.status === "Pending" ? `
              <button class="btn-approve" onclick="updateVol('${v._id}','Approved')">✅</button>
              <button class="btn-reject"  onclick="updateVol('${v._id}','Rejected')">❌</button>` : ""}
            <button class="btn-edit" onclick="issueCert('${v._id}')">🎓 Cert</button>
          </div>
        </td>
      </tr>`;
    }).join("");
  } catch (err) { tbody.innerHTML = emptyRow(6, err.message); }
}

async function updateVol(id, status) {
  try {
    await apiFetch(`/volunteers/${id}`, "PUT", { status });
    toast("Volunteer " + status, "success"); loadVolunteers();
  } catch (err) { toast(err.message, "error"); }
}
async function issueCert(id) {
  try {
    await apiFetch(`/volunteers/${id}`, "PUT", { certificateIssued: true });
    toast("Certificate issued!", "success");
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   FESTIVALS
===================================================== */
let festivalList = [];

async function loadFestivals() {
  const tbody = document.getElementById("tbl-festivals");
  tbody.innerHTML = loadingRow(6);
  try {
    const res = await apiFetch("/festivals");
    festivalList = res.data || [];
    if (!festivalList.length) { tbody.innerHTML = emptyRow(6, "No festivals"); return; }
    tbody.innerHTML = festivalList.map(f => `<tr>
      <td><strong>${f.title}</strong></td>
      <td>${new Date(f.startDate).toLocaleDateString("en-IN")} → ${new Date(f.endDate).toLocaleDateString("en-IN")}</td>
      <td>₹${(f.targetDonation||0).toLocaleString("en-IN")}</td>
      <td>₹${(f.collectedDonation||0).toLocaleString("en-IN")}</td>
      <td>
        <button class="btn-edit" onclick="openFestSubModal('${f._id}')"><i class="bi bi-calendar-plus"></i> Manage</button>
        <button class="btn-edit" onclick="openFestEditModal('${f._id}')"><i class="bi bi-pencil"></i> Edit</button>
      </td>
      <td><button class="btn-delete" onclick="deleteFestival('${f._id}','${escHtml(f.title)}')"><i class="bi bi-trash"></i></button></td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(6, err.message); }
}

function openFestModal() {
  document.getElementById("festModalTitle").textContent = "Create Festival";
  document.getElementById("festSubmitBtn").textContent  = "Create Festival";
  document.getElementById("fest-edit-id").value = "";
  document.getElementById("festForm").reset();
  openModal("festModal");
}

function openFestEditModal(id) {
  const f = festivalList.find(x => x._id === id);
  if (!f) return;
  document.getElementById("festModalTitle").textContent = "Edit Festival";
  document.getElementById("festSubmitBtn").textContent  = "Save Changes";
  document.getElementById("fest-edit-id").value  = f._id;
  document.getElementById("fest-title").value    = f.title || "";
  document.getElementById("fest-start").value    = f.startDate?.substring(0,10) || "";
  document.getElementById("fest-end").value      = f.endDate?.substring(0,10)   || "";
  document.getElementById("fest-banner").value   = f.bannerUrl   || "";
  document.getElementById("fest-target").value   = f.targetDonation || 0;
  document.getElementById("fest-history").value  = f.history     || "";
  document.getElementById("fest-importance").value = f.importance || "";
  openModal("festModal");
}

async function submitFestival(e) {
  e.preventDefault();
  const editId  = document.getElementById("fest-edit-id").value;
  const btn     = document.getElementById("festSubmitBtn");
  btn.disabled  = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const payload = {
    title:          document.getElementById("fest-title").value.trim(),
    startDate:      document.getElementById("fest-start").value,
    endDate:        document.getElementById("fest-end").value,
    bannerUrl:      document.getElementById("fest-banner").value.trim() || "/assets/image.png",
    targetDonation: Number(document.getElementById("fest-target").value || 0),
    history:        document.getElementById("fest-history").value.trim(),
    importance:     document.getElementById("fest-importance").value.trim()
  };

  try {
    if (editId) {
      await apiFetch("/festivals/" + editId, "PUT", payload);
      toast("Festival updated!", "success");
    } else {
      await apiFetch("/festivals", "POST", payload);
      toast("Festival created!", "success");
    }
    closeModal("festModal");
    loadFestivals();
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = editId ? "Save Changes" : "Create Festival"; }
}

async function deleteFestival(id, title) {
  if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;
  try {
    await apiFetch("/festivals/" + id, "DELETE");
    toast("Festival deleted", "success"); loadFestivals();
  } catch (err) { toast(err.message, "error"); }
}

/* ---- Festival Sub-manage ---- */
function openFestSubModal(id) {
  currentFestId = id;
  switchSubTab("schedule");
  loadSubData();
  openModal("festSubModal");
}

function switchSubTab(tab) {
  ["schedule","sponsor","live"].forEach(t => {
    document.getElementById("sub-" + t).style.display     = t === tab ? "block" : "none";
    document.getElementById("sw-"  + t).classList.toggle("active", t === tab);
  });
}

async function loadSubData() {
  const f = festivalList.find(x => x._id === currentFestId);
  if (!f) return;
  // Schedule
  document.getElementById("schedule-list").innerHTML =
    (f.schedule || []).map(s => `<div class="sub-item"><span><strong>${s.time}</strong> — ${s.title}</span><small>${s.description || ""}</small></div>`).join("") || "<p style='color:#555;font-size:0.8rem'>No schedule items</p>";
  // Sponsors
  document.getElementById("sponsor-list").innerHTML =
    (f.sponsors || []).map(s => `<div class="sub-item"><span>${s.name}</span></div>`).join("") || "<p style='color:#555;font-size:0.8rem'>No sponsors</p>";
  // Live updates
  document.getElementById("live-list").innerHTML =
    (f.liveUpdates || []).map(u => `<div class="sub-item"><span>${u.content}</span><small>${new Date(u.time).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"})}</small></div>`).join("") || "<p style='color:#555;font-size:0.8rem'>No live updates</p>";
}

async function addSchedule(e) {
  e.preventDefault();
  const payload = { time: document.getElementById("sched-time").value, title: document.getElementById("sched-title").value.trim(), description: document.getElementById("sched-desc").value.trim() };
  try {
    await apiFetch("/festivals/" + currentFestId + "/schedule", "POST", payload);
    toast("Schedule added!", "success");
    e.target.reset();
    await refreshFestivalLocal();
    loadSubData();
  } catch (err) { toast(err.message, "error"); }
}

async function addSponsor(e) {
  e.preventDefault();
  const payload = { name: document.getElementById("spons-name").value.trim(), logoUrl: document.getElementById("spons-logo").value.trim() };
  try {
    await apiFetch("/festivals/" + currentFestId + "/sponsors", "POST", payload);
    toast("Sponsor added!", "success");
    e.target.reset();
    await refreshFestivalLocal();
    loadSubData();
  } catch (err) { toast(err.message, "error"); }
}

async function addLiveUpdate(e) {
  e.preventDefault();
  const payload = { content: document.getElementById("live-content").value.trim() };
  try {
    await apiFetch("/festivals/" + currentFestId + "/updates", "POST", payload);
    toast("Live update posted!", "success");
    e.target.reset();
    await refreshFestivalLocal();
    loadSubData();
  } catch (err) { toast(err.message, "error"); }
}

async function refreshFestivalLocal() {
  try {
    const res = await apiFetch("/festivals");
    festivalList = res.data || [];
  } catch { /* silent */ }
}

/* =====================================================
   GALLERY
===================================================== */
async function loadGallery() {
  const grid = document.getElementById("galleryGrid");
  grid.innerHTML = `<div style="color:#555;font-size:0.85rem">Loading gallery...</div>`;
  try {
    const res   = await apiFetch("/gallery/items");
    const items = res.data || [];
    if (!items.length) { grid.innerHTML = `<p style="color:#555;">No gallery items yet. Upload one!</p>`; return; }
    grid.innerHTML = items.map(item => `
      <div class="gallery-thumb-card">
        <img src="${item.thumbnailUrl || item.url || '/assets/image.png'}" alt="${item.title}" loading="lazy" onerror="this.src='/assets/image.png'">
        <div class="thumb-overlay">
          <button class="btn-delete" onclick="deleteGalleryItem('${item._id}','${escHtml(item.title)}')"><i class="bi bi-trash"></i></button>
        </div>
        <div class="thumb-title">${item.title}</div>
      </div>`).join("");
  } catch (err) {
    grid.innerHTML = `<p style="color:#e55;">${err.message}</p>`;
  }
}

function openGalleryUploadModal() { openModal("galleryModal"); }

function previewGallery(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    document.getElementById("g-preview-img").src = ev.target.result;
    document.getElementById("g-preview").style.display = "block";
  };
  reader.readAsDataURL(file);
}

async function submitGalleryItem(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Uploading...`;

  let finalUrl = document.getElementById("g-url").value.trim();
  const file   = document.getElementById("g-file").files[0];

  // Upload file first if provided
  if (file) {
    try {
      const fd = new FormData();
      fd.append("image", file);
      const uploadRes = await apiFetch("/upload", "POST", fd);
      finalUrl = uploadRes.url || finalUrl;
    } catch (err) { toast("File upload failed: " + err.message, "error"); btn.disabled = false; btn.innerHTML = `<i class="bi bi-cloud-upload"></i> Upload & Publish`; return; }
  }

  if (!finalUrl) { toast("Provide a file or URL", "error"); btn.disabled = false; btn.innerHTML = `<i class="bi bi-cloud-upload"></i> Upload & Publish`; return; }

  const payload = {
    title:       document.getElementById("g-title").value.trim(),
    type:        document.getElementById("g-type").value,
    category:    document.getElementById("g-category").value,
    url:         finalUrl,
    thumbnailUrl: finalUrl,
    description: document.getElementById("g-desc").value.trim(),
    status:      "Published"
  };

  try {
    await apiFetch("/gallery/items", "POST", payload);
    toast("Media uploaded & published!", "success");
    closeModal("galleryModal");
    e.target.reset();
    document.getElementById("g-preview").style.display = "none";
    loadGallery();
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = `<i class="bi bi-cloud-upload"></i> Upload & Publish`; }
}

async function deleteGalleryItem(id, title) {
  if (!confirm(`Delete "${title}"?`)) return;
  try {
    await apiFetch("/gallery/items/" + id, "DELETE");
    toast("Item deleted", "success"); loadGallery();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   NEWS
===================================================== */
async function loadNews() {
  const tbody = document.getElementById("tbl-news");
  tbody.innerHTML = loadingRow(6);
  try {
    const res  = await apiFetch("/news");
    const news = res.data || [];
    if (!news.length) { tbody.innerHTML = emptyRow(6, "No news articles"); return; }
    tbody.innerHTML = news.map(n => `<tr>
      <td><strong>${n.title}</strong></td>
      <td>${n.category}</td>
      <td>${n.authorId?.name || "—"}</td>
      <td>${n.isPinned ? "📌" : "—"}</td>
      <td>${new Date(n.createdAt).toLocaleDateString("en-IN")}</td>
      <td><button class="btn-delete" onclick="deleteNews('${n._id}','${escHtml(n.title)}')"><i class="bi bi-trash"></i></button></td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(6, err.message); }
}

function openNewsModal() { openModal("newsModal"); }

async function submitNews(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Publishing...`;
  const payload = {
    title:    document.getElementById("news-title").value.trim(),
    category: document.getElementById("news-cat").value,
    isPinned: document.getElementById("news-pinned").checked,
    imageUrl: document.getElementById("news-img").value.trim(),
    content:  document.getElementById("news-content").value.trim()
  };
  try {
    await apiFetch("/news", "POST", payload);
    toast("Article published!", "success");
    closeModal("newsModal");
    e.target.reset();
    loadNews();
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = "Publish"; }
}

async function deleteNews(id, title) {
  if (!confirm(`Delete "${title}"?`)) return;
  try {
    await apiFetch("/news/" + id, "DELETE");
    toast("Article deleted", "success"); loadNews();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   DONATIONS
===================================================== */
async function loadDonations() {
  const tbody = document.getElementById("tbl-donations");
  tbody.innerHTML = loadingRow(7);
  try {
    const res  = await apiFetch("/donations/admin");
    const list = res.data || [];
    if (!list.length) { tbody.innerHTML = emptyRow(7, "No donations"); return; }
    tbody.innerHTML = list.map(d => `<tr>
      <td>${d.receiptNumber || "—"}</td>
      <td>${d.donorName}<br><small style="color:#777">${d.phone || ""}</small></td>
      <td>₹${Number(d.amount).toLocaleString("en-IN")}</td>
      <td>${d.paymentMode}</td>
      <td style="font-size:0.75rem">${d.transactionId || "—"}</td>
      <td><span class="status-badge ${(d.status||"").toLowerCase()}">${d.status}</span></td>
      <td>
        <div class="action-cell">
          ${d.status === "Pending" ? `
            <button class="btn-approve" onclick="approveDon('${d._id}')">✅</button>
            <button class="btn-reject"  onclick="rejectDon('${d._id}')">❌</button>` : "—"}
        </div>
      </td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(7, err.message); }
}

async function approveDon(id) {
  try {
    await apiFetch("/donations/" + id + "/approve", "PUT");
    toast("Donation approved! Receipt generated.", "success"); loadDonations();
  } catch (err) { toast(err.message, "error"); }
}
async function rejectDon(id) {
  if (!confirm("Reject this donation?")) return;
  try {
    await apiFetch("/donations/" + id + "/approve", "PUT", { status: "Rejected" });
    toast("Donation rejected", "warning"); loadDonations();
  } catch (err) { toast(err.message, "error"); }
}

async function exportDonations() {
  try {
    const url = "/api/donations/export/csv";
    const res = await fetch(url, { headers: { Authorization: "Bearer " + adminToken } });
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "donations.csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast("Export downloaded!", "success");
  } catch (err) { toast("Export failed: " + err.message, "error"); }
}

/* =====================================================
   CHANDA
===================================================== */
async function loadChanda() {
  const tbody = document.getElementById("tbl-chanda");
  tbody.innerHTML = loadingRow(3);
  try {
    const res  = await apiFetch("/chanda/reports/collector");
    const data = res.data || [];
    if (!data.length) { tbody.innerHTML = emptyRow(3, "No chanda data"); return; }
    tbody.innerHTML = data.map(c => `<tr>
      <td>${c.collectorName || "—"}</td>
      <td>₹${Number(c.totalAmount).toLocaleString("en-IN")}</td>
      <td>${c.totalCount}</td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(3, err.message); }
}

/* =====================================================
   MVP HOUSE COLLECTION
===================================================== */
let houseCollectionList = [];

async function loadHouseCollections() {
  const tbody = document.getElementById("tbl-house-collection");
  const summaryWrap = document.getElementById("houseCollectionSummary");
  tbody.innerHTML = loadingRow(10);
  try {
    const [summaryRes, listRes] = await Promise.all([
      apiFetch("/house-collection/summary"),
      apiFetch("/house-collection")
    ]);
    const summary = summaryRes.data || {};
    renderSummaryCards(summaryWrap, [
      { label: "Target", value: "₹" + Number(summary.totalTarget || 0).toLocaleString("en-IN") },
      { label: "Paid", value: "₹" + Number(summary.totalPaid || 0).toLocaleString("en-IN") },
      { label: "Balance", value: "₹" + Number(summary.totalBalance || 0).toLocaleString("en-IN") },
      { label: "Pending", value: Number(summary.pendingCount || 0) },
    ]);

    houseCollectionList = listRes.data || [];
    if (!houseCollectionList.length) { tbody.innerHTML = emptyRow(10, "No house collection records yet"); return; }
    tbody.innerHTML = houseCollectionList.map(h => `<tr>
      <td>${h.houseNumber || "—"}</td>
      <td>${h.houseOwnerName || "—"}</td>
      <td>${h.transactionId || "—"}</td>
      <td>${h.village || "—"}</td>
      <td>${h.festival || "—"}</td>
      <td>₹${Number(h.collectionTarget || 0).toLocaleString("en-IN")}</td>
      <td>₹${Number(h.amountPaid || 0).toLocaleString("en-IN")}</td>
      <td>₹${Number(h.balanceAmount || 0).toLocaleString("en-IN")}</td>
      <td><span class="status-badge ${(h.paymentStatus || "Pending").toLowerCase()}">${h.paymentStatus || "Pending"}</span></td>
      <td>${h.collectorName || "—"}</td>
      <td>
        <div class="action-cell">
          <button class="btn-edit" onclick="openHouseCollectionEditModal('${h._id}')">Edit</button>
          <button class="btn-delete" onclick="deleteHouseCollection('${h._id}')">Delete</button>
        </div>
      </td>
    </tr>`).join("");
  } catch (err) {
    if (summaryWrap) summaryWrap.innerHTML = "";
    tbody.innerHTML = emptyRow(10, err.message);
  }
}

function openHouseCollectionModal() {
  document.getElementById("houseCollectionModalTitle").textContent = "Add House Collection Record";
  document.getElementById("houseCollectionSubmitBtn").textContent = "Add Record";
  document.getElementById("house-collection-edit-id").value = "";
  document.getElementById("houseCollectionForm").reset();
  openModal("houseCollectionModal");
}

function openHouseCollectionEditModal(id) {
  const h = houseCollectionList.find(x => x._id === id);
  if (!h) return;
  document.getElementById("houseCollectionModalTitle").textContent = "Edit House Collection Record";
  document.getElementById("houseCollectionSubmitBtn").textContent = "Save Changes";
  document.getElementById("house-collection-edit-id").value = h._id;
  document.getElementById("hc-house-number").value = h.houseNumber || "";
  document.getElementById("hc-house-owner").value = h.houseOwnerName || "";
  document.getElementById("hc-village").value = h.village || "";
  document.getElementById("hc-area").value = h.area || "";
  document.getElementById("hc-festival").value = h.festival || "";
  document.getElementById("hc-target").value = h.collectionTarget || 0;
  document.getElementById("hc-paid").value = h.amountPaid || 0;
  document.getElementById("hc-payment-date").value = h.paymentDate ? h.paymentDate.substring(0, 10) : "";
  document.getElementById("hc-collector").value = h.collectorName || "";
  document.getElementById("hc-transaction-id").value = h.transactionId || "";
  document.getElementById("hc-remarks").value = h.remarks || "";
  document.getElementById("hc-status").value = h.paymentStatus || "Pending";
  openModal("houseCollectionModal");
}

async function submitHouseCollection(e) {
  e.preventDefault();
  const editId = document.getElementById("house-collection-edit-id").value;
  const btn = document.getElementById("houseCollectionSubmitBtn");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const payload = {
    houseNumber: document.getElementById("hc-house-number").value.trim(),
    houseOwnerName: document.getElementById("hc-house-owner").value.trim(),
    village: document.getElementById("hc-village").value.trim(),
    area: document.getElementById("hc-area").value.trim(),
    festival: document.getElementById("hc-festival").value.trim(),
    collectionTarget: Number(document.getElementById("hc-target").value || 0),
    amountPaid: Number(document.getElementById("hc-paid").value || 0),
    paymentDate: document.getElementById("hc-payment-date").value,
    collectorName: document.getElementById("hc-collector").value.trim(),
    transactionId: document.getElementById("hc-transaction-id").value.trim(),
    remarks: document.getElementById("hc-remarks").value.trim(),
    paymentStatus: document.getElementById("hc-status").value,
  };

  try {
    if (editId) {
      await apiFetch("/house-collection/" + editId, "PUT", payload);
      toast("House collection updated!", "success");
    } else {
      await apiFetch("/house-collection", "POST", payload);
      toast("House collection record added!", "success");
    }
    closeModal("houseCollectionModal");
    loadHouseCollections();
  } catch (err) { toast(err.message, "error"); }
  finally {
    btn.disabled = false;
    btn.innerHTML = editId ? "Save Changes" : "Add Record";
  }
}

async function deleteHouseCollection(id) {
  if (!confirm("Delete this collection record?")) return;
  try {
    await apiFetch("/house-collection/" + id, "DELETE");
    toast("Deleted", "success");
    loadHouseCollections();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   FESTIVAL EXPENSES
===================================================== */
let festivalExpenseList = [];

async function loadFestivalExpenses() {
  const tbody = document.getElementById("tbl-festival-expenses");
  const summaryWrap = document.getElementById("festivalExpenseSummary");
  tbody.innerHTML = loadingRow(8);
  try {
    const [summaryRes, listRes] = await Promise.all([
      apiFetch("/festival-expenses/dashboard"),
      apiFetch("/festival-expenses")
    ]);
    const summary = summaryRes.data || {};
    renderSummaryCards(summaryWrap, [
      { label: "Collection", value: "₹" + Number(summary.totalCollection || 0).toLocaleString("en-IN") },
      { label: "Expenses", value: "₹" + Number(summary.totalExpenses || 0).toLocaleString("en-IN") },
      { label: "Balance", value: "₹" + Number(summary.currentBalance || 0).toLocaleString("en-IN") },
      { label: "Pending", value: "₹" + Number(summary.pendingExpenses || 0).toLocaleString("en-IN") },
    ]);

    festivalExpenseList = listRes.data || [];
    if (!festivalExpenseList.length) { tbody.innerHTML = emptyRow(8, "No expense records yet"); return; }
    tbody.innerHTML = festivalExpenseList.map(e => `<tr>
      <td>${e.expenseTitle || "—"}</td>
      <td>${e.category || "—"}</td>
      <td>${e.festival || "—"}</td>
      <td>${e.expenseDate ? new Date(e.expenseDate).toLocaleDateString("en-IN") : "—"}</td>
      <td>₹${Number(e.amount || 0).toLocaleString("en-IN")}</td>
      <td>${e.paidTo || "—"}</td>
      <td>${e.billNumber || "—"}</td>
      <td>
        <div class="action-cell">
          <button class="btn-edit" onclick="openFestivalExpenseEditModal('${e._id}')">Edit</button>
          <button class="btn-delete" onclick="deleteFestivalExpense('${e._id}')">Delete</button>
        </div>
      </td>
    </tr>`).join("");
  } catch (err) {
    if (summaryWrap) summaryWrap.innerHTML = "";
    tbody.innerHTML = emptyRow(8, err.message);
  }
}

function openFestivalExpenseModal() {
  document.getElementById("festivalExpenseModalTitle").textContent = "Add Festival Expense";
  document.getElementById("festivalExpenseSubmitBtn").textContent = "Add Expense";
  document.getElementById("festival-expense-edit-id").value = "";
  document.getElementById("festivalExpenseForm").reset();
  openModal("festivalExpenseModal");
}

function openFestivalExpenseEditModal(id) {
  const e = festivalExpenseList.find(x => x._id === id);
  if (!e) return;
  document.getElementById("festivalExpenseModalTitle").textContent = "Edit Festival Expense";
  document.getElementById("festivalExpenseSubmitBtn").textContent = "Save Changes";
  document.getElementById("festival-expense-edit-id").value = e._id;
  document.getElementById("fe-title").value = e.expenseTitle || "";
  document.getElementById("fe-category").value = e.category || "";
  document.getElementById("fe-amount").value = e.amount || 0;
  document.getElementById("fe-date").value = e.expenseDate ? e.expenseDate.substring(0, 10) : "";
  document.getElementById("fe-paid-to").value = e.paidTo || "";
  document.getElementById("fe-bill").value = e.billNumber || "";
  document.getElementById("fe-receipt").value = e.receiptUrl || "";
  document.getElementById("fe-description").value = e.description || "";
  document.getElementById("fe-festival").value = e.festival || "";
  document.getElementById("fe-payment-method").value = e.paymentMethod || "Cash";
  openModal("festivalExpenseModal");
}

async function submitFestivalExpense(e) {
  e.preventDefault();
  const editId = document.getElementById("festival-expense-edit-id").value;
  const btn = document.getElementById("festivalExpenseSubmitBtn");
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const payload = {
    expenseTitle: document.getElementById("fe-title").value.trim(),
    category: document.getElementById("fe-category").value.trim(),
    amount: Number(document.getElementById("fe-amount").value || 0),
    expenseDate: document.getElementById("fe-date").value,
    paidTo: document.getElementById("fe-paid-to").value.trim(),
    billNumber: document.getElementById("fe-bill").value.trim(),
    receiptUrl: document.getElementById("fe-receipt").value.trim(),
    description: document.getElementById("fe-description").value.trim(),
    festival: document.getElementById("fe-festival").value.trim(),
    paymentMethod: document.getElementById("fe-payment-method").value,
  };

  try {
    if (editId) {
      await apiFetch("/festival-expenses/" + editId, "PUT", payload);
      toast("Expense updated!", "success");
    } else {
      await apiFetch("/festival-expenses", "POST", payload);
      toast("Expense added!", "success");
    }
    closeModal("festivalExpenseModal");
    loadFestivalExpenses();
  } catch (err) { toast(err.message, "error"); }
  finally {
    btn.disabled = false;
    btn.innerHTML = editId ? "Save Changes" : "Add Expense";
  }
}

async function deleteFestivalExpense(id) {
  if (!confirm("Delete this expense record?")) return;
  try {
    await apiFetch("/festival-expenses/" + id, "DELETE");
    toast("Deleted", "success");
    loadFestivalExpenses();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   FEEDBACK
===================================================== */
async function loadFeedback() {
  const tbody = document.getElementById("tbl-feedback");
  tbody.innerHTML = loadingRow(6);
  try {
    const res  = await apiFetch("/feedback/admin");
    const list = res.data || [];
    if (!list.length) { tbody.innerHTML = emptyRow(6, "No feedback"); return; }
    tbody.innerHTML = list.map(f => `<tr>
      <td>${f.type}</td>
      <td>${f.isAnonymous ? "Anonymous" : (f.name || "—")}</td>
      <td>${"⭐".repeat(Math.min(5, f.rating || 1))}</td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${f.content}</td>
      <td><span class="status-badge ${(f.status||"").toLowerCase()}">${f.status}</span></td>
      <td>
        <div class="action-cell">
          ${f.status !== "Approved" ? `<button class="btn-approve" onclick="moderateFeed('${f._id}','Approved')">✅</button>` : ""}
          ${f.status !== "Rejected" ? `<button class="btn-reject"  onclick="moderateFeed('${f._id}','Rejected')">❌</button>` : ""}
        </div>
      </td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(6, err.message); }
}

async function moderateFeed(id, status) {
  try {
    await apiFetch("/feedback/" + id + "/status", "PUT", { status });
    toast("Feedback " + status, "success"); loadFeedback();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   SETTINGS (CMS)
===================================================== */
async function loadSettings() {
  try {
    const res = await apiFetch("/settings/app");
    const s   = res.data || {};
    const sl  = s.socialLinks || {};
    const set = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== null) el.value = val; };

    // Site Identity
    set("s-title",    s.siteTitle);
    set("s-tagline",  s.tagline);
    set("s-logo",     s.logoUrl);
    // Contact
    set("s-phone",    s.contactPhone);
    set("s-email",    s.contactEmail);
    set("s-whatsapp", s.whatsappNumber);
    set("s-address",  s.address);
    // Social
    set("s-facebook",  sl.facebook);
    set("s-instagram", sl.instagram);
    set("s-youtube",   sl.youtube);
    set("s-twitter",   sl.twitter);
    // Donation
    set("s-upiid",    s.upiId);
    set("s-upi-qr",   s.upiQrImageUrl);
    set("s-target",   s.annualDonationTarget);
    if (s.suggestedAmounts?.length) set("s-suggested", s.suggestedAmounts.join(","));
    // Bank
    set("s-bankname",   s.bankName);
    set("s-bankacname", s.bankAccountName);
    set("s-bankac",     s.bankAccountNumber);
    set("s-ifsc",       s.bankIfsc);
    // Hero
    set("s-hero-title",   s.heroTitle);
    set("s-hero-subtitle", s.heroSubtitle);
    set("s-hero-banner",  s.heroBannerUrl);
    // About
    set("s-about1",  s.aboutPara1);
    set("s-about2",  s.aboutPara2);
    set("s-mapurl",  s.mapEmbedUrl);
  } catch (err) {
    toast("Settings not loaded yet — you can still fill and save", "info");
  }
}

async function saveSettings(e) {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const get = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ""; };
  const suggested = get("s-suggested").split(",").map(s => s.trim()).filter(Boolean).map(Number).filter(n => !isNaN(n) && n > 0);

  const payload = {
    siteTitle:            get("s-title"),
    tagline:              get("s-tagline"),
    logoUrl:              get("s-logo"),
    contactPhone:         get("s-phone"),
    contactEmail:         get("s-email"),
    whatsappNumber:       get("s-whatsapp"),
    address:              get("s-address"),
    socialLinks: {
      facebook:  get("s-facebook"),
      instagram: get("s-instagram"),
      youtube:   get("s-youtube"),
      twitter:   get("s-twitter")
    },
    upiId:                get("s-upiid"),
    upiQrImageUrl:        get("s-upi-qr"),
    annualDonationTarget: Number(get("s-target") || 500000),
    suggestedAmounts:     suggested.length ? suggested : [100, 251, 500, 1001, 2100, 5000],
    bankName:             get("s-bankname"),
    bankAccountName:      get("s-bankacname"),
    bankAccountNumber:    get("s-bankac"),
    bankIfsc:             get("s-ifsc"),
    heroTitle:            get("s-hero-title"),
    heroSubtitle:         get("s-hero-subtitle"),
    heroBannerUrl:        get("s-hero-banner"),
    aboutPara1:           get("s-about1"),
    aboutPara2:           get("s-about2"),
    mapEmbedUrl:          get("s-mapurl")
  };

  try {
    await apiFetch("/settings/app", "PUT", payload);
    toast("All settings saved successfully!", "success");
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = `<i class="bi bi-check-lg"></i> Save All Settings`; }
}

/* =====================================================
   AUDIT LOGS
===================================================== */
async function loadAudit() {
  const tbody = document.getElementById("tbl-audit");
  tbody.innerHTML = loadingRow(5);
  try {
    const res  = await apiFetch("/analytics/audit-logs");
    const logs = res.data || [];
    if (!logs.length) { tbody.innerHTML = emptyRow(5, "No logs"); return; }
    tbody.innerHTML = logs.map(l => `<tr>
      <td style="white-space:nowrap">${new Date(l.timestamp || l.createdAt).toLocaleString("en-IN")}</td>
      <td>${l.userId?.name || "System"}</td>
      <td><span style="font-size:0.75rem;background:rgba(255,107,0,0.12);color:#ff8c42;padding:2px 8px;border-radius:6px">${l.action}</span></td>
      <td style="max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l.details}</td>
      <td style="font-size:0.75rem;color:#777">${l.ipAddress || "—"}</td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(5, err.message); }
}

/* =====================================================
   MODAL HELPERS
===================================================== */
function openModal(id)  { const m = document.getElementById(id); if (m) m.classList.add("open"); }
function closeModal(id) { const m = document.getElementById(id); if (m) m.classList.remove("open"); }
function renderSummaryCards(container, items) {
  if (!container) return;
  container.innerHTML = items.map(item => `
    <div class="metric-card">
      <div class="metric-icon orange"><i class="bi bi-wallet2"></i></div>
      <div>
        <h3>${item.value}</h3>
        <p>${item.label}</p>
      </div>
    </div>
  `).join("");
}

/* =====================================================
   TABLE HELPERS
===================================================== */
function loadingRow(cols) {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:20px;color:#555"><span class="spinner-sm"></span> Loading...</td></tr>`;
}
function emptyRow(cols, msg) {
  return `<tr><td colspan="${cols}" style="text-align:center;padding:20px;color:#555">${msg}</td></tr>`;
}
function setText(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }
function escHtml(s) { return String(s).replace(/'/g,"&#39;").replace(/"/g,"&quot;"); }


/* =====================================================
   COMMITTEE
===================================================== */
let committeeList = [];

async function loadCommittee() {
  const tbody = document.getElementById("tbl-committee");
  tbody.innerHTML = loadingRow(7);
  try {
    const res = await apiFetch("/settings/committee/all");
    committeeList = res.data || [];
    if (!committeeList.length) { tbody.innerHTML = emptyRow(7, "No committee members yet. Add one!"); return; }
    tbody.innerHTML = committeeList.map(m => `<tr>
      <td>${m.photo
        ? `<img src="${m.photo}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,215,0,.4);" onerror="this.style.display='none'">`
        : `<span style="width:36px;height:36px;border-radius:50%;background:rgba(255,107,0,.15);display:inline-flex;align-items:center;justify-content:center;font-size:.9rem;">${(m.name||"?")[0]}</span>`}
      </td>
      <td><strong>${m.name}</strong></td>
      <td><span style="font-size:.75rem;background:rgba(255,107,0,.12);color:#ff8c42;padding:2px 8px;border-radius:6px">${m.role}</span></td>
      <td>${m.phone || "—"}</td>
      <td>${m.order}</td>
      <td><span class="status-badge ${m.isActive ? 'approved' : 'rejected'}">${m.isActive ? "Active" : "Hidden"}</span></td>
      <td>
        <div class="action-cell">
          <button class="btn-edit" onclick="openCommitteeEditModal('${m._id}')"><i class="bi bi-pencil"></i> Edit</button>
          <button class="btn-delete" onclick="deleteCommitteeMember('${m._id}','${escHtml(m.name)}')"><i class="bi bi-trash"></i></button>
        </div>
      </td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(7, err.message); }
}

function openCommitteeModal() {
  document.getElementById("committeeModalTitle").textContent = "Add Committee Member";
  document.getElementById("committeeSubmitBtn").textContent  = "Add Member";
  document.getElementById("committee-edit-id").value = "";
  document.getElementById("committeeForm").reset();
  document.getElementById("cm-active").checked = true;
  openModal("committeeModal");
}

function openCommitteeEditModal(id) {
  const m = committeeList.find(x => x._id === id);
  if (!m) return;
  document.getElementById("committeeModalTitle").textContent = "Edit Committee Member";
  document.getElementById("committeeSubmitBtn").textContent  = "Save Changes";
  document.getElementById("committee-edit-id").value = m._id;
  document.getElementById("cm-name").value   = m.name   || "";
  document.getElementById("cm-role").value   = m.role   || "";
  document.getElementById("cm-phone").value  = m.phone  || "";
  document.getElementById("cm-email").value  = m.email  || "";
  document.getElementById("cm-photo").value  = m.photo  || "";
  document.getElementById("cm-bio").value    = m.bio    || "";
  document.getElementById("cm-order").value  = m.order  ?? 0;
  document.getElementById("cm-active").checked = m.isActive !== false;
  openModal("committeeModal");
}

async function submitCommitteeMember(e) {
  e.preventDefault();
  const editId = document.getElementById("committee-edit-id").value;
  const btn    = document.getElementById("committeeSubmitBtn");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const payload = {
    name:     document.getElementById("cm-name").value.trim(),
    role:     document.getElementById("cm-role").value.trim(),
    phone:    document.getElementById("cm-phone").value.trim(),
    email:    document.getElementById("cm-email").value.trim(),
    photo:    document.getElementById("cm-photo").value.trim(),
    bio:      document.getElementById("cm-bio").value.trim(),
    order:    Number(document.getElementById("cm-order").value || 0),
    isActive: document.getElementById("cm-active").checked
  };

  try {
    if (editId) {
      await apiFetch("/settings/committee/" + editId, "PUT", payload);
      toast("Committee member updated!", "success");
    } else {
      await apiFetch("/settings/committee", "POST", payload);
      toast("Committee member added!", "success");
    }
    closeModal("committeeModal");
    loadCommittee();
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = editId ? "Save Changes" : "Add Member"; }
}

async function deleteCommitteeMember(id, name) {
  if (!confirm(`Remove "${name}" from committee?`)) return;
  try {
    await apiFetch("/settings/committee/" + id, "DELETE");
    toast("Member removed", "success");
    loadCommittee();
  } catch (err) { toast(err.message, "error"); }
}

/* =====================================================
   SPONSORS
===================================================== */
let sponsorList = [];

async function loadSponsors() {
  const tbody = document.getElementById("tbl-sponsors");
  tbody.innerHTML = loadingRow(7);
  try {
    const res = await apiFetch("/settings/sponsors/all");
    sponsorList = res.data || [];
    if (!sponsorList.length) { tbody.innerHTML = emptyRow(7, "No sponsors yet. Add one!"); return; }
    tbody.innerHTML = sponsorList.map(s => `<tr>
      <td>${s.logo
        ? `<img src="${s.logo}" style="width:40px;height:40px;object-fit:contain;border-radius:6px;background:#fff;" onerror="this.style.display='none'">`
        : `<span style="font-size:1.2rem;">🏢</span>`}
      </td>
      <td><strong>${s.name}</strong></td>
      <td><span style="font-size:.75rem;padding:2px 8px;border-radius:6px;background:rgba(255,215,0,.12);color:#ffd700;">${s.tier}</span></td>
      <td>${s.website ? `<a href="${s.website}" target="_blank" style="color:#ff8c42;font-size:.8rem;">${s.website.replace(/https?:\/\//,"")}</a>` : "—"}</td>
      <td>${s.order}</td>
      <td><span class="status-badge ${s.isActive ? 'approved' : 'rejected'}">${s.isActive ? "Active" : "Hidden"}</span></td>
      <td>
        <div class="action-cell">
          <button class="btn-edit" onclick="openSponsorEditModal('${s._id}')"><i class="bi bi-pencil"></i> Edit</button>
          <button class="btn-delete" onclick="deleteSponsor('${s._id}','${escHtml(s.name)}')"><i class="bi bi-trash"></i></button>
        </div>
      </td>
    </tr>`).join("");
  } catch (err) { tbody.innerHTML = emptyRow(7, err.message); }
}

function openSponsorModal() {
  document.getElementById("sponsorModalTitle").textContent = "Add Sponsor";
  document.getElementById("sponsorSubmitBtn").textContent  = "Add Sponsor";
  document.getElementById("sponsor-edit-id").value = "";
  document.getElementById("sponsorForm").reset();
  document.getElementById("sp-active").checked = true;
  openModal("sponsorModal");
}

function openSponsorEditModal(id) {
  const s = sponsorList.find(x => x._id === id);
  if (!s) return;
  document.getElementById("sponsorModalTitle").textContent = "Edit Sponsor";
  document.getElementById("sponsorSubmitBtn").textContent  = "Save Changes";
  document.getElementById("sponsor-edit-id").value = s._id;
  document.getElementById("sp-name").value    = s.name    || "";
  document.getElementById("sp-tier").value    = s.tier    || "Community";
  document.getElementById("sp-logo").value    = s.logo    || "";
  document.getElementById("sp-website").value = s.website || "";
  document.getElementById("sp-desc").value    = s.description || "";
  document.getElementById("sp-order").value   = s.order   ?? 0;
  document.getElementById("sp-active").checked = s.isActive !== false;
  openModal("sponsorModal");
}

async function submitSponsor(e) {
  e.preventDefault();
  const editId = document.getElementById("sponsor-edit-id").value;
  const btn    = document.getElementById("sponsorSubmitBtn");
  btn.disabled = true; btn.innerHTML = `<span class="spinner-sm"></span> Saving...`;

  const payload = {
    name:        document.getElementById("sp-name").value.trim(),
    tier:        document.getElementById("sp-tier").value,
    logo:        document.getElementById("sp-logo").value.trim(),
    website:     document.getElementById("sp-website").value.trim(),
    description: document.getElementById("sp-desc").value.trim(),
    order:       Number(document.getElementById("sp-order").value || 0),
    isActive:    document.getElementById("sp-active").checked
  };

  try {
    if (editId) {
      await apiFetch("/settings/sponsors/" + editId, "PUT", payload);
      toast("Sponsor updated!", "success");
    } else {
      await apiFetch("/settings/sponsors", "POST", payload);
      toast("Sponsor added!", "success");
    }
    closeModal("sponsorModal");
    loadSponsors();
  } catch (err) { toast(err.message, "error"); }
  finally { btn.disabled = false; btn.innerHTML = editId ? "Save Changes" : "Add Sponsor"; }
}

async function deleteSponsor(id, name) {
  if (!confirm(`Remove sponsor "${name}"?`)) return;
  try {
    await apiFetch("/settings/sponsors/" + id, "DELETE");
    toast("Sponsor removed", "success");
    loadSponsors();
  } catch (err) { toast(err.message, "error"); }
}

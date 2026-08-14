/* ============ اشتراکی: پوسته، ناوبری، ابزارهای مشترک ============ */
"use strict";

/* ---------- حافظه امن (در برخی پیش‌نمایش‌ها localStorage در دسترس نیست) ---------- */
const safeStore = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};

/* ---------- تعریف منو (یک منبع واحد برای همه صفحات) ---------- */
const NAV = [
  { page: "index", label: "نمای کلی",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>` },
  { page: "water", label: "آزمایشات آب",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.7s6 6.9 6 11.3a6 6 0 1 1-12 0C6 9.6 12 2.7 12 2.7z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/></svg>` },
  { page: "occmed", label: "معاینات و طب کار",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/><path d="M18.5 4.5l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5z"/></svg>` },
  { page: "incidents", label: "حوادث و تحلیل",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/><path d="M12 17v-5"/></svg>` },
  { page: "reports", label: "گزارش‌گیری",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>` },
  { page: "settings", label: "اتصال و تنظیمات",
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>` },
];

function pageHref(p) { return p === "index" ? "index.html" : p + ".html"; }

/* ---------- ثابت‌های مشترک ---------- */
const POINTS_ORDER = ["آب پروسه فلوتاسیون", "آب استخر باطله", "فاضلاب صنعتی", "خروجی تصفیه‌خانه", "آب شرب", "آب خنک‌کننده"];
const EXAM_TYPES = ["بدو استخدام", "دوره‌ای", "بازگشت به کار", "پایش شغلی"];
const SEV_ORDER = ["جزئی", "متوسط", "جدی", "بسیار جدی", "نزدیک به حادثه"];

/* ---------- ساخت پوسته (سایدبار + هدر + فوتر) ---------- */
function initShell(active) {
  const navHtml = NAV.map((n) => `
    <a class="nav-item ${n.page === active ? "active" : ""}" href="${pageHref(n.page)}">${n.icon}<span>${n.label}</span></a>`).join("");

  document.getElementById("sidebar").innerHTML = `
    <div class="brand">
      <div class="brand-logo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
        </svg>
      </div>
      <div class="brand-text">
        <div class="brand-title">داشبورد HSE</div>
        <div class="brand-sub" id="brandSub">کارخانه سرب و روی</div>
      </div>
    </div>
    <nav class="nav">${navHtml}</nav>
    <div class="sidebar-foot">
      <div class="data-chip" id="dataChip"><span class="dot ok"></span><span id="dataChipText">داده نمونه</span></div>
      <div class="foot-note" id="footNote">به‌روزرسانی: —</div>
    </div>`;

  document.getElementById("topbar").innerHTML = `
    <button class="icon-btn burger" id="burgerBtn" aria-label="منو">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
    </button>
    <div class="page-title-wrap">
      <h1 class="page-title" id="pageTitle"></h1>
      <div class="page-sub" id="pageSub"></div>
    </div>
    <div class="topbar-actions">
      <button class="btn btn-ghost" id="themeToggle" title="تغییر تم">
        <svg class="ic-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        <svg class="ic-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      </button>
      <a class="btn btn-primary" href="reports.html">📄 گزارش ماهانه</a>
    </div>`;

  document.getElementById("footer").innerHTML = `داشبورد HSE — کارخانه فرآوری سرب و روی (فلوتاسیون) · مدیریت ایمنی، بهداشت و محیط زیست`;

  document.getElementById("burgerBtn").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
  document.getElementById("themeToggle").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    safeStore.set("hse-theme", next);
    if (window.PageModule && PageModule.render) PageModule.render(); // بازسازی نمودارها با رنگ جدید
  });
}

/* ---------- وضعیت داده ---------- */
function refreshMeta() {
  const modeTxt = { sample: "داده نمونه", sheets: "گوگل شیت", uploaded: "آپلود دستی", embedded: "داده داخلی (بدون سرور)" }[Store.state.mode] || "نامشخص";
  const hasErr = Store.state.errors && Object.keys(Store.state.errors).length;
  document.getElementById("dataChip").innerHTML = `<span class="dot ${hasErr ? "err" : "ok"}"></span><span>${modeTxt}</span>`;
  document.getElementById("footNote").textContent = "به‌روزرسانی: " + (Store.state.updated ? new Date(Store.state.updated).toLocaleString("fa-IR") : "—");
  const plant = Store.settings.plant_name || "کارخانه سرب و روی";
  document.getElementById("brandSub").textContent = plant;
}

/* ---------- ابزارهای مشترک ---------- */
const App = {
  toast(msg, type) {
    const el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = msg;
    document.getElementById("toasts").appendChild(el);
    setTimeout(() => el.remove(), 4200);
  },
  busy(on) {
    let el = document.getElementById("busyOverlay");
    if (on) {
      if (!el) {
        el = document.createElement("div");
        el.id = "busyOverlay";
        el.style.cssText = "position:fixed;inset:0;background:rgba(4,8,18,.45);z-index:400;display:flex;align-items:center;justify-content:center;backdrop-filter:blur(2px)";
        el.innerHTML = `<div style="background:var(--card);border:1px solid var(--border);padding:18px 28px;border-radius:14px;font-weight:600;color:var(--text);box-shadow:var(--shadow)">⏳ در حال بارگذاری داده...</div>`;
        document.body.appendChild(el);
      }
    } else if (el) el.remove();
  },
  downloadExport(ds) {
    // ساخت CSV سمت کلاینت — بدون نیاز به سرور
    const rows = (Store.state.datasets[ds] || []);
    if (!rows.length) { this.toast("داده‌ای برای خروجی نیست", "warn"); return; }
    const headers = Object.keys(rows[0]);
    const esc = (v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const csv = "\uFEFF" + headers.map(esc).join(",") + "\n" + rows.map((r) => headers.map((h) => esc(r[h])).join(",")).join("\n");
    this.downloadBlob(csv, ds + ".csv", "text/csv;charset=utf-8");
  },
  downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime || "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  },
  downloadTemplate(name) {
    // ابتدا از داده داخلی (بدون سرور)، سپس از سرور
    const t = EMBEDDED && EMBEDDED.templates && EMBEDDED.templates[name];
    if (t) {
      if (t.type === "base64") {
        const bin = atob(t.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        this.downloadBlob(bytes, name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      } else {
        this.downloadBlob("\uFEFF" + t.data, name, "text/csv;charset=utf-8");
      }
      return;
    }
    window.location.href = "api/template/" + name;
  },
  downloadXlsx(ds) {
    const rows = (Store.state.datasets[ds] || []).slice();
    if (!rows.length) { this.toast("داده‌ای برای خروجی نیست", "warn"); return; }
    try {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, { water: "آب", occmed: "معاینات", incidents: "حوادث" }[ds] || ds);
      XLSX.writeFile(wb, ds + ".xlsx");
      this.toast("فایل اکسل آماده شد ✅", "ok");
    } catch (e) { this.toast("خطا در ساخت اکسل: " + e.message, "err"); }
  },
};

/* ---------- قطعه‌های UI ---------- */
function card(title, sub, bodyHtml, extra) {
  return `<div class="card">
    <div class="card-head"><div><div class="card-title">${title}</div>${sub ? `<div class="card-sub">${sub}</div>` : ""}</div>${extra || ""}</div>
    <div class="card-body">${bodyHtml}</div></div>`;
}
function chartDiv(id, h) { return `<div id="${id}" class="chart-box ${h || ""}"></div>`; }
function kpi(label, value, unit, delta, cls, sub) {
  const d = delta == null ? "" : `<div class="kpi-delta">${delta}</div>`;
  return `<div class="kpi ${cls || "accent"}">
    <div class="kpi-label">${label}</div>
    <div class="kpi-value">${value}${unit ? `<span class="unit">${unit}</span>` : ""}</div>
    ${d}${sub ? `<div class="kpi-delta">${sub}</div>` : ""}</div>`;
}
function deltaArrow(cur, prev, goodWhenUp) {
  if (prev == null || cur == null) return "";
  const diff = cur - prev;
  if (Math.abs(diff) < 0.01) return `<span class="flat">بدون تغییر نسبت به ماه قبل</span>`;
  const up = diff > 0;
  const good = goodWhenUp ? up : !up;
  const arrow = up ? "▲" : "▼";
  return `<span class="${good ? "up" : "down"}">${arrow} ${faNum(Math.abs(diff), 0)}</span> نسبت به ماه قبل`;
}
function monthSelect(id, val, withAll, emptyLabel) {
  const opts = Store.months.length
    ? Store.months.map((k) => `<option value="${k}" ${k === val ? "selected" : ""}>${monthLabel(k)}</option>`).join("")
    : `<option value="">${emptyLabel || "بدون داده"}</option>`;
  return `<select id="${id}" class="filter-select">${withAll ? '<option value="همه">همه</option>' : ""}${opts}</select>`;
}
function sevBadge(s) {
  const map = { "جزئی": ["green", "جزئی"], "متوسط": ["amber", "متوسط"], "جدی": ["red", "جدی"], "بسیار جدی": ["purple", "بسیار جدی"], "نزدیک به حادثه": ["blue", "نزدیک به حادثه"] };
  const m = map[s] || ["gray", s];
  return `<span class="badge ${m[0]}">${m[1]}</span>`;
}
function fitBadge(f) {
  if (f === "مناسب") return `<span class="badge green">مناسب</span>`;
  if (f === "مناسب با محدودیت") return `<span class="badge amber">مناسب با محدودیت</span>`;
  return `<span class="badge red">نامناسب</span>`;
}
function empty(msg) {
  return `<div class="empty-state"><div class="big">📭</div>${msg || "داده‌ای برای نمایش وجود ندارد"}</div>`;
}

/* ---------- راه‌اندازی هر صفحه ---------- */
async function bootPage(active, title, sub) {
  initShell(active);
  document.getElementById("pageTitle").textContent = title;
  document.getElementById("pageSub").textContent = sub;
  App.busy(true);
  try {
    const online = await Store.fetchState();
    Store.process();
    refreshMeta();
    if (window.PageModule && PageModule.render) PageModule.render();
    if (!online) App.toast("حالت بدون سرور: داده نمونه داخلی نمایش داده می‌شود. برای اتصال به گوگل شیت، سرور را اجرا کنید.", "warn");
  } catch (e) {
    App.toast("خطا: " + e.message, "err");
  }
  App.busy(false);
}

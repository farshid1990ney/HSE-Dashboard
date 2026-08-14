/* ============ صفحه: اتصال و تنظیمات ============ */
"use strict";

window.PageModule = {
  render() {
    const content = document.getElementById("content");
    const counts = { water: Store.water.length, occmed: Store.occmed.length, incidents: Store.incidents.length, standards: Store.standards.length };
    const modeTxt = { sample: "داده نمونه", sheets: "گوگل شیت", uploaded: "آپلود دستی", embedded: "داده داخلی (بدون سرور)" }[Store.state.mode] || "—";
    const upd = Store.state.updated ? new Date(Store.state.updated).toLocaleString("fa-IR") : "—";

    content.innerHTML = `
      <div class="tabs">
        <div class="tab active" data-tab="source">منبع داده</div>
        <div class="tab" data-tab="indicators">شاخص‌ها و تنظیمات واحد</div>
        <div class="tab" data-tab="help">راهنمای اتصال</div>
      </div>
      <div id="settingsBody"></div>
    `;

    const renderTab = (tab) => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab));
      if (tab === "source") this._source(document.getElementById("settingsBody"), { counts, modeTxt, upd });
      else if (tab === "indicators") this._indicators(document.getElementById("settingsBody"));
      else this._help(document.getElementById("settingsBody"));
    };
    document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => renderTab(t.dataset.tab)));
    renderTab("source");
  },

  _source(body, meta) {
    const { counts, modeTxt, upd } = meta;
    const urls = Store.state.urls || {};
    const errs = Store.state.errors || {};
    const urlInput = (ds, label, key) => `
      <div style="margin-bottom:10px">
        <label class="field-label">${label}</label>
        <input type="url" class="url-input" id="url_${ds}" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv..." value="${(urls[key] || urls[ds] || "").replace(/"/g, "&quot;")}">
        ${errs[ds] ? `<div style="color:var(--red);font-size:0.72rem;margin-top:4px">⚠ ${errs[ds]}</div>` : ""}
      </div>`;

    body.innerHTML = `
      <div class="grid-2-1" style="grid-template-columns:1.6fr 1fr">
        <div class="card card-pad">
          <div class="card-title" style="margin-bottom:12px">اتصال به گوگل شیت</div>
          <div class="help-note" style="margin-bottom:14px">
            <b>ساده‌ترین راه:</b> در گوگل شیت از منوی <b>File → Share → Publish to web</b> گزینه
            <b>Entire document</b> و فرمت <b>Microsoft Excel (.xlsx)</b> را انتخاب و <b>Publish</b> را بزنید؛
            لینک را در فیلد زیر بچسبانید. داشبورد خودش برگه‌ها را پیدا می‌کند (ستون‌های فارسی مثل «سرب»، «تاریخ»، «بخش» را هم می‌فهمد).
          </div>
          <div style="margin-bottom:16px">
            <label class="field-label">لینک اکسل کامل (توصیه‌شده)</label>
            <input type="url" class="url-input" id="url_workbook" placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=xlsx" value="${(urls.workbook || "").replace(/"/g, "&quot;")}">
            ${errs.workbook ? `<div style="color:var(--red);font-size:0.72rem;margin-top:4px">⚠ ${errs.workbook}</div>` : ""}
          </div>
          <div class="card-sub" style="margin-bottom:10px">یا لینک CSV جداگانه برای هر برگه (روش قدیمی):</div>
          ${urlInput("water", "آزمایشات آب", "water")}
          ${urlInput("occmed", "معاینات طب کار", "occmed")}
          ${urlInput("incidents", "حوادث", "incidents")}
          ${urlInput("standards", "حدود مجاز (اختیاری)", "standards")}
          ${urlInput("settings", "تنظیمات واحد (اختیاری)", "settings")}
          <div style="display:flex;gap:10px;margin-top:14px">
            <button class="btn btn-primary" id="saveUrls">بارگذاری از لینک‌ها</button>
            <button class="btn btn-ghost" id="useSample">استفاده از داده نمونه</button>
          </div>
        </div>
        <div>
          <div class="card card-pad" style="margin-bottom:14px">
            <div class="card-title" style="margin-bottom:10px">وضعیت داده</div>
            <div class="status-line" style="margin-bottom:6px"><span class="dot ${Store.state.errors && Object.keys(Store.state.errors).length ? "err" : "ok"}"></span> منبع: <b>${modeTxt}</b></div>
            <div class="status-line" style="margin-bottom:6px">به‌روزرسانی: ${upd}</div>
            <table class="data-table" style="margin-top:10px">
              <thead><tr><th>دیتاست</th><th>تعداد ردیف</th></tr></thead>
              <tbody>
                <tr><td>آزمایشات آب</td><td class="num">${faNum(counts.water, 0)}</td></tr>
                <tr><td>معاینات</td><td class="num">${faNum(counts.occmed, 0)}</td></tr>
                <tr><td>حوادث</td><td class="num">${faNum(counts.incidents, 0)}</td></tr>
                <tr><td>حدود مجاز سفارشی</td><td class="num">${faNum(counts.standards, 0)}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="card card-pad">
            <div class="card-title" style="margin-bottom:10px">آپلود دستی (CSV)</div>
            <div class="help-note" style="margin-bottom:10px">اگر لینک شیت ندارید، خروجی CSV هر برگه را دانلود و اینجا آپلود کنید.</div>
            ${["water", "occmed", "incidents"].map((ds) => `
              <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center">
                <input type="file" accept=".csv,text/csv" id="file_${ds}" style="flex:1;font-size:0.72rem">
                <button class="btn btn-soft btn-sm" onclick="App.uploadFile('${ds}')">آپلود</button>
              </div>`).join("")}
          </div>
        </div>
      </div>
    `;

    document.getElementById("saveUrls").addEventListener("click", async () => {
      const urls2 = {};
      for (const ds of ["workbook", "water", "occmed", "incidents", "standards", "settings"]) urls2[ds] = document.getElementById("url_" + ds).value.trim();
      if (!Object.values(urls2).some(Boolean)) { App.toast("حداقل یک لینک وارد کنید", "warn"); return; }
      App.busy(true);
      let res;
      try { res = await Store.loadUrls(urls2); }
      catch (e) { App.busy(false); App.toast(e.message, "err"); return; }
      App.busy(false);
      let anyOk = false;
      if (res && res.results) {
        for (const [ds, r] of Object.entries(res.results)) {
          if (r && r.error) App.toast(`${ds === "workbook" ? "اکسل" : ds}: ${r.error}`, "err");
          if (r && r.rows > 0 && !r.error) anyOk = true;
        }
      }
      if (anyOk) { App.toast("داده‌ها با موفقیت بارگذاری شد ✅", "ok"); }
      else if (res && res.results && Object.keys(res.results).length) { App.toast("داده‌ای بارگذاری نشد؛ شیت را چک کنید", "warn"); }
      Store.process();
      refreshMeta();
      this.render();
    });

    document.getElementById("useSample").addEventListener("click", async () => {
      App.busy(true);
      await Store.loadSample();
      App.busy(false);
      Store.process();
      App.toast("داده نمونه بارگذاری شد ✅", "ok");
      refreshMeta();
      this.render();
    });
  },

  _indicators(body) {
    const s = Store.settings;
    const fields = [
      ["plant_name", "نام کارخانه / واحد", s.plant_name || "کارخانه فرآوری سرب و روی (فلوتاسیون)"],
      ["workforce_count", "تعداد کل پرسنل", s.workforce_count || "187"],
      ["monthly_work_hours", "ساعت کار کل در ماه", s.monthly_work_hours || "33000"],
      ["blood_lead_limit", "حد مجاز سرب خون (µg/dL)", s.blood_lead_limit || "40"],
    ];
    body.innerHTML = `
      <div class="card card-pad" style="max-width:640px">
        <div class="card-title" style="margin-bottom:6px">شاخص‌ها و تنظیمات واحد</div>
        <div class="card-sub" style="margin-bottom:16px">این مقادیر در محاسبه نرخ حوادث، پوشش معاینات و گزارش‌ها استفاده می‌شود. با ذخیره، در دیتاست «تنظیمات» گوگل شیت شما نیز ثبت می‌شود.</div>
        ${fields.map(([k2, label, v]) => `
          <div class="setting-row">
            <label class="field-label grow" style="margin:0">${label}</label>
            <input type="text" id="ind_${k2}" value="${v.replace(/"/g, "&quot;")}" style="width:220px">
          </div>`).join("")}
        <button class="btn btn-primary" id="saveInd">ذخیره تنظیمات</button>
      </div>
    `;
    document.getElementById("saveInd").addEventListener("click", async () => {
      const vals = {};
      for (const [k2] of fields) vals[k2] = document.getElementById("ind_" + k2).value.trim();
      const merged = { ...s, ...vals };
      const keys = ["key", "value", "description"];
      const descs = { plant_name: "نام واحد", workforce_count: "تعداد کل پرسنل", monthly_work_hours: "ساعت کار کل در ماه", blood_lead_limit: "حد مجاز سرب خون (µg/dL)" };
      const rows = Object.entries(merged).map(([k3, v]) => ({ key: k3, value: v, description: descs[k3] || "" }));
      const esc = (v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const csv = "\uFEFF" + keys.join(",") + "\n" + rows.map((r) => keys.map((h) => esc(r[h])).join(",")).join("\n");
      App.busy(true);
      let res;
      try { res = await Store.uploadDataset("settings", csv); }
      catch (e) { App.busy(false); App.toast(e.message, "err"); return; }
      App.busy(false);
      Store.process();
      if (res.ok) { App.toast("تنظیمات ذخیره شد ✅", "ok"); refreshMeta(); this.render(); }
      else App.toast("خطا در ذخیره: " + (res.error || ""), "err");
    });
  },

  _help(body) {
    body.innerHTML = `
      <div class="card card-pad" style="max-width:780px">
        <div class="card-title" style="margin-bottom:12px">راهنمای اتصال به گوگل شیت</div>
        <div style="line-height:2;font-size:0.85rem;color:var(--text-2)">
          <p><b>✅ روش سریع (توصیه‌شده):</b></p>
          <p><b>۱.</b> در گوگل شیت: <b>File → Share → Publish to web</b></p>
          <p><b>۲.</b> گزینه <b>Entire document</b> و فرمت <b>Microsoft Excel (.xlsx)</b> را انتخاب و <b>Publish</b> را بزنید.</p>
          <p><b>۳.</b> لینکی که می‌گیرد را در فیلد «لینک اکسل کامل» در بخش «منبع داده» بچسبانید و «بارگذاری از لینک‌ها» را بزنید.</p>
          <p style="margin-top:8px">📌 داشبورد خودش برگه‌ها را تشخیص می‌دهد (نام برگه شامل «آب»، «معاینات» یا «حوادث» باشد) و ستون‌های فارسی را می‌فهمد: «تاریخ»، «نقطه نمونه‌برداری»، «سرب»، «روی»، «کد پرسنل»، «بخش»، «شیفت»، «علت ریشه‌ای» و... اگر عنوان ستون‌ها با این موارد متفاوت بود، کافی است به ما بگویید تا تطبیق را اضافه کنیم.</p>
          <p style="margin-top:8px"><b>روش قدیمی (CSV هر برگه جدا):</b> برای هر برگه از همان منو فرمت <b>CSV</b> را انتخاب و لینک جدا بچسبانید.</p>
          <p style="margin-top:8px">💡 اگر شیت شما خالی است، ابتدا از صفحه «گزارش‌گیری» قالب <b>HSE_Dashboard_Template.xlsx</b> را دانلود و در گوگل شیت Import کنید (File → Import → Upload) تا ستون‌ها آماده شود، سپس داده را وارد کنید.</p>
          <p style="margin-top:8px">🔒 همه‌چیز مستقیم بین شیت و این داشبورد است؛ داده‌ها روی سرور دیگری ذخیره نمی‌شود.</p>
        </div>
      </div>
    `;
  },
};

/* آپلود فایل — تعریف تابع روی App برای onclick */
App.uploadFile = async function (ds) {
  const input = document.getElementById("file_" + ds);
  const file = input && input.files[0];
  if (!file) { App.toast("ابتدا فایل را انتخاب کنید", "warn"); return; }
  const text = await file.text();
  App.busy(true);
  let res;
  try { res = await Store.uploadDataset(ds, text); }
  catch (e) { App.busy(false); App.toast(e.message, "err"); return; }
  App.busy(false);
  Store.process();
  if (res.ok) {
    App.toast(`${faNum(res.rows, 0)} ردیف برای ${ds} بارگذاری شد ✅`, "ok");
    refreshMeta();
    window.PageModule.render();
  } else {
    App.toast("خطا: " + (res.error || "فایل نامعتبر"), "err");
  }
  input.value = "";
};

document.addEventListener("DOMContentLoaded", () => bootPage("settings", "اتصال و تنظیمات", "اتصال به گوگل شیت، آپلود داده و تنظیم شاخص‌ها"));

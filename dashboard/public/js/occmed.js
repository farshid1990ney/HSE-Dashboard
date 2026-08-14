/* ============ صفحه: معاینات و طب کار ============ */
"use strict";

window.PageModule = {
  state: { type: "همه", dept: "همه", from: null, to: null },

  render() {
    const content = document.getElementById("content");
    const s = this.state;
    const depts = [...new Set(Store.occmed.map((o) => o.dept))].sort();
    const deptOpts = ["همه", ...depts].map((d) => `<option ${d === s.dept ? "selected" : ""}>${d}</option>`).join("");
    const typeOpts = ["همه", ...EXAM_TYPES].map((t) => `<option ${t === s.type ? "selected" : ""}>${t}</option>`).join("");

    content.innerHTML = `
      <div class="filterbar">
        <div class="filter-group"><label class="field-label">نوع معاینه</label><select id="oType">${typeOpts}</select></div>
        <div class="filter-group"><label class="field-label">بخش</label><select id="oDept">${deptOpts}</select></div>
        <div class="filter-group"><label class="field-label">از ماه</label>${monthSelect("oFrom", s.from, true)}</div>
        <div class="filter-group"><label class="field-label">تا ماه</label>${monthSelect("oTo", s.to, true)}</div>
        <button class="btn btn-soft" id="oReset">✕ پاک کردن فیلتر</button>
      </div>
      <div id="occKpis"></div>
      <div class="grid-2">
        ${card("معاینات ماهانه", "بر اساس نوع معاینه", chartDiv("oMonth"))}
        ${card("میانگین سرب خون", "روند ماهانه با خط حد مجاز", chartDiv("oLead"))}
      </div>
      <div class="grid-3" style="margin-top:16px">
        ${card("توزیع سرب خون", "توزیع غلظت سرب خون پرسنل (µg/dL)", chartDiv("oHist"))}
        ${card("وضعیت تناسب", "نتیجه ارزیابی‌های پزشکی", chartDiv("oFit"))}
        ${card("معاینات بر اساس بخش", "توزیع معاینات", chartDiv("oDeptD"))}
      </div>
      <div style="margin-top:16px">
        ${card("آخرین معاینات", "پایش سلامت شغلی پرسنل", '<div class="table-wrap" style="max-height:380px"><table class="data-table" id="occTable"></table></div>')}
      </div>
    `;

    document.getElementById("oType").addEventListener("change", (e) => { this.state.type = e.target.value; this.render(); });
    document.getElementById("oDept").addEventListener("change", (e) => { this.state.dept = e.target.value; this.render(); });
    document.getElementById("oFrom").addEventListener("change", (e) => { this.state.from = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("oTo").addEventListener("change", (e) => { this.state.to = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("oReset").addEventListener("click", () => { this.state = { type: "همه", dept: "همه", from: null, to: null }; this.render(); });

    this._charts();
  },

  _filtered() {
    const s = this.state;
    let rows = Store.occmed;
    if (s.type !== "همه") rows = rows.filter((r) => r.type === s.type);
    if (s.dept !== "همه") rows = rows.filter((r) => r.dept === s.dept);
    return rows.filter((r) => (!s.from || r.key >= s.from) && (!s.to || r.key <= s.to));
  },

  _charts() {
    const rows = this._filtered();
    const limit = +Store.settings.blood_lead_limit || 40;

    if (!rows.length) {
      document.querySelectorAll(".chart-box").forEach((el) => { el.innerHTML = empty("در بازه انتخابی داده‌ای نیست"); });
      document.getElementById("occTable").innerHTML = "";
      document.getElementById("occKpis").innerHTML = "";
      return;
    }

    const k = Store.kpis();
    const avgLead = rows.length ? +(rows.reduce((s2, r) => s2 + (r.bloodLead || 0), 0) / rows.length).toFixed(1) : 0;
    const highLead = rows.filter((r) => r.bloodLead != null && r.bloodLead >= limit).length;

    document.getElementById("occKpis").innerHTML = `
      <div class="kpi-grid">
        ${kpi("معاینات بازه", faNum(rows.length, 0), "نفر", "", "blue")}
        ${kpi("پوشش ماه جاری", k.coverage == null ? "—" : faNum(k.coverage, 0), "٪", "", k.coverage != null && k.coverage < 80 ? "amber" : "green")}
        ${kpi("میانگین سرب خون", faNum(avgLead, 1), "µg/dL", "", avgLead >= limit * 0.8 ? "amber" : "green")}
        ${kpi("موارد سرب ≥ حد مجاز", faNum(highLead, 0), "نفر", "", highLead ? "red" : "green", `حد مجاز: ${faNum(limit, 0)} µg/dL`)}
      </div>`;

    // معاینات ماهانه
    const byMonth = {}, types = {};
    for (const o of rows) { if (o.key === "نامشخص") continue; byMonth[o.key] = byMonth[o.key] || {}; byMonth[o.key][o.type] = (byMonth[o.key][o.type] || 0) + 1; types[o.type] = 1; }
    const tList = Object.keys(types).length ? Object.keys(types) : EXAM_TYPES;
    Charts.barChart(document.getElementById("oMonth"), {
      keys: Store.months.map(monthLabelShort), stacked: true, digits: 0,
      series: tList.map((t) => ({ name: t, data: Store.months.map((m) => (byMonth[m] || {})[t] || 0) })),
    });

    // میانگین سرب خون
    const avg = {}, cnt = {};
    for (const o of rows) if (o.bloodLead != null && o.key !== "نامشخص") { avg[o.key] = (avg[o.key] || 0) + o.bloodLead; cnt[o.key] = (cnt[o.key] || 0) + 1; }
    const leadData = Store.months.map((m) => cnt[m] ? +(avg[m] / cnt[m]).toFixed(1) : null);
    Charts.lineChart(document.getElementById("oLead"), {
      keys: Store.months.map(monthLabelShort), digits: 1, unit: " µg/dL",
      series: [{
        name: "میانگین سرب خون", data: leadData, color: "#8b5cf6", area: true,
        markLine: { silent: true, symbol: "none", lineStyle: { color: "#ef4444", type: "dashed" }, data: [{ yAxis: limit }], label: { formatter: "حد مجاز " + faNum(limit, 0), color: "#ef4444", fontSize: 10, fontFamily: "'Vazirmatn'" } },
      }],
    });

    // هیستوگرام
    const bins = ["0-10", "10-20", "20-30", "30-40", "40-50", "50-60", "60+"];
    const counts = new Array(7).fill(0);
    for (const o of rows) if (o.bloodLead != null) {
      const v = o.bloodLead;
      counts[v < 10 ? 0 : v < 20 ? 1 : v < 30 ? 2 : v < 40 ? 3 : v < 50 ? 4 : v < 60 ? 5 : 6]++;
    }
    Charts.barChart(document.getElementById("oHist"), {
      keys: bins, digits: 0, series: [{ name: "تعداد", data: counts, color: "#8b5cf6" }],
    });
    Charts.get(document.getElementById("oHist")).setOption({
      series: [{ label: { show: true, position: "top", fontSize: 10, color: Charts.C().text2, fontFamily: "'Vazirmatn'", formatter: (p) => p.value ? faNum(p.value, 0) : "" } }],
    });

    // تناسب
    const fitC = {};
    for (const o of rows) fitC[o.fitness] = (fitC[o.fitness] || 0) + 1;
    Charts.donutChart(document.getElementById("oFit"), {
      data: [
        { name: "مناسب", value: fitC["مناسب"] || 0, color: "#10b981" },
        { name: "مناسب با محدودیت", value: fitC["مناسب با محدودیت"] || 0, color: "#f59e0b" },
        { name: "نامناسب", value: fitC["نامناسب"] || 0, color: "#ef4444" },
      ].filter((d) => d.value > 0),
    });

    // بخش
    const deptC = {};
    for (const o of rows) deptC[o.dept] = (deptC[o.dept] || 0) + 1;
    Charts.donutChart(document.getElementById("oDeptD"), { data: Object.entries(deptC).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ name: n, value: v })) });

    // جدول
    const tbl = rows.slice(-25).reverse();
    document.getElementById("occTable").innerHTML = `<thead><tr><th>تاریخ</th><th>نوع معاینه</th><th>کد</th><th>نام</th><th>بخش</th><th>سرب خون (µg/dL)</th><th>تناسب</th></tr></thead><tbody>${
      tbl.map((o) => `<tr>
        <td>${o.parsed.label}</td><td>${o.type}</td><td class="num">${o.employee_code || "—"}</td><td>${o.employee_name || "—"}</td><td>${o.dept}</td>
        <td class="num" ${o.bloodLead != null && o.bloodLead >= limit ? `style="color:var(--red);font-weight:700"` : ""}>${o.bloodLead == null ? "—" : faNum(o.bloodLead, 1)}</td>
        <td>${fitBadge(o.fitness)}</td></tr>`).join("")
    }</tbody>`;
  },
};

document.addEventListener("DOMContentLoaded", () => bootPage("occmed", "معاینات و طب کار", "پایش سلامت شغلی، سرب خون و وضعیت تناسب پرسنل"));

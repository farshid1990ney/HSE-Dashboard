/* ============ صفحه: آزمایشات آب ============ */
"use strict";

window.PageModule = {
  state: { point: "همه", param: "Pb", from: null, to: null },

  render() {
    const content = document.getElementById("content");
    const s = this.state;
    const points = POINTS_ORDER.filter((p) => Store.water.some((w) => w.point === p));
    const pointsOpts = ["همه", ...points].map((p) => `<option ${p === s.point ? "selected" : ""}>${p}</option>`).join("");
    const paramsOpts = WATER_PARAMS.map((p) => `<option ${p === s.param ? "selected" : ""}>${p}</option>`).join("");

    content.innerHTML = `
      <div class="filterbar">
        <div class="filter-group"><label class="field-label">نقطه نمونه‌برداری</label><select id="wPoint">${pointsOpts}</select></div>
        <div class="filter-group"><label class="field-label">پارامتر</label><select id="wParam">${paramsOpts}</select></div>
        <div class="filter-group"><label class="field-label">از ماه</label>${monthSelect("wFrom", s.from, true)}</div>
        <div class="filter-group"><label class="field-label">تا ماه</label>${monthSelect("wTo", s.to, true)}</div>
        <button class="btn btn-soft" id="wReset">✕ پاک کردن فیلتر</button>
      </div>
      <div id="waterKpis"></div>
      <div class="grid-2">
        ${card("روند پارامتر", `میانگین ماهانه «${s.param}» (mg/L${s.param === "pH" ? "، بی‌واحد" : ""})`, chartDiv("wTrend"))}
        ${card("میانگین هر نقطه در بازه", `مقایسه «${s.param}» نقاط با حد مجاز (خط قرمز)`, chartDiv("wCompare"))}
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${card("نقشه حرارتی انطباق", "نسبت میانگین مقدار به حد مجاز — پارامتر × نقطه (٪)", chartDiv("wHeat", "chart-box-lg"))}
        ${card("وضعیت کل نمونه‌ها", "مجموع ارزیابی‌های پارامترها در بازه انتخابی", chartDiv("wStatus"))}
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${card("موارد عدم انطباق", "نمونه‌هایی که حداقل یک پارامتر خارج از حد مجاز داشته‌اند", '<div class="table-wrap" style="max-height:340px"><table class="data-table" id="wAlertTable"></table></div>')}
        ${card("آخرین نمونه‌ها", `جزئیات «${s.param}» در جدیدترین نمونه‌ها`, '<div class="table-wrap" style="max-height:340px"><table class="data-table" id="wLastTable"></table></div>')}
      </div>
    `;

    document.getElementById("wPoint").addEventListener("change", (e) => { this.state.point = e.target.value; this.render(); });
    document.getElementById("wParam").addEventListener("change", (e) => { this.state.param = e.target.value; this.render(); });
    document.getElementById("wFrom").addEventListener("change", (e) => { this.state.from = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("wTo").addEventListener("change", (e) => { this.state.to = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("wReset").addEventListener("click", () => { this.state = { point: "همه", param: "Pb", from: null, to: null }; this.render(); });

    this._charts();
  },

  _filtered() {
    const s = this.state;
    let rows = Store.water;
    if (s.point !== "همه") rows = rows.filter((r) => r.point === s.point);
    return rows.filter((r) => (!s.from || r.key >= s.from) && (!s.to || r.key <= s.to));
  },

  _charts() {
    const rows = this._filtered();
    const s = this.state;
    const param = s.param;

    if (!rows.length) {
      document.querySelectorAll(".chart-box").forEach((el) => { el.innerHTML = empty("در بازه انتخابی داده‌ای نیست"); });
      document.getElementById("wAlertTable").innerHTML = "";
      document.getElementById("wLastTable").innerHTML = "";
      document.getElementById("waterKpis").innerHTML = "";
      return;
    }

    // KPI
    let okC = 0, warnC = 0, alertC = 0;
    for (const r of rows) for (const p of WATER_PARAMS) {
      if (r.status[p] === "alert") alertC++;
      else if (r.status[p] === "ok" || r.status[p] === "warn") { (r.status[p] === "ok" ? okC++ : warnC++); }
    }
    const tot = okC + warnC + alertC;
    const compliance = tot ? Math.round(((okC + warnC) / tot) * 100) : 0;
    const alertSamples = rows.filter((r) => WATER_PARAMS.some((p) => r.status[p] === "alert")).length;
    document.getElementById("waterKpis").innerHTML = `
      <div class="kpi-grid">
        ${kpi("نمونه‌های بازه", faNum(rows.length, 0), "نمونه", "", "accent")}
        ${kpi("انطباق کلی", faNum(compliance, 0), "٪", "", compliance >= 95 ? "green" : compliance >= 85 ? "amber" : "red")}
        ${kpi("موارد عدم انطباق", faNum(alertC, 0), "مورد", "", alertC ? "red" : "green")}
        ${kpi("نمونه‌های پرخطر", faNum(alertSamples, 0), "نمونه", "", alertSamples ? "amber" : "green")}
      </div>`;

    // روند ماهانه
    const avgByMonth = {}, cnt = {};
    for (const k of Store.months) { avgByMonth[k] = 0; cnt[k] = 0; }
    for (const r of rows) { const v = r.values[param]; if (v != null && r.key !== "نامشخص") { avgByMonth[r.key] += v; cnt[r.key]++; } }
    const pts = s.point !== "همه" ? [s.point] : POINTS_ORDER.filter((p) => rows.some((r) => r.point === p));

    const trendSeries = pts.map((p) => {
      const avg = {}, c = {};
      for (const r of rows) if (r.point === p && r.values[param] != null && r.key !== "نامشخص") { avg[r.key] = (avg[r.key] || 0) + r.values[param]; c[r.key] = (c[r.key] || 0) + 1; }
      const data = Store.months.map((k) => c[k] ? +(avg[k] / c[k]).toFixed(2) : null);
      const series = { name: p, data };
      if (pts.length === 1) {
        const L = Store.limitFor(p, param);
        if (L && L.max != null) series.markLine = { silent: true, symbol: "none", lineStyle: { color: "#ef4444", type: "dashed", width: 1.5 }, data: [{ yAxis: L.max }], label: { formatter: "حد مجاز " + faNum(L.max, 2), color: "#ef4444", fontSize: 10, fontFamily: "'Vazirmatn'" } };
      }
      return series;
    });
    Charts.lineChart(document.getElementById("wTrend"), { keys: Store.months.map(monthLabelShort), series: trendSeries, digits: 2, unit: " " });

    // مقایسه میانگین نقاط
    const barData = pts.map((p) => {
      const vals = rows.filter((r) => r.point === p && r.values[param] != null).map((r) => r.values[param]);
      return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : null;
    });
    const markPts = pts.map((p) => {
      const L = Store.limitFor(p, param);
      return L && L.max != null ? { coord: [p, L.max], value: "حد مجاز" } : null;
    }).filter(Boolean);
    const chart = Charts.barChart(document.getElementById("wCompare"), {
      keys: pts, digits: 2,
      series: [{ name: "میانگین", data: barData, color: "#3b82f6", markLine: markPts.length ? { silent: true, symbol: "none", lineStyle: { color: "#ef4444", type: "dashed" }, data: markPts, label: { color: "#ef4444", fontSize: 10, fontFamily: "'Vazirmatn'", formatter: "حد مجاز" } } : undefined }],
    });
    chart.setOption({ series: [{ label: { show: true, position: "top", fontSize: 10, color: Charts.C().text2, fontFamily: "'Vazirmatn'", formatter: (p) => p.value == null ? "" : faNum(p.value, 1) } }] });

    // نقشه حرارتی
    const heatData = [];
    const yLabels = WATER_PARAMS, xLabels = pts;
    yLabels.forEach((prm, yi) => {
      xLabels.forEach((pt, xi) => {
        let ratioSum = 0, n = 0;
        for (const r of rows) if (r.point === pt) {
          const L = Store.limitFor(pt, prm);
          if (!L) continue;
          const v = r.values[prm];
          if (v == null) continue;
          let ratio;
          if (prm === "pH") {
            if (L.max != null && v > L.max) ratio = v / L.max;
            else if (L.min != null && v < L.min) ratio = L.min / v;
            else ratio = 0.5;
          } else {
            if (L.max == null) continue;
            ratio = v / L.max;
          }
          ratioSum += ratio; n++;
        }
        if (n) heatData.push([xi, yi, Math.min(2, +(ratioSum / n).toFixed(3))]);
      });
    });
    if (heatData.length) {
      Charts.heatmapChart(document.getElementById("wHeat"), { data: heatData, xLabels, yLabels, max: 1.5, rotate: xLabels.length > 3 ? 20 : 0 });
    } else {
      document.getElementById("wHeat").innerHTML = empty("برای محاسبه حرارت، داده با حد مجاز لازم است");
    }

    // وضعیت
    Charts.donutChart(document.getElementById("wStatus"), {
      data: [
        { name: "مطابق", value: okC, color: "#10b981" },
        { name: "نزدیک حد", value: warnC, color: "#f59e0b" },
        { name: "عدم انطباق", value: alertC, color: "#ef4444" },
      ],
    });

    // جدول عدم انطباق
    const alertRows = [];
    for (const r of rows) for (const p of WATER_PARAMS) if (r.status[p] === "alert") {
      const L = Store.limitFor(r.point, p);
      alertRows.push({ d: r.parsed.label, pt: r.point, p, v: r.values[p], L });
    }
    alertRows.sort((a, b) => (a.d > b.d ? -1 : 1));
    document.getElementById("wAlertTable").innerHTML = alertRows.length
      ? `<thead><tr><th>تاریخ</th><th>نقطه</th><th>پارامتر</th><th>مقدار</th><th>حد مجاز</th></tr></thead><tbody>${
          alertRows.slice(0, 30).map((a) => `<tr><td>${a.d}</td><td>${a.pt}</td><td><b>${a.p}</b></td><td class="num" style="color:var(--red);font-weight:700">${faNum(a.v, 2)}</td><td class="num">${a.L && a.L.max != null ? "≤ " + faNum(a.L.max, 2) : (a.L && a.L.min != null ? "≥ " + faNum(a.L.min, 2) : "—")}</td></tr>`).join("")
        }</tbody>`
      : `<tr><td style="padding:20px;color:var(--text-3)">در این بازه عدم انطباقی ثبت نشده است ✅</td></tr>`;

    // جدول آخرین نمونه‌ها
    const lastRows = rows.slice(-25).reverse();
    document.getElementById("wLastTable").innerHTML = `<thead><tr><th>تاریخ</th><th>نقطه</th><th>مقدار</th><th>حد مجاز</th><th>وضعیت</th></tr></thead><tbody>${
      lastRows.map((r) => {
        const L = Store.limitFor(r.point, param);
        const st = r.status[param];
        const b = Store.waterStatusBadge(st);
        return `<tr><td>${r.parsed.label}</td><td>${r.point}</td><td class="num">${r.values[param] == null ? "—" : faNum(r.values[param], 2)}</td><td class="num">${L && L.max != null ? "≤ " + faNum(L.max, 2) : "—"}</td><td>${st ? `<span class="badge ${b.cls}">${b.txt}</span>` : "—"}</td></tr>`;
      }).join("")
    }</tbody>`;
  },
};

document.addEventListener("DOMContentLoaded", () => bootPage("water", "آزمایشات آب", "پایش کیفیت آب پروسه، استخر باطله، فاضلاب و خروجی تصفیه‌خانه"));

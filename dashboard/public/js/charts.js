/* ============ ساخت نمودارهای حرفه‌ای با ECharts ============ */
"use strict";

const Charts = (() => {
  const instances = new Map();
  const PALETTE = ["#0ea5b7", "#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#14b8a6", "#f97316", "#6366f1"];

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function C() {
    return {
      accent: cssVar("--accent") || "#0ea5b7",
      green: cssVar("--green") || "#10b981",
      amber: cssVar("--amber") || "#f59e0b",
      red: cssVar("--red") || "#ef4444",
      blue: cssVar("--blue") || "#3b82f6",
      purple: cssVar("--purple") || "#8b5cf6",
      text: cssVar("--text") || "#e9f0fb",
      text2: cssVar("--text-2") || "#aab8d0",
      text3: cssVar("--text-3") || "#6f7f99",
      grid: cssVar("--chart-grid") || "rgba(148,178,220,0.12)",
      card: cssVar("--card") || "#101a30",
      border: cssVar("--border") || "rgba(148,178,220,0.13)",
    };
  }

  function init(el) {
    const chart = echarts.getInstanceByDom(el) || echarts.init(el, null, { renderer: "canvas" });
    instances.set(el, chart);
    if (el.__ro) el.__ro.disconnect();
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);
    el.__ro = ro;
    return chart;
  }
  function get(el) { return instances.get(el) || init(el); }
  function disposeAll() { for (const c of instances.values()) c.dispose(); instances.clear(); }

  const font = "'Vazirmatn','Tahoma',sans-serif";

  function tooltip(formatter) {
    const c = C();
    return {
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: 1,
      textStyle: { color: c.text, fontFamily: font, fontSize: 12 },
      formatter,
      confine: true,
    };
  }

  const axisCommon = () => {
    const c = C();
    return {
      axisLine: { lineStyle: { color: c.grid } },
      axisTick: { show: false },
      axisLabel: { color: c.text2, fontFamily: font, fontSize: 11 },
      splitLine: { lineStyle: { color: c.grid } },
    };
  };

  function legend(data) {
    const c = C();
    return { top: 0, textStyle: { color: c.text2, fontFamily: font, fontSize: 11 }, itemWidth: 14, itemHeight: 9, icon: "roundRect" };
  }

  function number(v, digits) { return faNum(v, digits); }

  /* ---------- خطی/ناحیه ---------- */
  function lineChart(el, opts) {
    const c = C();
    const chart = get(el);
    const series = opts.series.map((s, i) => ({
      name: s.name,
      type: "line",
      data: s.data,
      smooth: true,
      symbol: "circle",
      symbolSize: 5,
      lineStyle: { width: s.width || 2.2 },
      areaStyle: s.area !== false ? { opacity: 0.12 } : undefined,
      itemStyle: { color: s.color || PALETTE[i % PALETTE.length] },
      markLine: s.markLine || undefined,
      yAxisIndex: s.yAxis || 0,
    }));
    const option = {
      color: PALETTE,
      tooltip: tooltip((p) => {
        const head = `<div style="font-weight:700;margin-bottom:4px">${monthLabel(p[0].axisValue)}</div>`;
        return head + p.map((x) => `<div>${x.marker}${x.seriesName}: <b>${number(x.value, opts.digits)}</b>${opts.unit || ""}</div>`).join("");
      }),
      legend: legend(),
      grid: { left: 8, right: 16, top: 34, bottom: 8, containLabel: true },
      xAxis: { type: "category", data: opts.keys, boundaryGap: false, ...axisCommon() },
      yAxis: opts.y2 ? [
        { type: "value", ...axisCommon() },
        { type: "value", ...axisCommon(), splitLine: { show: false } },
      ] : { type: "value", ...axisCommon() },
      series,
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- ستونی ---------- */
  function barChart(el, opts) {
    const c = C();
    const chart = get(el);
    const stacked = opts.stacked;
    const series = opts.series.map((s, i) => ({
      name: s.name,
      type: "bar",
      data: s.data,
      stack: stacked ? "s" : undefined,
      barMaxWidth: 26,
      itemStyle: { color: s.color || PALETTE[i % PALETTE.length], borderRadius: stacked ? 0 : [4, 4, 0, 0] },
      emphasis: { focus: stacked ? "series" : "item" },
    }));
    const option = {
      color: PALETTE,
      tooltip: tooltip((p) => {
        const head = `<div style="font-weight:700;margin-bottom:4px">${monthLabel(p[0].axisValue)}</div>`;
        return head + p.map((x) => `<div>${x.marker}${x.seriesName}: <b>${number(x.value, opts.digits)}</b>${opts.unit || ""}</div>`).join("");
      }),
      legend: opts.series.length > 1 ? legend() : undefined,
      grid: { left: 8, right: 16, top: opts.series.length > 1 ? 34 : 18, bottom: 8, containLabel: true },
      xAxis: { type: "category", data: opts.keys, ...axisCommon() },
      yAxis: opts.y2 ? [
        { type: "value", ...axisCommon() },
        { type: "value", ...axisCommon(), splitLine: { show: false } },
      ] : { type: "value", ...axisCommon() },
      series,
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- دونات ---------- */
  function donutChart(el, opts) {
    const c = C();
    const chart = get(el);
    const total = opts.data.reduce((s, d) => s + d.value, 0);
    const option = {
      color: opts.colors || [c.accent, c.blue, c.purple, c.amber, c.green, c.red, c.text3],
      tooltip: tooltip((p) => {
        const v = p.value || 0;
        const pct = total ? Math.round((v / total) * 100) : 0;
        return `<div style="font-weight:700;margin-bottom:4px">${p.name}</div><div>${number(v, 0)} مورد (${number(pct, 0)}٪)</div>`;
      }),
      legend: { bottom: 0, type: "scroll", textStyle: { color: c.text2, fontFamily: font, fontSize: 11 }, itemWidth: 12, itemHeight: 9, icon: "circle" },
      series: [{
        type: "pie",
        radius: ["52%", "74%"],
        center: ["50%", "44%"],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: c.card, borderWidth: 2 },
        label: { show: true, position: "center", formatter: () => `{n|${number(total, 0)}}\n{t|مجموع}`, rich: { n: { fontSize: 22, fontWeight: 700, color: c.text, fontFamily: font }, t: { fontSize: 11, color: c.text3, fontFamily: font } } },
        emphasis: { label: { show: true } },
        data: opts.data.map((d) => ({ name: d.name, value: d.value, itemStyle: { color: d.color } })),
      }],
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- گیج ---------- */
  function gaugeChart(el, opts) {
    const c = C();
    const chart = get(el);
    const v = Math.max(0, Math.min(100, opts.value));
    const option = {
      series: [{
        type: "gauge",
        startAngle: 210, endAngle: -30,
        min: 0, max: 100,
        radius: "92%",
        center: ["50%", "58%"],
        progress: { show: true, width: 16, itemStyle: { color: v >= 90 ? c.red : v >= 75 ? c.amber : c.green } },
        axisLine: { lineStyle: { width: 16, color: [[1, c.grid]] } },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        anchor: { show: false },
        title: { offsetCenter: [0, "42%"], color: c.text2, fontSize: 12, fontFamily: font },
        detail: {
          valueAnimation: true, offsetCenter: [0, "10%"],
          formatter: (x) => number(x, 0) + (opts.suffix || "٪"),
          color: c.text, fontSize: 26, fontWeight: 700, fontFamily: font,
        },
        data: [{ value: v, name: opts.title || "" }],
      }],
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- نقشه حرارتی ---------- */
  function heatmapChart(el, opts) {
    const c = C();
    const chart = get(el);
    const max = opts.max || 1;
    const option = {
      tooltip: tooltip((p) => {
        const ratio = p.value[2] * 100;
        const col = ratio > 100 ? c.red : ratio > 85 ? c.amber : c.green;
        return `<div style="font-weight:700;margin-bottom:4px">${p.value[1]} — ${p.value[0]}</div><div>نسبت به حد مجاز: <b style="color:${col}">${number(ratio, 0)}٪</b></div>`;
      }),
      grid: { left: 8, right: 10, top: 10, bottom: 60, containLabel: true },
      xAxis: { type: "category", data: opts.xLabels, ...axisCommon(), splitArea: { show: true }, axisLabel: { ...axisCommon().axisLabel, rotate: opts.rotate || 0, interval: 0 } },
      yAxis: { type: "category", data: opts.yLabels, ...axisCommon(), splitArea: { show: true } },
      visualMap: {
        min: 0, max,
        calculable: true, orient: "horizontal", left: "center", bottom: 0,
        itemWidth: 12, itemHeight: 100,
        textStyle: { color: c.text2, fontFamily: font, fontSize: 10 },
        inRange: { color: ["#0e7490", "#34d399", "#fbbf24", "#f97316", "#dc2626"] },
        formatter: (v) => number(Math.round(v * 100), 0) + "٪",
      },
      series: [{
        type: "heatmap",
        data: opts.data, // [xIdx, yIdx, ratio01]
        label: { show: true, fontSize: 10, color: c.text, fontFamily: font, formatter: (p) => number(Math.round(p.value[2] * 100), 0) },
        itemStyle: { borderColor: c.card, borderWidth: 2, borderRadius: 3 },
        emphasis: { itemStyle: { shadowBlur: 8, shadowColor: "rgba(0,0,0,0.4)" } },
      }],
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- ماتریس ریسک ---------- */
  function riskMatrixChart(el, opts) {
    const c = C();
    const chart = get(el);
    const data = opts.data; // [xIdx, yIdx, riskScore(1..16), count]
    const maxScore = 16;
    const option = {
      tooltip: tooltip((p) => {
        const [x, y, score, count] = p.value;
        return `<div style="font-weight:700;margin-bottom:4px">${opts.yLabels[y]} × ${opts.xLabels[x]}</div><div>تعداد: <b>${number(count, 0)}</b> · سطح ریسک: ${["", "کم", "متوسط", "زیاد", "بسیار زیاد"][Math.max(1, Math.ceil(score / 4))]}</div>`;
      }),
      grid: { left: 8, right: 10, top: 10, bottom: 8, containLabel: true },
      xAxis: { type: "category", data: opts.xLabels, ...axisCommon() },
      yAxis: { type: "category", data: opts.yLabels, ...axisCommon() },
      visualMap: {
        show: false, min: 1, max: maxScore, seriesIndex: 0,
        inRange: { color: ["#34d399", "#fbbf24", "#f97316", "#dc2626"] },
      },
      series: [{
        type: "heatmap",
        data,
        label: { show: true, fontSize: 13, color: "#fff", fontFamily: font, fontWeight: 700, formatter: (p) => number(p.value[3], 0) },
        itemStyle: { borderColor: c.card, borderWidth: 3, borderRadius: 4 },
      }],
    };
    chart.setOption(option, true);
    return chart;
  }

  /* ---------- پارتو ---------- */
  function paretoChart(el, opts) {
    const c = C();
    const chart = get(el);
    const total = opts.data.reduce((s, d) => s + d.value, 0);
    let cum = 0;
    const cumArr = opts.data.map((d) => { cum += d.value; return total ? Math.round((cum / total) * 1000) / 10 : 0; });
    const option = {
      tooltip: tooltip((p) => {
        if (p.seriesType === "line") {
          return `<div style="font-weight:700">${p.name}</div><div>سهم تجمعی: <b>${number(p.value, 1)}٪</b></div>`;
        }
        const pct = total ? Math.round((p.value / total) * 100) : 0;
        return `<div style="font-weight:700">${p.name}</div><div>تعداد: <b>${number(p.value, 0)}</b> · سهم ${number(pct, 0)}٪</div>`;
      }),
      legend: legend(),
      grid: { left: 8, right: 44, top: 34, bottom: 8, containLabel: true },
      xAxis: { type: "category", data: opts.data.map((d) => d.name), ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, interval: 0, rotate: opts.rotate || 22 } },
      yAxis: [
        { type: "value", name: "تعداد", ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, formatter: (v) => number(v, 0) } },
        { type: "value", min: 0, max: 100, ...axisCommon(), axisLabel: { ...axisCommon().axisLabel, formatter: "{value}٪" }, splitLine: { show: false } },
      ],
      series: [
        { name: "تعداد", type: "bar", data: opts.data.map((d) => d.value), barMaxWidth: 30, itemStyle: { color: c.accent, borderRadius: [4, 4, 0, 0] } },
        { name: "سهم تجمعی", type: "line", yAxisIndex: 1, data: cumArr, smooth: true, symbol: "circle", symbolSize: 6, lineStyle: { width: 2.5, color: c.red }, itemStyle: { color: c.red } },
      ],
    };
    chart.setOption(option, true);
    return chart;
  }

  return { init, get, disposeAll, lineChart, barChart, donutChart, gaugeChart, heatmapChart, riskMatrixChart, paretoChart, C };
})();

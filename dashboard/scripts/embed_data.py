# -*- coding: utf-8 -*-
"""جاسازی داده نمونه + قالب‌ها داخل فایل جاوااسکریپت (برای کار بدون سرور/آفلاین)
   خروجی: public/js/data_embedded.js
   این فایل هنگام اجرای برنامه بدون دسترسی به سرور، به‌عنوان منبع داده استفاده می‌شود."""
import csv, os, base64, json, datetime

ROOT = os.path.join(os.path.dirname(__file__), "..")
SAMPLE = os.path.join(ROOT, "data", "sample")
TEMPLATES = os.path.join(ROOT, "data", "templates")
OUT = os.path.join(ROOT, "public", "js", "data_embedded.js")

def parse_csv(path):
    with open(path, encoding="utf-8-sig") as f:
        rows = list(csv.reader(f))
    if not rows: return []
    headers = [h.strip() for h in rows[0]]
    out = []
    for r in rows[1:]:
        if not any(c.strip() for c in r): continue
        o = {}
        for i, h in enumerate(headers):
            o[h] = r[i].strip() if i < len(r) else ""
        out.append(o)
    return out

def main():
    datasets = {}
    for ds in ["water", "occmed", "incidents", "standards", "settings"]:
        p = os.path.join(SAMPLE, ds + ".csv")
        datasets[ds] = parse_csv(p) if os.path.exists(p) else []

    templates = {}
    for f in os.listdir(TEMPLATES):
        p = os.path.join(TEMPLATES, f)
        if f.endswith(".xlsx"):
            with open(p, "rb") as fh:
                templates[f] = {"type": "base64", "data": base64.b64encode(fh.read()).decode()}
        elif f.endswith(".csv"):
            with open(p, encoding="utf-8-sig") as fh:
                templates[f] = {"type": "text", "data": fh.read()}

    payload = {
        "datasets": datasets,
        "templates": templates,
        "updated": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "note": "داده نمونه داخلی — برای نمایش بدون نیاز به سرور",
    }

    js = "/* داده نمونه داخلی (تولید خودکار — برای حالت بدون سرور) */\n"
    js += "window.__EMBEDDED_DATA__ = " + json.dumps(payload, ensure_ascii=False) + ";\n"
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(js)

    print("embedded datasets:", {k: len(v) for k, v in datasets.items()})
    print("embedded templates:", list(templates.keys()))
    print("written:", OUT, f"({os.path.getsize(OUT)//1024} KB)")

if __name__ == "__main__":
    main()

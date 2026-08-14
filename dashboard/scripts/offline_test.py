"""تست حالت بدون سرور: باز کردن مستقیم فایل‌های HTML (file://) — باید داده داخلی لود شود"""
import time
from playwright.sync_api import sync_playwright

FILES = ["index.html", "water.html", "occmed.html", "incidents.html", "reports.html", "settings.html"]
fails = []
def check(cond, msg):
    print(("✅" if cond else "❌"), msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1500, "height": 950})
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))

    for f in FILES:
        page.goto(f"file:///home/user/dashboard/public/{f}", wait_until="load")
        time.sleep(2.5)
        n = page.locator("canvas").count()
        body = page.locator("body").inner_text()
        embedded = "داده داخلی" in body or "embedded" in body
        # KPI یا محتوای صفحه
        has_content = len(page.locator(".kpi").all()) > 0 or "گزارش" in body or "اتصال" in body or "نمای کلی" in body
        print(f"{f:16s} | canvas: {n:2d} | محتوا: {has_content}")
        check(has_content, f"{f}: محتوا رندر شد (بدون سرور)")
        if f == "index.html":
            check(n >= 6, "index: نمودارها >= 6 (داده داخلی)")
        if f == "water.html":
            check(n >= 4, "water: نمودارها >= 4 (داده داخلی)")

    print("\n=== PAGE ERRORS ===")
    for e in errs[:20]: print(" -", e)
    if not errs: print("بدون خطای جاوااسکریپت ✅")
    browser.close()

print("\n" + ("حالت بدون سرور کاملاً کار می‌کند ✅" if not fails and not errs else f"{len(fails)} تست ناموفق / {len(errs)} خطا ❌"))

"""تست مرورگر چندصفحه‌ای: ناوبری + رندر هر صفحه + خطاهای JS + اسکرین‌شات"""
import time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8080"

PAGES = {
    "index": ("index.html", 6),      # نام فایل، حداقل تعداد نمودار (canvas)
    "water": ("water.html", 4),
    "occmed": ("occmed.html", 4),
    "incidents": ("incidents.html", 5),
    "reports": ("reports.html", 0),
    "settings": ("settings.html", 0),
}

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1500, "height": 950})
    errors = []
    page.on("console", lambda m: errors.append(f"CONSOLE[{m.type}]: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

    for i, (name, (file, min_canvas)) in enumerate(PAGES.items()):
        page.goto(f"{BASE}/{file}", wait_until="networkidle")
        time.sleep(1.6)
        page.screenshot(path=f"/home/user/dashboard/scripts/shots/mp_{i:02d}_{name}.png")
        n = page.locator("canvas").count()
        nav_active = page.locator(".nav-item.active").count()
        print(f"{name:10s} | canvas: {n:2d} | منوی فعال: {nav_active} | عنوان: {page.title()[:40]}")

    # کلیک روی منو برای ناوبری (حالا لینک واقعی href)
    page.goto(f"{BASE}/index.html", wait_until="networkidle"); time.sleep(1)
    page.click('.nav-item >> text=آزمایشات آب')
    page.wait_for_load_state("networkidle"); time.sleep(1.5)
    print("بعد از کلیک روی منو → URL:", page.url.split("/")[-1])

    # گزارش: باز کردن مودال
    page.goto(f"{BASE}/reports.html", wait_until="networkidle"); time.sleep(1.5)
    page.click("#rBuild"); time.sleep(1)
    print("مودال گزارش باز شد:", page.locator("#reportModal.open").count() == 1)
    page.screenshot(path="/home/user/dashboard/scripts/shots/mp_06_report_modal.png")
    page.click('[data-close="reportModal"]')

    # تم روشن/تیره
    page.goto(f"{BASE}/water.html", wait_until="networkidle"); time.sleep(1)
    page.click("#themeToggle"); time.sleep(1)
    print("تم:", page.evaluate("document.documentElement.getAttribute('data-theme')"))

    browser.close()

print("\n=== ERRORS ===")
if errors:
    for e in errors[:40]: print(" -", e)
else:
    print("هیچ خطای جاوااسکریپتی پیدا نشد ✅")

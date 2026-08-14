"""تست ساختاری چندصفحه‌ای: نمودارها، KPI، جداول، فیلترها در هر صفحه"""
import time
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8080"
fails = []
def check(cond, msg):
    print(("✅" if cond else "❌"), msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1500, "height": 950})
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))

    # index
    page.goto(BASE + "/index.html", wait_until="networkidle"); time.sleep(2)
    check(page.locator("canvas").count() >= 6, "index: نمودارها >= 6")
    check(page.locator(".hub-card").count() == 5, "index: 5 کارت دسترسی سریع")
    check(page.locator(".kpi").count() >= 6, "index: کارت‌های KPI >= 6")
    check("LTIFR" in page.locator("body").inner_text(), "index: LTIFR")
    check(page.locator("#hubInc tbody tr").count() >= 3, "index: جدول آخرین حوادث")

    # water
    page.goto(BASE + "/water.html", wait_until="networkidle"); time.sleep(1.8)
    check(page.locator("canvas").count() >= 4, "water: نمودارها >= 4")
    check(page.locator("#wAlertTable tbody tr").count() >= 1, "water: جدول عدم انطباق")
    check(page.locator("#wLastTable tbody tr").count() >= 5, "water: جدول آخرین نمونه‌ها")
    page.select_option("#wParam", "pH"); time.sleep(1.2)
    check(page.locator("canvas").count() >= 4, "water: بعد از فیلتر پارامتر")
    page.select_option("#wParam", "Pb")

    # occmed
    page.goto(BASE + "/occmed.html", wait_until="networkidle"); time.sleep(1.8)
    check(page.locator("#occTable tbody tr").count() >= 5, "occmed: جدول معاینات")
    check("سرب" in page.locator("body").inner_text(), "occmed: محتوای سرب")
    check(page.locator("canvas").count() >= 4, "occmed: نمودارها >= 4")

    # incidents
    page.goto(BASE + "/incidents.html", wait_until="networkidle"); time.sleep(1.8)
    check(page.locator("#incTable tbody tr").count() >= 5, "incidents: جدول حوادث")
    txt = page.locator("body").inner_text()
    check("ماتریس ریسک" in txt, "incidents: ماتریس ریسک")
    check("پارتو" in txt, "incidents: تحلیل پارتو")
    check(page.locator("canvas").count() >= 5, "incidents: نمودارها >= 5")

    # reports
    page.goto(BASE + "/reports.html", wait_until="networkidle"); time.sleep(1.5)
    page.click("#rBuild"); time.sleep(1)
    check(page.locator("#reportModalBody .report-sheet").count() == 1, "reports: گزارش تولید شد")
    check("گزارش ماهانه" in page.locator("#reportModalBody").inner_text(), "reports: عنوان گزارش")
    page.click('[data-close="reportModal"]')
    check(page.locator('button[onclick*="downloadXlsx"]').count() == 3, "reports: دکمه‌های اکسل")

    # settings
    page.goto(BASE + "/settings.html", wait_until="networkidle"); time.sleep(1.5)
    check(page.locator("#saveUrls").count() == 1, "settings: فرم لینک‌ها")
    check(page.locator("#useSample").count() == 1, "settings: دکمه داده نمونه")
    check(page.locator(".tab").count() == 3, "settings: ۳ تب")

    # تم
    page.goto(BASE + "/water.html", wait_until="networkidle"); time.sleep(1)
    page.click("#themeToggle"); time.sleep(1)
    check(page.evaluate("document.documentElement.getAttribute('data-theme')") == "light", "تم روشن")
    page.click("#themeToggle"); time.sleep(1)
    check(page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark", "بازگشت به تیره")

    print("\n=== CONSOLE ERRORS ===")
    for e in errs[:30]: print(" -", e)
    if not errs: print("بدون خطا ✅")
    browser.close()

print("\n" + ("همه تست‌ها پاس شدند ✅" if not fails else f"{len(fails)} تست ناموفق ❌"))

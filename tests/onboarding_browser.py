"""Run the thirteen onboarding scenarios in Chromium against the local application."""

import argparse
import json
import traceback
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from onboarding_support import (
    DESKTOP, DIALOG, MOBILE, ORIGIN, STORAGE_KEY, TABLET, UID, USER,
    check_layout, isolated_context, next_step, show_step, start,
)


def first_visit(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        dialog = show_step(page, 1)
        expect(dialog.get_by_role("button", name="Kembali")).to_be_disabled()
        expect(dialog.get_by_role("heading")).to_be_focused()


def next_navigation(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        next_step(show_step(page, 1))
        dialog = show_step(page, 2)
        expect(dialog.locator(".onboarding-note")).to_contain_text("simulasi tanpa perpindahan uang")
        next_step(dialog)
        expect(show_step(page, 3).get_by_role("button", name="Mulai")).to_be_visible()


def back_navigation(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        for step in (1, 2):
            next_step(show_step(page, step))
        for step in (3, 2):
            show_step(page, step).get_by_role("button", name="Kembali").click()
        show_step(page, 1)


def skip(page):
    page.get_by_role("button", name="Lewati onboarding").click()


def complete(page):
    for step in (1, 2):
        next_step(show_step(page, step))
    show_step(page, 3).get_by_role("button", name="Mulai").click()


def skip_onboarding(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        skip(page)
        expect(page.locator(DIALOG)).to_be_hidden()
        expect(page.locator("#main")).to_be_focused()
        assert page.evaluate("(key) => localStorage.getItem(key)", STORAGE_KEY) == "skipped"
        page.get_by_role("navigation", name="Navigasi utama").get_by_text("Cari Kos").click()
        expect(page).to_have_url(ORIGIN + "/#/marketplace")
        page.goto(ORIGIN + "/")
        expect(page.locator(".hero")).to_be_visible()
        expect(page.locator(DIALOG)).to_be_hidden()


def complete_onboarding(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        complete(page)
        expect(page.locator(DIALOG)).to_be_hidden()
        expect(page.locator(".hero")).to_be_visible()
        expect(page).to_have_url(ORIGIN + "/")
        assert page.evaluate("(key) => localStorage.getItem(key)", STORAGE_KEY) == "completed"


def persistence(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        complete(page)
        page.reload()
        expect(page.locator(".hero")).to_be_visible()
        expect(page.locator(DIALOG)).to_be_hidden()
        page.close()
        reopened = start(context)
        expect(reopened.locator(".hero")).to_be_visible()
        expect(reopened.locator(DIALOG)).to_be_hidden()


def reopen_onboarding(browser):
    with isolated_context(browser) as (context, _):
        page = start(context)
        complete(page)
        page.goto(ORIGIN + "/#/help")
        trigger = page.get_by_role("button", name="Kenali NgekosAja")
        trigger.click()
        show_step(page, 1)
        skip(page)
        expect(page.locator(DIALOG)).to_be_hidden()
        expect(trigger).to_be_focused()
        expect(page).to_have_url(ORIGIN + "/#/help")


def responsive(browser, viewport):
    with isolated_context(browser, viewport) as (context, _):
        page = start(context)
        for step in (1, 2, 3):
            dialog = show_step(page, step)
            assert check_layout(page), f"Clipped content, overflow, or unloaded assets on screen {step}"
            if step != 3:
                next_step(dialog)
        dialog.get_by_role("button", name="Mulai").click()
        expect(page.locator(DIALOG)).to_be_hidden()


def auth_regression(browser):
    with isolated_context(browser) as (context, _):
        for route, form in (("login", "login"), ("register", "register"), ("owner", "login")):
            page = context.new_page()
            page.goto(ORIGIN + "/#/" + route)
            expect(page.locator(f"#auth-{form}-form")).to_be_visible()
            expect(page.locator(DIALOG)).to_be_hidden()
            assert page.evaluate("(key) => localStorage.getItem(key)", STORAGE_KEY) is None
            page.close()
        page = context.new_page()
        page.goto(ORIGIN + "/index.html?error=access_denied&error_description=Expired")
        expect(page.locator("#main")).to_contain_text("masuk kembali")
        expect(page.locator(DIALOG)).to_be_hidden()
        assert "error_description" not in page.url


def storage_snapshot(page):
    return page.evaluate("""key => {
      const entries = storage => Object.entries(storage).filter(([name]) => name !== key).sort();
      return [entries(localStorage), entries(sessionStorage)];
    }""", STORAGE_KEY)


def modes_regression(browser):
    with isolated_context(browser, demo=True) as (context, calls):
        page = start(context)
        show_step(page, 1)
        skip(page)
        page.goto(ORIGIN + "/#/help")
        expect(page.locator("body")).to_have_attribute("data-mode", "demo")
        before = storage_snapshot(page)
        page.get_by_role("button", name="Kenali NgekosAja").click()
        complete(page)
        assert storage_snapshot(page) == before
        assert page.evaluate("NK.actorId()") == "guest"
        assert not calls

    with isolated_context(browser) as (context, calls):
        page = context.new_page()
        page.goto(ORIGIN + "/#/login")
        page.locator("[name=email]").fill(USER["email"])
        page.locator("[name=password]").fill("ChromiumFixture123!")
        page.locator("#auth-login-form [type=submit]").click()
        expect(page).to_have_url(ORIGIN + "/#/")
        page.wait_for_function("NA.user && NA.profile && !NA.loadingListings")
        page.reload()
        expect(page.locator(".connected-account-link")).to_be_visible()
        expect(page.locator(DIALOG)).to_be_hidden()
        page.goto(ORIGIN + "/#/help")
        before = storage_snapshot(page)
        requests_before = list(calls)
        page.get_by_role("button", name="Kenali NgekosAja").click()
        complete(page)
        assert storage_snapshot(page) == before
        assert calls == requests_before
        assert page.evaluate("NA.user.id") == UID
        page.goto(ORIGIN + "/#/owner")
        expect(page.locator("#main")).to_contain_text("Akunmu tidak mempunyai hak")


def browser_quality(browser):
    with isolated_context(browser, reduced_motion="reduce") as (context, _):
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("requestfailed", lambda request: errors.append(request.url))
        page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
        page.goto(ORIGIN + "/")
        dialog = show_step(page, 1)
        assert check_layout(page)
        assert dialog.locator(".onboarding-slide").evaluate("el => getComputedStyle(el).animationName") == "none"
        page.keyboard.press("Tab")
        expect(dialog.get_by_role("button", name="Lewati onboarding")).to_be_focused()
        page.keyboard.press("Shift+Tab")
        expect(dialog.get_by_role("button", name="Selanjutnya")).to_be_focused()
        page.keyboard.press("Enter")
        expect(show_step(page, 2).get_by_role("heading")).to_be_focused()
        assert check_layout(page)
        page.keyboard.press("ArrowRight")
        show_step(page, 3)
        assert check_layout(page)
        page.keyboard.press("ArrowLeft")
        show_step(page, 2)
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        expect(page.locator("#main")).to_be_focused()
        page.get_by_role("button", name="Kenali NgekosAja").click()
        show_step(page, 1)
        page.evaluate("NK.navigate('register')")
        expect(page.locator("#auth-register-form")).to_be_visible()
        expect(dialog).to_be_hidden()
        assert not errors, errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results", type=Path, help="Optional JSON report path")
    args = parser.parse_args()
    cases = [
        ("First Visit", first_visit), ("Next Navigation", next_navigation),
        ("Back Navigation", back_navigation), ("Skip Onboarding", skip_onboarding),
        ("Complete Onboarding", complete_onboarding), ("Persistence", persistence),
        ("Reopen Onboarding", reopen_onboarding),
        ("Desktop Responsiveness", lambda browser: responsive(browser, DESKTOP)),
        ("Mobile Responsiveness", lambda browser: responsive(browser, MOBILE)),
        ("Tablet Responsiveness", lambda browser: responsive(browser, TABLET)),
        ("Authentication Regression", auth_regression), ("Demo and Connected Mode Regression", modes_regression),
        ("Browser Quality", browser_quality),
    ]
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for number, (name, check) in enumerate(cases, 1):
            case = {"id": f"ONB-{number:02}", "name": name, "status": "PASS"}
            try:
                check(browser)
            except Exception:
                case.update(status="FAIL", error=traceback.format_exc())
            results.append(case)
            print(f"{case['id']} {case['status']} {name}", flush=True)
            if "error" in case:
                print(case["error"], flush=True)
        browser.close()
    if args.results:
        args.results.parent.mkdir(parents=True, exist_ok=True)
        args.results.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return int(any(case["status"] == "FAIL" for case in results))


if __name__ == "__main__":
    raise SystemExit(main())

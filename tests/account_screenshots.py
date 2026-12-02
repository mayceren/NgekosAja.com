"""Capture current account flows in anonymous, Demo, and mocked Connected contexts."""

from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from account_support import (
    DEMO_PHONE, connected_login, fill, fill_feedback, open_delete, open_feedback,
    open_profile, register_demo, submit, visit,
)
from onboarding_support import DESKTOP, MOBILE, isolated_context

OUTPUT = Path(__file__).resolve().parents[1] / "screenshots" / "account"


def capture(page, directory, name, *, modal=False):
    page.mouse.move(0, 0)
    page.evaluate("""async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter(img => img.loading !== 'lazy').map(img => img.decode()));
    }""")
    if modal:
        assert page.get_by_role("dialog").evaluate("el => el.scrollHeight <= el.clientHeight + 1")
    else:
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    path = directory / (name + ".png")
    page.screenshot(path=path, full_page=not modal, animations="disabled", scale="css")
    print(path)


def collect(browser, directory, viewport, demo):
    mode = "demo" if demo else "connected"
    with isolated_context(browser, viewport, demo=demo, reduced_motion="reduce") as (context, _):
        page = context.new_page()
        for screen, route in (("sign-in", "login"), ("register", "register")):
            visit(page, route)
            expect(page.locator(f"#{'' if demo else 'auth-'}{route}-form")).to_be_visible()
            capture(page, directory, screen + "-" + mode)

        if demo:
            register_demo(page)
            expect(page.locator("#toast-root .toast")).to_have_count(0, timeout=6500)
        else:
            connected_login(page)
        form = open_profile(page, demo)
        capture(page, directory, "profile-demo" if demo else "profile")
        fill(form, {"name": "Ruang Uji Diperbarui", "phone": DEMO_PHONE})
        if not demo:
            capture(page, directory, "edit-profile")
        submit(form)
        if not demo:
            expect(page.locator("#main [role=status]").first).to_contain_text("Profil berhasil disimpan")
            capture(page, directory, "profile-update-success")
            return
        expect(page.locator("#toast-root")).to_contain_text("Profil dan preferensi akun diperbarui")
        capture(page, directory, "profile-demo-update-success")
        expect(page.locator("#toast-root .toast")).to_have_count(0, timeout=6500)

        dialog = open_feedback(page)
        feedback = page.locator("#demo-feedback-form")
        capture(page, directory, "feedback-form", modal=True)
        fill_feedback(feedback)
        capture(page, directory, "feedback-filled", modal=True)
        submit(feedback)
        expect(dialog.get_by_role("status")).to_contain_text("Feedback demo tersimpan")
        capture(page, directory, "feedback-success", modal=True)
        dialog.get_by_role("button", name="Tutup", exact=True).click()

        dialog = open_delete(page)
        capture(page, directory, "delete-account", modal=True)
        dialog.get_by_role("button", name="Lanjutkan").click()
        dialog.get_by_role("textbox", name="Ketik HAPUS").fill("HAPUS")
        capture(page, directory, "delete-account-confirmation", modal=True)
        submit(page.locator("#demo-delete-form"))
        expect(page.locator("#login-form")).to_be_visible()
        expect(page.get_by_role("status")).to_contain_text("Akun demo berhasil dihapus")
        capture(page, directory, "delete-account-success")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for device, viewport in (("desktop", DESKTOP), ("mobile", MOBILE)):
            directory = OUTPUT / device
            directory.mkdir(parents=True, exist_ok=True)
            for demo in (False, True):
                collect(browser, directory, viewport, demo)
        browser.close()


if __name__ == "__main__":
    main()

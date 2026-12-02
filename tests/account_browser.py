"""Playwright account coverage (Demo and mocked Connected). No Cloud writes."""

import argparse
import json
import traceback
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from account_support import (
    DEMO_EMAIL, DEMO_NAME, DEMO_PHONE, PASSWORD, connected_login, fill, fill_feedback,
    open_delete, open_feedback, open_profile, register_demo, submit, visit,
)
from onboarding_support import DESKTOP, MOBILE, TABLET, USER, isolated_context


def authentication(browser, passed):
    with isolated_context(browser, demo=True) as (demo, demo_calls), isolated_context(browser) as (cloud, cloud_calls):
        pages = [(demo.new_page(), ""), (cloud.new_page(), "auth-")]
        for page, prefix in pages:
            visit(page, "login")
            expect(page.locator(f"#{prefix}login-form")).to_be_visible()
        passed.add("AUTH-01")
        for page, prefix in pages:
            page.get_by_role("link", name="Daftar sekarang").click()
            expect(page.locator(f"#{prefix}register-form")).to_be_visible()
        passed.add("AUTH-02")
        demo_page, connected = pages[0][0], pages[1][0]
        form = demo_page.locator("#register-form")
        submit(form)
        assert not form.evaluate("el => el.checkValidity()")
        assert form.locator("[name=role] option[value=admin]").count() == 0
        form = connected.locator("#auth-register-form")
        fill(form, {"name": "Profil QA", "email": USER["email"], "password": "short", "confirmation": "short"})
        form.locator("[name=consent]").check()
        submit(form)
        expect(form.locator("[role=alert]")).to_contain_text("min 12")
        assert form.locator("[name=intent] option[value=admin], [name=intent] option[value=owner]").count() == 0
        passed.add("AUTH-03")
        for page, prefix in pages:
            page.locator(".auth-switch").get_by_role("link", name="Masuk").click()
            expect(page.locator(f"#{prefix}login-form")).to_be_visible()
        passed.add("AUTH-04")
        demo_id = register_demo(demo_page)
        open_profile(demo_page, True)
        demo_page.get_by_role("button", name="Keluar dari akun").click()
        demo_page.wait_for_function("NK.actorId() === 'guest'")
        visit(demo_page, "login")
        login = demo_page.locator("#login-form")
        login.locator("[name=account]").select_option(demo_id)
        submit(login)
        demo_page.wait_for_function("(id) => NK.actorId() === id", arg=demo_id)
        assert not demo_calls
        passed.add("AUTH-05")
        connected_login(connected)
        assert ("POST", "/auth/v1/token") in cloud_calls
        assert connected.evaluate("NA.effectiveRoles.join(',')") == "prospect"
        open_profile(connected, False)
        connected.get_by_role("button", name="Keluar dari Akun").click()
        connected.get_by_role("button", name="Ya, keluar").click()
        connected.wait_for_function("!NA.user")
        visit(connected, "register")
        form = connected.locator("#auth-register-form")
        fill(form, {"name": "Profil QA", "email": USER["email"], "password": PASSWORD, "confirmation": PASSWORD})
        form.locator("[name=consent]").check()
        form.locator("[name=intent]").select_option("owner-request")
        submit(form)
        expect(connected.locator(".connected-account-link")).to_be_visible()
        assert ("POST", "/auth/v1/signup") in cloud_calls
        assert connected.evaluate("NA.effectiveRoles.join(',')") == "prospect"
        visit(connected, "owner")
        expect(connected.locator("#main")).to_contain_text("Akunmu tidak mempunyai hak")
        passed.add("AUTH-06")


def profile(browser, passed):
    with isolated_context(browser, demo=True) as (demo, _), isolated_context(browser) as (cloud, _):
        demo_page, connected = demo.new_page(), cloud.new_page()
        register_demo(demo_page)
        connected_login(connected)
        forms = [open_profile(demo_page, True), open_profile(connected, False)]
        passed.add("PROF-01")
        expect(demo_page.locator(".settings-profile .avatar")).to_be_visible()
        expect(demo_page.locator(".settings-profile")).to_contain_text("Calon Penghuni")
        expect(forms[0].locator("[name=email]")).to_have_value(DEMO_EMAIL)
        expect(connected.locator(".connected-account-link .avatar")).to_be_visible()
        expect(forms[1].locator("[name=phone]")).to_have_value("0800 0000 0000")
        connected.get_by_role("link", name="Alamat Email").click()
        expect(connected.locator("#main")).to_contain_text(USER["email"])
        connected.get_by_role("link", name="Hak Akses").click()
        expect(connected.locator(".connected-access-list")).to_contain_text("Calon penghuni")
        connected.get_by_role("link", name="Informasi Pribadi").click()
        passed.add("PROF-02")
        for form in forms:
            fill(form, {"name": "Ruang Uji Diperbarui", "phone": DEMO_PHONE})
            expect(form.locator("[name=phone]")).to_have_value(DEMO_PHONE)
        passed.add("PROF-03")
        for form in forms:
            submit(form)
        expect(demo_page.locator("#toast-root")).to_contain_text("Profil dan preferensi akun diperbarui")
        expect(connected.locator("#main [role=status]").first).to_contain_text("Profil berhasil disimpan")
        passed.add("PROF-04")
        for page, form in zip((demo_page, connected), forms):
            page.reload()
            expect(form.locator("[name=name]")).to_have_value("Ruang Uji Diperbarui")
            expect(form.locator("[name=phone]")).to_have_value(DEMO_PHONE)
        passed.add("PROF-05")
        edits = []
        connected.on("request", lambda request: edits.append(request.post_data_json)
                     if request.method == "PATCH" and "/rest/v1/profiles" in request.url else None)
        for form in forms:
            form.evaluate("""el => {
              el.querySelector('[name=email]')?.removeAttribute('readonly');
              if (el.elements.email) el.elements.email.value = 'other@example.invalid';
              el.insertAdjacentHTML('beforeend','<input name="role" value="admin"><input name="id" value="other">');
            }""")
            submit(form)
        expect(connected.locator("#main [role=status]").first).to_contain_text("Profil berhasil disimpan")
        assert edits == [{"display_name": "Ruang Uji Diperbarui", "phone": DEMO_PHONE}]
        assert connected.evaluate("NA.effectiveRoles.join(',')") == "prospect"
        assert demo_page.evaluate("NK.actor().role") == "guest"
        assert demo_page.evaluate("NK.actor().email") == DEMO_EMAIL
        passed.add("PROF-06")


def deletion(browser, passed):
    with isolated_context(browser, demo=True) as (context, calls):
        page = context.new_page()
        account = register_demo(page)
        open_profile(page, True)
        dialog = open_delete(page)
        expect(dialog).to_contain_text("Sesi demo akan berakhir")
        passed.add("DEL-01")
        dialog.get_by_role("button", name="Lanjutkan").click()
        confirmation = dialog.get_by_role("textbox", name="Ketik HAPUS")
        expect(confirmation).to_be_focused()
        passed.add("DEL-02")
        dialog.get_by_role("button", name="Batal").click()
        expect(dialog).to_be_hidden()
        expect(page.get_by_role("button", name="Hapus akun saya")).to_be_focused()
        assert page.evaluate("NK.actorId()") == account
        passed.add("DEL-03")
        dialog = open_delete(page)
        dialog.get_by_role("button", name="Lanjutkan").click()
        confirmation.fill("LANJUT")
        form = dialog.locator("form")
        submit(form)
        expect(dialog.get_by_role("alert")).to_contain_text("Ketik HAPUS")
        confirmation.fill("HAPUS")
        form.evaluate("el => el.dataset.actor = 'o1'")
        submit(form)
        expect(dialog.get_by_role("alert")).to_contain_text("Konfirmasi kedaluwarsa")
        assert page.evaluate("NK.actorId()") == account
        form.evaluate("(el, id) => el.dataset.actor = id", account)
        passed.add("DEL-04")
        snapshot = """id => {
          const state = NK.state();
          return ['users','owners','tenants','properties','agreements','invoices','transactions',
            'complaints','conversations','campaigns','recurring','activities'].map(key =>
              state[key].filter(row => row.id !== id));
        }"""
        original = page.evaluate(snapshot, account)
        submit(form)
        expect(page.locator("#login-form")).to_be_visible()
        expect(page.get_by_role("status")).to_contain_text("Akun demo berhasil dihapus")
        assert not page.evaluate("(id) => NK.state().users.some(user => user.id === id)", account)
        passed.add("DEL-05")
        assert page.evaluate("NK.actorId()") == "guest"
        page.reload()
        expect(page.locator("#login-account")).to_be_visible()
        assert page.locator(f"#login-account option[value='{account}']").count() == 0
        passed.add("DEL-06")
        assert page.evaluate(snapshot, account) == original
        page.locator("#login-account").select_option("o1")
        submit(page.locator("#login-form"))
        open_profile(page, True)
        expect(open_delete(page)).to_contain_text("Akun contoh")
        page.keyboard.press("Escape")
        linked = register_demo(page, "Profil dengan riwayat", "linked@example.invalid")
        page.evaluate("NK.contact('p1')")
        assert page.evaluate("NK.actorId()") == linked
        open_profile(page, True)
        expect(open_delete(page)).to_contain_text("riwayat aktivitas")
        passed.add("DEL-07")
        assert not calls
        passed.add("DEL-08")


def feedback(browser, passed):
    with isolated_context(browser, demo=True) as (context, calls):
        page = context.new_page()
        register_demo(page)
        open_profile(page, True)
        dialog = open_feedback(page)
        form = dialog.locator("#demo-feedback-form")
        expect(form).to_be_visible()
        passed.add("FB-01")
        submit(form)
        assert not form.evaluate("el => el.checkValidity()")
        assert page.evaluate("(NK.state().feedback || []).length") == 0
        passed.add("FB-02")
        form.locator("[name=category]").select_option("Saran fitur")
        expect(form.locator("[name=category]")).to_have_value("Saran fitur")
        passed.add("FB-03")
        form.locator("[name=rating]").select_option("4")
        expect(form.locator("[name=rating]")).to_have_value("4")
        passed.add("FB-04")
        fill_feedback(form)
        submit(form)
        assert page.evaluate("NK.state().feedback[0].rating") == 4
        passed.add("FB-05")
        expect(dialog.get_by_role("status")).to_have_text("Feedback demo tersimpan di browser ini.")
        expect(dialog.get_by_role("status")).to_be_focused()
        dialog.get_by_role("button", name="Tutup", exact=True).click()
        expect(page.get_by_role("button", name="Feedback aplikasi")).to_be_focused()
        passed.add("FB-06")
        page.reload()
        expect(page.locator("#settings-form")).to_be_visible()
        assert page.evaluate("NK.state().feedback[0].actorId === NK.actorId()")
        assert page.evaluate("NK.state().feedback[0].title") == "Filter kos yang lebih ringkas"
        assert not calls
        passed.add("FB-07")
        dialog = open_feedback(page)
        fill_feedback(dialog.locator("form"))
        page.evaluate("""() => {
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function(key,value) {
            if (key === NK.STORAGE_KEY) throw new DOMException('QA quota', 'QuotaExceededError');
            return set.call(this,key,value);
          };
        }""")
        submit(dialog.locator("form"))
        expect(dialog.get_by_role("alert")).to_contain_text("Penyimpanan penuh atau tidak tersedia")
        expect(dialog.get_by_role("alert")).to_be_focused()
        expect(dialog.get_by_role("status")).to_be_hidden()
        assert page.evaluate("NK.state().feedback.length") == 1
        passed.add("FB-08")


def connected_availability(browser, passed):
    with isolated_context(browser) as (context, calls):
        page = context.new_page()
        connected_login(page)
        open_profile(page, False)
        before = list(calls)
        expect(open_delete(page)).to_contain_text("Penghapusan mandiri belum tersedia")
        expect(page.locator("#demo-delete-form")).to_have_count(0)
        page.keyboard.press("Escape")
        expect(open_feedback(page)).to_contain_text("belum tersedia pada akun terhubung")
        expect(page.locator("#demo-feedback-form")).to_have_count(0)
        assert calls == before
        assert page.evaluate("!!NA.user")
        passed.add("CON-01")


def quality(browser, passed):
    for name, viewport in (("desktop", DESKTOP), ("tablet", TABLET), ("mobile", MOBILE)):
        for demo in (False, True):
            with isolated_context(browser, viewport, demo=demo, reduced_motion="reduce") as (context, _):
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda log: errors.append(log.text) if log.type == "error" else None)
                page.on("requestfailed", lambda request: errors.append(request.url))
                page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
                for path in ("login", "register"):
                    visit(page, path)
                    check_layout(page)
                if demo:
                    register_demo(page)
                else:
                    connected_login(page)
                open_profile(page, demo)
                check_layout(page)
                for dialog in (open_feedback, open_delete):
                    modal = dialog(page)
                    expect(modal.get_by_role("button", name="Tutup dialog")).to_be_focused()
                    page.keyboard.press("Shift+Tab")
                    expect(modal.get_by_role("button").last).to_be_focused()
                    page.keyboard.press("Tab")
                    expect(modal.get_by_role("button", name="Tutup dialog")).to_be_focused()
                    if dialog is open_delete and demo:
                        modal.get_by_role("button", name="Lanjutkan").click()
                    check_layout(page, modal)
                    page.keyboard.press("Escape")
                    expect(modal).to_be_hidden()
                assert not errors, errors
        passed.add("QA-" + name.upper())


def check_layout(page, modal=None):
    assert page.evaluate("""async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter(img => img.loading !== 'lazy').map(img => img.decode()));
      return document.documentElement.scrollWidth <= innerWidth + 1
        && [...document.fonts].filter(font => font.family === 'Jakarta').every(font => font.status === 'loaded');
    }""")
    if modal:
        assert modal.evaluate("""el => {
          const bounds = el.getBoundingClientRect();
          return el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1
            && bounds.top >= 0 && bounds.left >= 0 && bounds.right <= innerWidth + 1
            && bounds.bottom <= innerHeight + 1;
        }""")


def ids(prefix, count):
    return [f"{prefix}-{n:02}" for n in range(1, count + 1)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--results", type=Path)
    args = parser.parse_args()
    groups = [
        (authentication, ids("AUTH", 6)), (profile, ids("PROF", 6)),
        (deletion, ids("DEL", 8)), (feedback, ids("FB", 8)),
        (connected_availability, ["CON-01"]),
        (quality, ["QA-DESKTOP", "QA-TABLET", "QA-MOBILE"]),
    ]
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for group, cases in groups:
            passed, failure = set(), None
            try:
                group(browser, passed)
            except Exception:
                failure = traceback.format_exc()
            for case in cases:
                status = "PASS" if case in passed else "BLOCKED"
                row = {"id": case, "status": status}
                if status == "BLOCKED" and failure:
                    row.update(status="FAIL", error=failure)
                    print(failure, flush=True)
                    failure = None
                results.append(row)
                print(f"{case} {row['status']}", flush=True)
        browser.close()
    if args.results:
        args.results.parent.mkdir(parents=True, exist_ok=True)
        args.results.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return int(any(row["status"] != "PASS" for row in results))


if __name__ == "__main__":
    raise SystemExit(main())

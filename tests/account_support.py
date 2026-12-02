"""Browser helpers for the account evidence and regression suite."""

from playwright.sync_api import expect

from onboarding_support import ORIGIN, USER

DEMO_NAME = "Ruang Uji Demo"
DEMO_EMAIL = "profil-demo@example.invalid"
DEMO_PHONE = "0800 1234 0000"
PASSWORD = "FixtureOnly42!Kos"


def visit(page, path):
    page.goto(f"{ORIGIN}/#/{path}")
    page.wait_for_function("window.NA && NA.ready")


def fill(form, values):
    for name, value in values.items():
        form.locator(f"[name={name}]").fill(value)


def submit(form):
    form.locator('button[type="submit"]').click()


def register_demo(page, name=DEMO_NAME, email=DEMO_EMAIL, role="guest"):
    form = page.locator("#register-form")
    if not form.is_visible():
        visit(page, "register")
    fill(form, {"name": name, "email": email})
    form.locator("[name=role]").select_option(role)
    form.locator("[name=consent]").check()
    submit(form)
    page.wait_for_function("(email) => NK.actor().email === email", arg=email)
    return page.evaluate("NK.actorId()")


def connected_login(page):
    visit(page, "login")
    form = page.locator("#auth-login-form")
    fill(form, {"email": USER["email"], "password": PASSWORD})
    submit(form)
    expect(page.locator(".connected-account-link")).to_be_visible()


def open_profile(page, demo):
    if demo:
        page.get_by_label("Menu profil").click()
        page.get_by_role("link", name="Pengaturan profil").click()
        form = page.locator("#settings-form")
    else:
        page.get_by_role("link", name="Buka profil akun").click()
        form = page.locator("#auth-profile-form")
    expect(form).to_be_visible()
    return form


def open_delete(page):
    page.get_by_role("button", name="Hapus akun saya").click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    return dialog


def open_feedback(page):
    page.get_by_role("button", name="Feedback aplikasi").click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    return dialog


def fill_feedback(form):
    form.locator("[name=category]").select_option("Saran fitur")
    form.locator("[name=rating]").select_option("4")
    fill(form, {
        "title": "Filter kos yang lebih ringkas",
        "description": "Tambahkan ringkasan fasilitas pada hasil pencarian kos di layar kecil.",
    })

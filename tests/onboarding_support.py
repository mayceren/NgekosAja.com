"""Shared isolated Playwright context for onboarding tests and screenshots."""

import base64
import json
import os
import secrets
import time
from contextlib import contextmanager
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect

ORIGIN = os.environ.get("NGEKOSAJA_TEST_ORIGIN", "http://127.0.0.1:5500").rstrip("/")
DESKTOP = {"width": 1440, "height": 900}
MOBILE = {"width": 390, "height": 844}
TABLET = {"width": 768, "height": 1024}
STORAGE_KEY = "ngekosaja.onboarding.v1"
DIALOG = "#onboarding"
TITLES = [
    "Temukan tempat pulang.",
    "Sewa beres, hati tenang.",
    "Urusan kos lebih ringan.",
]
UID = "11111111-1111-4111-8111-111111111111"
USER = {
    "id": UID, "aud": "authenticated", "role": "authenticated",
    "email": "onboarding@example.invalid", "email_confirmed_at": "2026-01-01T00:00:00Z",
    "user_metadata": {}, "app_metadata": {},
}


def mock_session():
    expires = int(time.time()) + 3600

    def encode(value):
        return base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip("=")

    jwt = ".".join((
        encode({"alg": "HS256", "typ": "JWT"}),
        encode({"sub": UID, "aud": "authenticated", "role": "authenticated", "exp": expires}),
        secrets.token_urlsafe(32),
    ))
    return {
        "access_token": jwt, "refresh_token": secrets.token_urlsafe(24),
        "token_type": "bearer", "expires_in": 3600, "expires_at": expires, "user": USER,
    }


@contextmanager
def isolated_context(browser, viewport=None, *, demo=False, reduced_motion="no-preference"):
    context = browser.new_context(
        viewport=viewport or DESKTOP, locale="id-ID", timezone_id="Asia/Jakarta",
        reduced_motion=reduced_motion, service_workers="block",
    )
    calls = []
    origin = urlsplit(ORIGIN).netloc
    profile = {"id": UID, "display_name": "Profil QA", "phone": "0800 0000 0000", "created_at": "2026-01-01"}
    routes = {
        ("GET", "/rest/v1/rpc/public_listings"): [],
        ("POST", "/rest/v1/rpc/public_listings"): [],
        ("POST", "/rest/v1/rpc/phase4_capabilities"): {
            "version": 4, "storage": False, "realtime": False,
        },
        ("GET", "/auth/v1/user"): USER,
        ("POST", "/auth/v1/logout"): {},
        ("GET", "/rest/v1/profiles"): profile,
        ("GET", "/rest/v1/user_roles"): [{"role": "prospect"}],
        ("GET", "/rest/v1/user_settings"): [],
    }

    def handle(route):
        request = route.request
        url = urlsplit(request.url)
        if url.netloc == origin:
            return route.continue_()
        if not url.hostname or not url.hostname.endswith(".supabase.co"):
            return route.abort()

        method = request.method
        calls.append((method, url.path))
        headers = {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
            "access-control-allow-methods": "GET,POST,OPTIONS",
            "x-supabase-api-version": "2024-01-01",
        }
        if method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        if method == "POST" and url.path in {"/auth/v1/token", "/auth/v1/signup"}:
            data = mock_session()
        elif method == "PATCH" and url.path == "/rest/v1/profiles":
            fields = request.post_data_json
            if parse_qs(url.query).get("id") != [f"eq.{UID}"] or set(fields) - {"display_name", "phone"}:
                return route.fulfill(status=403, headers=headers, json={"message": "Fixture policy rejected the write"})
            profile.update(fields)
            data = profile
        else:
            data = routes.get((method, url.path))
        route.fulfill(
            status=200 if data is not None else 404, headers=headers,
            content_type="application/json", body=json.dumps(data),
        )

    context.route("**/*", handle)
    if demo:
        context.add_init_script("localStorage.setItem('ngekosaja.mode.v3', 'demo')")
    try:
        yield context, calls
    finally:
        context.close()


def show_step(page, step):
    dialog = page.locator(DIALOG)
    expect(dialog).to_be_visible()
    expect(dialog.get_by_role("heading", level=1)).to_have_text(
        f"Layar {step} dari 3. {TITLES[step - 1]}"
    )
    expect(dialog.locator(".onboarding-progress")).to_have_attribute("aria-label", f"Layar {step} dari 3")
    expect(dialog.locator(".onboarding-visual")).to_have_attribute("data-visual", str(step))
    return dialog


def start(context):
    page = context.new_page()
    page.goto(ORIGIN + "/")
    return page


def next_step(dialog):
    dialog.get_by_role("button", name="Selanjutnya").click()


def check_layout(page):
    return page.locator(DIALOG).evaluate("""async dialog => {
      await document.fonts.ready;
      await Promise.all([...dialog.querySelectorAll('img')].map(img => img.decode()));
      await Promise.all(dialog.getAnimations({subtree: true}).map(animation => animation.finished));
      const selectors = ['.onboarding-brand', '.onboarding-visual', 'h1',
        '.onboarding-description', '.onboarding-progress', 'button'];
      const elements = [...dialog.querySelectorAll(selectors.join(','))];
      const bounds = elements.concat(dialog).map(element => element.getBoundingClientRect());
      return document.fonts.check('600 40px Editorial') && document.fonts.check('600 14px Jakarta')
        && [...document.fonts].filter(font => ['Editorial', 'Jakarta'].includes(font.family))
          .every(font => font.status === 'loaded')
        && dialog.scrollHeight <= dialog.clientHeight + 1
        && dialog.scrollWidth <= dialog.clientWidth + 1
        && document.documentElement.scrollWidth <= innerWidth + 1
        && bounds.every(box => box.width > 0 && box.height > 0 && box.top >= 0
          && box.left >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1);
    }""")

"""Capture the three onboarding screens on desktop and mobile in Chromium."""

from pathlib import Path

from playwright.sync_api import sync_playwright

from onboarding_support import DESKTOP, MOBILE, check_layout, isolated_context, next_step, show_step, start

OUTPUT = Path(__file__).resolve().parents[1] / "screenshots" / "onboarding"


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        for name, viewport in (("desktop", DESKTOP), ("mobile", MOBILE)):
            directory = OUTPUT / name
            directory.mkdir(parents=True, exist_ok=True)
            with isolated_context(browser, viewport) as (context, _):
                page = start(context)
                for step in (1, 2, 3):
                    dialog = show_step(page, step)
                    page.mouse.move(0, 0)
                    assert check_layout(page), f"Onboarding {name} screen {step} is not ready to capture"
                    path = directory / f"onboarding-screen-{step:02}.png"
                    page.screenshot(path=path, animations="disabled", scale="css")
                    print(path)
                    if step != 3:
                        next_step(dialog)
        browser.close()


if __name__ == "__main__":
    main()

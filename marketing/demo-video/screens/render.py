"""Render every .shot in screens.html to film/assets/ui/*.png (phone at 3x, watch at 5x)."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).parent
out = here.parent / "film" / "assets" / "ui"
out.mkdir(parents=True, exist_ok=True)
sizes = {}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for scale, sel in ((3, ".ph,.ov"), (5, ".w")):
        p = b.new_page(viewport={"width": 460, "height": 900}, device_scale_factor=scale)
        p.goto((here / "screens.html").as_uri())
        p.evaluate("document.fonts.ready")
        p.wait_for_timeout(600)
        p.add_style_tag(content="body{background:transparent!important}")
        for el in p.query_selector_all(sel):
            i = el.get_attribute("id")
            if sys.argv[1:] and not any(i.startswith(a) for a in sys.argv[1:]):
                continue
            el.screenshot(path=str(out / f"{i}.png"), omit_background=True)
            bb = el.bounding_box()
            sizes[i] = [round(bb["width"]), round(bb["height"])]
print(json.dumps(sizes))

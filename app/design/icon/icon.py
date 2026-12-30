# Turns the SVGs of icon.mjs into the PNGs of assets/images (needs playwright and Pillow).
import io
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
OUT = HERE / '../../assets/images'


def render(page, name, width, height):
    page.set_viewport_size({'width': width, 'height': height})
    page.set_content(f'<style>body{{margin:0}}svg{{display:block;width:{width}px;height:{height}px}}</style>' + (HERE / name).read_text())
    return Image.open(io.BytesIO(page.screenshot(omit_background=True))).convert('RGBA')


def stencil(image):
    """One colour: the white of eyes and muzzle becomes a hole, the rest is full."""
    pixels = image.load()
    out = Image.new('RGBA', image.size)
    done = out.load()
    for y in range(image.height):
        for x in range(image.width):
            r, g, b, a = pixels[x, y]
            hole = max(0.0, min(1.0, (min(r, g, b) - 205) / 40))
            done[x, y] = (255, 255, 255, round(a * (1 - hole)))
    return out


def centred(image, size, width):
    small = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
    canvas = Image.new('RGBA', (size, size))
    canvas.alpha_composite(small, ((size - small.width) // 2, (size - small.height) // 2))
    return canvas


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page()
    icon = render(page, 'icon.svg', 1024, 1024)
    icon.convert('RGB').save(OUT / 'icon.png')
    icon.resize((48, 48), Image.LANCZOS).save(OUT / 'favicon.png')
    render(page, 'foreground.svg', 1024, 1024).save(OUT / 'android-icon-foreground.png')
    head = render(page, 'head.svg', 1080, 800)
    box = head.getbbox()
    head = head.crop(box)
    head.resize((640, round(head.height * 640 / head.width)), Image.LANCZOS).save(OUT / 'splash-icon.png')
    centred(stencil(head), 432, 220).save(OUT / 'android-icon-monochrome.png')
    centred(stencil(head), 96, 88).save(OUT / 'notification-icon.png')
    browser.close()

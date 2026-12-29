"""Draws the Billion Dollar Man logo, favicons and share image.

Usage: python3 scripts/make-brand-images.py <font-bold.otf> <font-regular.otf>
Writes to src/app (favicon.ico, icon.png, apple-icon.png, opengraph-image.png,
twitter-image.png) and public (icon-192.png, icon-512.png, maskable-512.png, logo.png).
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

BOLD, REGULAR = sys.argv[1], sys.argv[2]
ROOT = Path(__file__).resolve().parent.parent
APP, PUBLIC = ROOT / "src" / "app", ROOT / "public"

GREEN_DARK = (2, 44, 34)
GREEN = (4, 120, 87)
GREEN_LIGHT = (16, 185, 129)
GOLD = (251, 191, 36)
GOLD_DARK = (180, 120, 10)
WHITE = (255, 255, 255)


def gradient(w, h, top, bottom):
    img = Image.new("RGB", (w, h), top)
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def coin(size):
    """A gold coin with a dollar sign, drawn at 4x and scaled down for smooth edges."""
    s = size * 4
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse((0, 0, s - 1, s - 1), fill=GOLD_DARK)
    inset = s * 0.06
    d.ellipse((inset, inset, s - inset, s - inset), fill=GOLD)
    ring = s * 0.13
    d.ellipse((ring, ring, s - ring, s - ring), outline=GOLD_DARK, width=max(2, int(s * 0.025)))
    font = ImageFont.truetype(BOLD, int(s * 0.62))
    d.text((s / 2, s / 2 + s * 0.02), "$", font=font, fill=GREEN_DARK, anchor="mm")
    return img.resize((size, size), Image.LANCZOS)


def app_icon(size, radius_ratio=0.22, coin_ratio=0.78, rounded=True):
    s = size * 4
    bg = gradient(s, s, GREEN_LIGHT, GREEN).convert("RGBA")
    if rounded:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * radius_ratio), fill=255)
        out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        out.paste(bg, (0, 0), mask)
    else:
        out = bg
    c = coin(int(s * coin_ratio))
    off = (s - c.width) // 2
    out.alpha_composite(c, (off, off))
    return out.resize((size, size), Image.LANCZOS)


def share_image(w=1200, h=630):
    img = gradient(w, h, (3, 60, 45), GREEN_DARK).convert("RGBA")
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((40, 90, 500, 550), fill=(251, 191, 36, 70))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(60)))

    c = coin(400)
    img.alpha_composite(c, (70, 115))

    d = ImageDraw.Draw(img)
    x = 530
    d.text((x, 150), "BILLION", font=ImageFont.truetype(BOLD, 88), fill=WHITE)
    d.text((x, 250), "DOLLAR MAN", font=ImageFont.truetype(BOLD, 88), fill=GOLD)
    d.text((x, 375), "You have $944 billion.", font=ImageFont.truetype(REGULAR, 40), fill=(209, 250, 229))
    d.text((x, 425), "Can you spend it all?", font=ImageFont.truetype(REGULAR, 40), fill=(209, 250, 229))

    bar_y, bar_w = 505, 590
    d.rounded_rectangle((x, bar_y, x + bar_w, bar_y + 22), radius=11, fill=(6, 78, 59))
    d.rounded_rectangle((x, bar_y, x + int(bar_w * 0.62), bar_y + 22), radius=11, fill=GOLD)
    return img.convert("RGB")


def main():
    APP.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    app_icon(512).save(APP / "icon.png")
    app_icon(180, rounded=False).convert("RGB").save(APP / "apple-icon.png")
    app_icon(192).save(PUBLIC / "icon-192.png")
    app_icon(512).save(PUBLIC / "icon-512.png")
    app_icon(512, coin_ratio=0.6, rounded=False).save(PUBLIC / "maskable-512.png")
    app_icon(512).save(PUBLIC / "logo.png")

    ico = app_icon(256, radius_ratio=0.2, coin_ratio=0.86)
    ico.save(APP / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])

    og = share_image()
    og.save(APP / "opengraph-image.png", optimize=True)
    og.save(APP / "twitter-image.png", optimize=True)
    print("brand images written")


if __name__ == "__main__":
    main()

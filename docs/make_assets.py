"""Generates icon.png, banner.png and the animated demos used by the README.
Run:  python3 docs/make_assets.py   (needs Pillow + numpy)"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, "images")
os.makedirs(IMG, exist_ok=True)

INTER_B = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
INTER_R = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
MONO_B = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

def font(path, size):
    return ImageFont.truetype(path, size)

def gradient(w, h, c1, c2, c3=None, angle=135):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a = math.radians(angle)
    t = (x * math.cos(a) + y * math.sin(a))
    t = (t - t.min()) / (t.max() - t.min())
    c1, c2 = np.array(c1, np.float32), np.array(c2, np.float32)
    if c3 is None:
        arr = c1 + (c2 - c1) * t[..., None]
    else:
        c3 = np.array(c3, np.float32)
        t2 = t[..., None]
        arr = np.where(t2 < 0.5, c1 + (c2 - c1) * (t2 * 2), c2 + (c3 - c2) * ((t2 - 0.5) * 2))
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")

def thick_line(d, pts, width, fill):
    d.line(pts, fill=fill, width=width, joint="curve")
    r = width / 2
    for (x, y) in (pts[0], pts[-1]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)

def draw_logo(size=1024):
    """Rounded square, </> mark with mirrored sync arrows."""
    S = size
    bg = gradient(S, S, (22, 24, 68), (88, 52, 214), (0, 190, 220), angle=125)
    # soft glows
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse([S * .45, -S * .2, S * 1.2, S * .5], fill=(120, 255, 240, 70))
    g.ellipse([-S * .3, S * .6, S * .5, S * 1.3], fill=(255, 120, 220, 55))
    glow = glow.filter(ImageFilter.GaussianBlur(S * .08))
    bg = Image.alpha_composite(bg, glow)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .22), fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(bg, (0, 0), mask)

    mark = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(mark)
    w = int(S * .085)
    cy = S * .5
    # left bracket <
    thick_line(d, [(S * .36, cy - S * .2), (S * .16, cy), (S * .36, cy + S * .2)], w, (255, 255, 255, 255))
    # right bracket >
    thick_line(d, [(S * .64, cy - S * .2), (S * .84, cy), (S * .64, cy + S * .2)], w, (255, 255, 255, 255))
    # slash in cyan->mint
    thick_line(d, [(S * .55, cy - S * .27), (S * .45, cy + S * .27)], w, (110, 255, 235, 255))
    # sync dots (paired tag hint)
    r = S * .035
    for x in (S * .27, S * .73):
        d.ellipse([x - r, S * .22 - r, x + r, S * .22 + r], fill=(255, 255, 255, 235))
    d.line([(S * .27, S * .22), (S * .73, S * .22)], fill=(255, 255, 255, 150), width=int(S * .014))
    shadow = mark.filter(ImageFilter.GaussianBlur(S * .02))
    sh = Image.new("RGBA", (S, S), (0, 0, 30, 0))
    sh.putalpha(shadow.split()[3].point(lambda v: int(v * .45)))
    out = Image.alpha_composite(out, sh.transform((S, S), Image.AFFINE, (1, 0, 0, 0, 1, -S * .012)))
    out = Image.alpha_composite(out, mark)
    return out

logo = draw_logo(1024)
logo.resize((256, 256), Image.LANCZOS).save(os.path.join(IMG, "icon.png"))
logo.resize((512, 512), Image.LANCZOS).save(os.path.join(IMG, "logo.png"))

# ---------------------------------------------------------------- banner
def banner():
    W, H = 1600, 520
    bg = gradient(W, H, (8, 10, 28), (20, 16, 64), (6, 44, 66), angle=20)
    grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 40):
        gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 9))
    for y in range(0, H, 40):
        gd.line([(0, y), (W, y)], fill=(255, 255, 255, 9))
    bg = Image.alpha_composite(bg, grid)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    g.ellipse([900, -200, 1700, 420], fill=(110, 80, 255, 90))
    g.ellipse([-200, 300, 500, 760], fill=(0, 220, 230, 55))
    bg = Image.alpha_composite(bg, glow.filter(ImageFilter.GaussianBlur(90)))
    glyphs = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gl = ImageDraw.Draw(glyphs)
    f = font(MONO_B, 44)
    for txt, x, y, col in [("<div>", 960, 70, (150, 130, 255, 120)), ("</div>", 1330, 400, (150, 130, 255, 110)),
                           ("<Card />", 1180, 200, (90, 230, 230, 120)), ("<>", 1020, 440, (255, 140, 220, 110)),
                           ("</>", 1440, 90, (255, 255, 255, 80))]:
        gl.text((x, y), txt, font=f, fill=col)
    bg = Image.alpha_composite(bg, glyphs)
    d = ImageDraw.Draw(bg)
    lg = logo.resize((250, 250), Image.LANCZOS)
    bg.alpha_composite(lg, (110, 135))
    d.text((400, 130), "Tagify Pro", font=font(INTER_B, 128), fill=(255, 255, 255, 255))
    d.text((406, 280), "Paired tags, perfectly in sync.", font=font(INTER_R, 44), fill=(190, 200, 255, 255))
    chips = ["HTML", "JSX / TSX", "Vue", "Svelte", "Astro", "PHP / Blade", "XML"]
    x = 406
    cf = font(INTER_B, 26)
    for c in chips:
        tw = d.textlength(c, font=cf)
        d.rounded_rectangle([x, 366, x + tw + 36, 414], radius=24, fill=(34, 32, 84), outline=(130, 120, 240), width=2)
        d.text((x + 18, 374), c, font=cf, fill=(235, 238, 255, 255))
        x += tw + 52
    return bg

banner().convert("RGB").save(os.path.join(IMG, "banner.png"), optimize=True)

# ---------------------------------------------------------------- demo gifs
BG = (13, 17, 32)
BAR = (22, 27, 46)
FG = (205, 214, 244)
DIM = (96, 106, 140)
PUNCT = (130, 140, 180)
TAGC = (255, 121, 160)
ATTR = (120, 220, 255)
STR = (166, 227, 161)
ACCENT = (124, 92, 255)
MINT = (110, 255, 235)

def window(size, title, status=None):
    W, H = size
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 44], fill=BAR)
    for i, c in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse([20 + i * 28, 14, 36 + i * 28, 30], fill=c)
    d.text((W // 2 - 50, 11), title, font=font(INTER_R, 20), fill=DIM)
    return im, d

def code_line(d, x, y, parts, f):
    for txt, col in parts:
        d.text((x, y), txt, font=f, fill=col)
        x += d.textlength(txt, font=f)
    return x

def tag_parts(name, closing=False, attrs=None, name_col=TAGC):
    parts = [("</" if closing else "<", PUNCT), (name, name_col)]
    if attrs:
        parts += [(" ", FG), (attrs[0], ATTR), ("=", PUNCT), (attrs[1], STR)]
    parts.append((">", PUNCT))
    return parts

def save_gif(frames, durations, path):
    pal = frames[0].convert("P", palette=Image.ADAPTIVE, colors=128)
    q = [f.quantize(palette=pal, dither=Image.NONE) for f in frames]
    q[0].save(path, save_all=True, append_images=q[1:], duration=durations, loop=0, optimize=True, disposal=2)

def rename_demo():
    W, H = 880, 420
    f = font(MONO, 26)
    fb = font(MONO_B, 26)
    frames, durs = [], []
    steps = []
    old, new = "div", "section"
    steps += [(old, 0, 700)]
    for k in range(len(old) - 1, -1, -1):
        steps.append((old[:k], 1, 150))
    for k in range(1, len(new) + 1):
        steps.append((new[:k], 1, 130))
    steps.append((new, 2, 1800))
    step_count = len(steps)
    for idx, (name, phase, dur) in enumerate(steps):
        for blink in (True, False) if phase == 1 else (True,):
            im, d = window((W, H), "index.html — Tagify Pro")
            # gutter
            lines = [
                (0, [("<", PUNCT), ("body", TAGC), (">", PUNCT)]),
                (1, tag_parts(name, attrs=("class", '"hero"'), name_col=MINT if phase else TAGC)),
                (2, [("<", PUNCT), ("h1", TAGC), (">", PUNCT), ("Hello, world!", FG), ("</", PUNCT), ("h1", TAGC), (">", PUNCT)]),
                (2, [("<", PUNCT), ("p", TAGC), (">", PUNCT), ("Rename one tag...", FG), ("</", PUNCT), ("p", TAGC), (">", PUNCT)]),
                (1, tag_parts(name, closing=True, name_col=MINT if phase else TAGC)),
                (0, [("</", PUNCT), ("body", TAGC), (">", PUNCT)]),
            ]
            y0 = 90
            for n, (indent, parts) in enumerate(lines):
                y = y0 + n * 46
                d.text((26, y), str(n + 1), font=f, fill=(70, 80, 110))
                x = 80 + indent * 36
                end = code_line(d, x, y, parts, f)
                if n in (1, 4) and phase:
                    # underline highlight under tag name (matching-tag highlight)
                    nm_x = x + d.textlength("</" if n == 4 else "<", font=f)
                    nm_w = max(d.textlength(name, font=f), 6)
                    d.rectangle([nm_x, y + 34, nm_x + nm_w, y + 37], fill=MINT)
                if n == 1 and phase == 1 and blink:
                    cx = x + d.textlength("<" + name, font=f)
                    d.rectangle([cx, y + 2, cx + 3, y + 32], fill=(255, 255, 255))
            # badge
            label = "synced" if phase else "ready"
            col = MINT if phase else DIM
            d.rounded_rectangle([W - 250, H - 62, W - 24, H - 22], radius=20, fill=(30, 36, 62), outline=ACCENT, width=2)
            d.ellipse([W - 234, H - 50, W - 218, H - 34], fill=col)
            d.text((W - 206, H - 54), f"Tagify · {label}", font=font(INTER_B, 20), fill=(235, 238, 255))
            frames.append(im)
            durs.append(dur if phase != 1 else dur // 2)
    save_gif(frames, durs, os.path.join(IMG, "demo-rename.gif"))

def wrap_demo():
    W, H = 880, 420
    f = font(MONO, 26)
    frames, durs = [], []
    def scene(stage, typed=""):
        im, d = window((W, H), "App.tsx — Tagify Pro")
        rows = []
        if stage < 3:
            rows = [
                (1, [("<", PUNCT), ("h1", TAGC), (">", PUNCT), ("Title", FG), ("</", PUNCT), ("h1", TAGC), (">", PUNCT)]),
                (1, [("<", PUNCT), ("p", TAGC), (">", PUNCT), ("Select, then wrap", FG), ("</", PUNCT), ("p", TAGC), (">", PUNCT)]),
            ]
        else:
            rows = [
                (1, tag_parts("section", attrs=("className", '"hero"'))),
                (2, [("<", PUNCT), ("h1", TAGC), (">", PUNCT), ("Title", FG), ("</", PUNCT), ("h1", TAGC), (">", PUNCT)]),
                (2, [("<", PUNCT), ("p", TAGC), (">", PUNCT), ("Select, then wrap", FG), ("</", PUNCT), ("p", TAGC), (">", PUNCT)]),
                (1, tag_parts("section", closing=True)),
            ]
        for n, (indent, parts) in enumerate(rows):
            y = 90 + n * 46
            d.text((26, y), str(n + 1), font=f, fill=(70, 80, 110))
            x = 80 + indent * 36
            if stage == 1:
                width = sum(d.textlength(t, font=f) for t, _ in parts)
                d.rectangle([x - 4, y - 2, x + width + 4, y + 36], fill=(60, 52, 140))
            code_line(d, x, y, parts, f)
        if stage in (2,):
            d.rounded_rectangle([140, 250, W - 140, 330], radius=14, fill=(24, 30, 54), outline=ACCENT, width=2)
            d.text((164, 258), "Wrap With Tag", font=font(INTER_B, 17), fill=DIM)
            d.text((164, 288), typed + "|", font=font(MONO, 26), fill=FG)
        d.rounded_rectangle([W - 250, H - 62, W - 24, H - 22], radius=20, fill=(30, 36, 62), outline=ACCENT, width=2)
        d.text((W - 228, H - 54), "Alt + Shift + W", font=font(INTER_B, 20), fill=(235, 238, 255))
        return im
    frames += [scene(0)]; durs += [900]
    frames += [scene(1)]; durs += [1000]
    target = "section.hero"
    for k in range(1, len(target) + 1):
        frames.append(scene(2, target[:k])); durs.append(110)
    durs[-1] = 600
    frames += [scene(3)]; durs += [2200]
    save_gif(frames, durs, os.path.join(IMG, "demo-wrap.gif"))

rename_demo()
wrap_demo()
print("assets done")

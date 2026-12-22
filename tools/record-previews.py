# Records the README animations from the live demo page.
#   mkdir -p _site/assets && cp docs/demo/index.html _site/ && cp assets/ham-widgets.* _site/assets/
#   pip install playwright pillow && python3 -m playwright install chromium
#   python3 tools/record-previews.py
# Writes docs/previews/<widget>.gif.
import asyncio, io
from PIL import Image
from playwright.async_api import async_playwright
import os, sys
EXE = os.environ.get('CHROME') or None  # optional path to a Chrome binary
SITE = sys.argv[1] if len(sys.argv) > 1 else 'file://' + os.path.abspath('_site/index.html')
OUT = sys.argv[2] if len(sys.argv) > 2 else 'docs/previews'
# widget id, slider index, list of values (forward then back)
def sweep(a, b, n):
    fw = [a + (b - a) * i / (n - 1) for i in range(n)]
    return fw + fw[-2:0:-1]
PLAN = [
  ('explorer', [(1, sweep(-120, 120, 16)), (0, sweep(20, 160, 12))]),
  ('length',   [(2, sweep(13.95, 14.40, 16))]),
  ('swr',      [(0, sweep(1.0, 6.0, 18))]),
  ('sweep',    [(0, sweep(14.08, 14.32, 14)), (2, sweep(0.5, 2.5, 12))]),
  ('coax',     [(2, sweep(0, 0.5, 20)), (3, sweep(0, 6, 12))]),
  ('match',    [(1, sweep(10, 150, 18))]),
  ('qwt',      [(1, sweep(40, 110, 16))]),
]
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=EXE)
        ctx = await b.new_context(viewport={'width':940,'height':1000}, device_scale_factor=1)
        page = await ctx.new_page()
        errs=[]
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(SITE); await page.wait_for_timeout(400)
        for wid, moves in PLAN:
            card = await page.query_selector(f'.hamw[data-widget="{wid}"]')
            ranges = await card.query_selector_all('input[type=range]')
            frames = []
            for idx, vals in moves:
                r = ranges[idx]
                orig = await r.evaluate('e => e.value')
                for v in vals:
                    await r.evaluate('(e, v) => { e.value = v; e.dispatchEvent(new Event("input", {bubbles:true})); }', str(round(v, 4)))
                    png = await card.screenshot()
                    frames.append(Image.open(io.BytesIO(png)).convert('RGB'))
                await r.evaluate('(e, v) => { e.value = v; e.dispatchEvent(new Event("input", {bubbles:true})); }', orig)
            w = 720
            frames = [f.resize((w, round(f.height * w / f.width)), Image.LANCZOS) for f in frames]
            pick = frames[::max(1, len(frames)//6)]
            mosaic = Image.new('RGB', (w, sum(f.height for f in pick)))
            y = 0
            for f in pick:
                mosaic.paste(f, (0, y)); y += f.height
            pal = mosaic.quantize(colors=128, method=Image.Quantize.FASTOCTREE)
            q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
            out = os.path.join(OUT, f'{wid}.gif')
            q[0].save(out, save_all=True, append_images=q[1:], duration=110, loop=0, optimize=True, disposal=1)
            print(wid, len(frames), frames[0].size)
        print('errors', errs)
        await b.close()
asyncio.run(main())

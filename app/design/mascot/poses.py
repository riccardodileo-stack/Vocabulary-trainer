from playwright.sync_api import sync_playwright
from PIL import Image
import glob,os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None); g=b.new_page(viewport={'width':556,'height':524})
    for f in sorted(glob.glob('*.html')):
        g.goto('file://'+os.path.abspath('.')+'/'+f); g.locator('#a').screenshot(path=f[:-5]+'.png',omit_background=True)
    b.close()
for f in glob.glob('*.html'):
    Image.open(f[:-5]+'.png').convert('RGBA').save(f'../../assets/mascot/poses/{f[:-5]}.webp',quality=88,method=6)

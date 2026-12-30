# Builds native/www, the web content the iPhone app ships with, from the same sources as compass.day/waves.
import os, shutil, sys
here = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(here, '..')
www = os.path.join(here, 'www')
os.makedirs(www, exist_ok=True)
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(src, 'web'))
from assemble import assemble
body = assemble()
head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">\n')
# The TestFlight workflow sets CURRENT_PROJECT_VERSION to this same run number.
number = os.environ.get('GITHUB_RUN_NUMBER', '')
label = 'iPhone build ' + number if number.isdecimal() else 'iPhone preview'
head += f'<meta name="astrowaves-build" content="{label}">\n'
t = body.index('</style>') + 8
page = (head + body[:t] + '\n<style>:root{padding-top:env(safe-area-inset-top,0px)}</style>\n</head>\n<body>\n' + body[t:] + '\n</body>\n</html>\n')
# The bridge loads before the app so window.AW_HOST exists when the app starts.
page = page.replace('<script src="./core.js"></script>', '<script src="./capacitor.js"></script>\n<script src="./host.js"></script>\n<script src="./core.js"></script>')
open(os.path.join(www, 'index.html'), 'w').write(page)
shutil.copy(os.path.join(src, '..', 'static', 'waves', 'core.js'), os.path.join(www, 'core.js'))
shutil.copy(os.path.join(here, 'host.js'), os.path.join(www, 'host.js'))
# The app loads the same faces as the web version without a network round trip.
fonts = os.path.join(src, '..', 'static', 'fonts')
shutil.copytree(os.path.join(fonts, 'astrowaves'), os.path.join(www, 'fonts', 'astrowaves'), dirs_exist_ok=True)
for face in ('notosanssymbols2-symbols0.woff2', 'notosanssymbols-symbols0.woff2'):
    shutil.copy(os.path.join(fonts, face), os.path.join(www, 'fonts'))
shutil.copy(os.path.join(here, 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js'), os.path.join(www, 'capacitor.js'))
print('www built')

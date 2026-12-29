import zlib
body=open('web/app.html').read()
# The web Almanac stays out of the native and Scriptable builds. Hash the
# actual assembled page, including these files, with the timing engine.
for marker,files in [
    ('/* web journal styles */', ['almanac.css']),
    ('/* web journal code */', ['almanac.js', 'record.js', 'compass-chart.js', 'journal.js']),
]:
    assert body.count(marker) == 1
    component = '\n'.join(open('web/' + name).read() for name in files)
    if marker == '/* web journal code */':
        component += '\nif (COMPASS_WEB) Journal = createJournal();\n'
    body = body.replace(marker, component)
head='<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<link rel="icon" href="icon.svg">\n<link rel="manifest" href="manifest.json">\n<link rel="apple-touch-icon" href="icon-180.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Astrowaves">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">\n'
core = open('../static/waves/core.js').read()
revision = zlib.crc32((body + core).encode('utf-8'))
head += f'<meta name="astrowaves-build" content="Web {revision:08x}">\n'
t=body.index('<style>')
full=head+body[:t]+body[t:body.index('</style>')+8]+'\n<style>:root{padding-top:env(safe-area-inset-top,0px)}</style>\n</head>\n<body>\n'+body[body.index('</style>')+8:]+'\n</body>\n</html>\n'
# Keep the inline finder and its timing engine on the same revision after a deploy.
full = full.replace('src="./core.js"', f'src="./core.js?v={revision:08x}"')
open('../static/waves/index.html','w').write(full)
open('/dev/null','w').write(body.replace('<script src="./core.js"></script>','<script>\n'+core+'\n</script>'))
print('ok')

"""Assemble the interactive app for the hosted and bundled iPhone pages."""
from pathlib import Path

HERE = Path(__file__).resolve().parent


def assemble():
    body = (HERE / 'app.html').read_text()
    for marker, files in [
        ('/* web journal styles */', ['almanac.css', 'you.css']),
        ('/* web journal code */', [
            'almanac.js', 'record.js', 'compass-chart.js', 'journal.js',
            'device-crypto.js', 'sync-record.js', 'sync-protocol.js', 'device-sync.js',
            'transits.js', 'you-prompts.js', 'you-reading.js',
        ]),
    ]:
        assert body.count(marker) == 1
        component = '\n'.join((HERE / name).read_text() for name in files)
        if marker == '/* web journal code */':
            component += """
if (COMPASS_WEB || (HOST && HOST.native)) {
  Journal = createJournal();
  YouReading = createYouReading();
  if (window.crypto?.subtle && typeof window.crypto.randomUUID==='function') DeviceSync = createDeviceSync();
}
"""
        body = body.replace(marker, component)
    return body

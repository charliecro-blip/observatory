"""Assemble the interactive app for the hosted and bundled iPhone pages."""
from pathlib import Path

HERE = Path(__file__).resolve().parent


def assemble(*, hosted=False):
    body = (HERE / 'app.html').read_text()
    setup = ['intake-art.js', 'intake-calendar.js', 'intake-connect.js', 'intake-activities.js', 'focus-model.js',
             'intake-starts.js', 'focus-week.js', 'focus-view.js', 'intake-curve.js', 'intake-picker.js',
             'intake-reminders.js', 'wave-actions.js', 'first-visit.js'] if hosted else []
    for marker, files in [
        ('/* web journal styles */', ['almanac.css', 'you.css'] +
         (['first-visit.css', 'focus.css', 'intake-picker.css', 'wave-actions.css'] if hosted else [])),
        ('/* web journal code */', [
            'almanac.js', 'record.js', 'compass-chart.js', 'journal.js',
            'device-crypto.js', 'sync-record.js', 'sync-protocol.js', 'device-sync.js',
            'transits.js', 'you-prompts.js', 'you-reading.js',
        ] + setup),
    ]:
        assert body.count(marker) == 1
        component = '\n'.join((HERE / name).read_text() for name in files)
        if marker == '/* web journal code */':
            component += """
if (COMPASS_WEB || (HOST && HOST.native)) {
  Journal = createJournal();
  YouReading = createYouReading();
  if (!INTAKE && window.crypto?.subtle && typeof window.crypto.randomUUID==='function') DeviceSync = createDeviceSync();
  if (INTAKE) firstVisit = createFirstVisit();
}
"""
        body = body.replace(marker, component)
    return body

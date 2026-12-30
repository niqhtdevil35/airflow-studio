"""Offline only. The HTTP fixture has no route to a publisher."""
import io
import json
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

if __package__:
    from . import evidence as e
else:
    import evidence as e


class Pilot(unittest.TestCase):
    def test_permission_denied_no_content(self):
        self.assertFalse(e.allowed('User-agent: *\nDisallow: /cases/', 'https://gamersnexus.net/cases/a/', True))
        self.assertFalse(e.allowed('User-agent: *\nAllow: /', 'https://gamersnexus.net/cases/a/', False))
        self.assertTrue(e.allowed('User-agent: *\nAllow: /', 'https://gamersnexus.net/cases/a/', True))

    def test_retry_after_stop_redirect_and_forbidden(self):
        for status, headers, expected in [(429, {'retry-after': '72'}, 72), (429, {}, 60),
                                          (403, {}, 0), (302, {'location': 'https://elsewhere.test'}, 0),
                                          (503, {'retry-after': '10'}, 10)]:
            with self.subTest(status=status):
                waits = []
                report = e.audit(lambda host: (status, headers, b''), waits.append)
                self.assertEqual([r['status'] for r in report], [status] * 4)
                self.assertTrue(all(r['decision'] == 'stop' for r in report))
                self.assertEqual(waits, [expected or 5] * 3 + ([expected] if expected else []))

    def test_robots_only_and_stricter_pacing(self):
        waits, calls = [], []

        def fixture(host):
            calls.append(host)
            return 200, {'content-type': 'text/plain; charset=utf-8'}, b'User-agent: *\nCrawl-delay: 9\n'

        report = e.audit(fixture, waits.append)
        self.assertEqual(len(set(calls)), 4)
        self.assertEqual(len(calls), 4)
        self.assertEqual(waits, [9, 9, 9])
        self.assertTrue(all(row['decision'] == 'manual' for row in report))

    def test_bad_responses_never_authorize(self):
        for headers, data in [({'content-type': 'text/html'}, b'<html>'),
                              ({'content-type': 'text/plain'}, b'a' * 524289),
                              ({'content-type': 'text/plain'}, b'User-agent: *\nDisallow: /')]:
            report = e.audit(lambda host: (200, headers, data), lambda _: None)
            self.assertTrue(all(row['decision'] == 'stop' for row in report))

    def test_no_follow_up_before_long_retry_after(self):
        with patch.object(e.time, 'time', return_value=0):
            report = e.audit(lambda host: (429, {'retry-after': 'Thu, 01 Jan 1970 01:00:00 GMT'}, b''))
        self.assertEqual(len(report), 1)
        self.assertTrue(report[0]['deferred'])
        self.assertEqual(report[0]['retrySeconds'], 3600)

    def test_domain_and_duplicate_url(self):
        for bad in ['https://gamersnexus.net.evil.test/', 'http://gamersnexus.net/',
                    'https://gamersnexus.net@evil.test/', 'https://gamersnexus.net/../secret']:
            with self.assertRaises(ValueError):
                e.identity(bad)
        self.assertEqual(e.identity('https://gamersnexus.net/test/#two'),
                         e.identity('https://gamersnexus.net/test'))

    def test_changed_article(self):
        prior = dict(canonical='https://gamersnexus.net/test', etag='"abc"', modified='first')
        self.assertEqual(e.changes(prior, prior), [])
        for key, value in [('canonical', 'https://gamersnexus.net/new'), ('etag', '"def"'), ('modified', 'second')]:
            self.assertEqual(e.changes(prior, dict(prior, **{key: value})), [key])
        self.assertEqual(e.changes({}, {}), ['unverified'])


class Comparison(unittest.TestCase):
    def setUp(self):
        self.sample = dict(id='run-a', origin='a', kind='independent', variable='temperature',
                           access='page', accessed='2026-01-02', url='https://hwbusters.com/fixture-a/',
                           canonical='https://hwbusters.com/primary-a/',
                           sku='Test', revision='A', lab='Fixture lab', method='v1', sensor='core',
                           position='die', ambientC=22, value=35, rawUnit='°C', siUnit='K',
                           uncertainty=0.5, purpose='validation', reuse='permitted',
                           verification='checked-twice', secondCheck='fixture-review',
                           conditions=dict(rpm=900, pwm=50, noiseDistanceM=1, noiseFloorDBA=20,
                                           targetDBA=34, filter='none', grille='hex', radiator='none',
                                           case='test', cooling='air', load='fixed', rig='1',
                                           panel='glass', mount='horizontal', fanSet='stock'))
        self.other = dict(self.sample, id='run-b', origin='b', url='https://hwbusters.com/fixture-b/',
                          canonical='https://hwbusters.com/primary-b/')

    def test_access_and_url_identity_required_for_independent_runs(self):
        a, b = self.sample, self.other
        self.assertEqual(e.compare(a, b), 'consistent')
        for change in [dict(access='blocked'), dict(access='discovery'), dict(accessed=None)]:
            with self.subTest(change=change):
                self.assertIn('access', e.compare(a, dict(b, **change)))
        for change in [dict(canonical=a['canonical'].rstrip('/') + '#copy'),
                       dict(url=a['canonical'], canonical=None), dict(canonical=a['url']), dict(url=a['url'])]:
            with self.subTest(change=change):
                self.assertEqual(e.compare(dict(b, **change), a), 'duplicate')

    def test_units(self):
        self.assertEqual(e.to_si('flow', 'L/s', 1), ('m³/s', .001))
        self.assertAlmostEqual(e.to_si('flow', 'CFM', 60)[1], .028316846592)
        self.assertAlmostEqual(e.to_si('pressure', 'mmH2O', 2)[1], 19.6133)
        self.assertEqual(e.to_si('temperature', '°C', 0), ('K', 273.15))
        self.assertEqual(e.to_si('rise', 'Δ°C', 1), ('K', 1))
        self.assertRaises(ValueError, e.to_si, 'temperature', 'ΔK', 25)
        self.assertRaises(ValueError, e.to_si, 'flow', 'CFM', None)

    def test_touching_intervals_survive_kelvin_conversion(self):
        a = dict(self.sample, value=35.0, uncertainty=0.4)
        b = dict(self.other, value=35.8, uncertainty=0.4)
        self.assertEqual(e.compare(a, b), 'consistent')
        self.assertEqual(e.compare(b, a), 'consistent')
        self.assertEqual(e.compare(a, dict(b, value=35.80000001)), 'conflict')

    def test_pressure_intervals_touch_without_masking_real_gaps(self):
        fields = dict(variable='pressure', siUnit='Pa', rawUnit='Pa', uncertainty=0.4)
        a = dict(self.sample, value=1.4, **fields)
        b = dict(self.other, value=2.2, **fields)
        for value, expected in [(2.19, 'consistent'), (2.2, 'consistent'),
                                (2.2000000000000006, 'conflict'), (2.21, 'conflict')]:
            with self.subTest(value=value):
                other = dict(b, value=value)
                self.assertEqual(e.compare(a, other), expected)
                self.assertEqual(e.compare(other, a), expected)
        # 0.2 mmH2O and 1.96133 Pa are the same upper/lower endpoint.
        a.update(rawUnit='mmH2O', value=0.1, uncertainty=0.1)
        self.assertEqual(e.compare(a, dict(b, value=2.36133)), 'consistent')
        self.assertEqual(e.compare(a, dict(b, value=2.361330000000001)), 'conflict')

    def test_one_change_blocks_comparison(self):
        a = self.sample
        b = self.other
        self.assertEqual(e.compare(a, b), 'consistent')
        for key in a['conditions']:
            with self.subTest(key=key):
                for value in [None, 77 if isinstance(a['conditions'][key], int) else 'different']:
                    changed = dict(b, conditions={**a['conditions'], key: value})
                    self.assertIn(key, e.compare(a, changed))
        for key, value in dict(revision='B', method='v2', lab='Other', sensor='IR',
                               position='surface', ambientC=24, sku='Other', purpose='calibration',
                               variable='rise', kind='manufacturer').items():
            self.assertIn(key, e.compare(a, dict(b, **{key: value})))
        self.assertIn('missing', e.compare(dict(a, conditions={}), dict(b, conditions={})))
        self.assertIn('missing', e.compare(dict(a, rpm=None, revision=None), dict(b, revision=None)))

    def test_conflict_and_translation_never_averaged(self):
        a = self.sample
        self.assertEqual(e.compare(a, dict(self.other, origin=a['origin'])), 'duplicate')
        b = dict(self.other, value=39)
        self.assertEqual(e.compare(a, b), 'conflict')
        self.assertEqual(e.compare(a, dict(b, value=308.15, rawUnit='K')), 'consistent')
        self.assertEqual(a['value'], 35)

    def test_permission_chart_bounds_and_purpose(self):
        a, b = e.load()[:2]
        # Synthetic values only; use registered URLs to exercise the same ingestion path.
        a.update(self.sample, product=False, verification='pending', reuse='permitted')
        self.assertEqual(e.project([a]), [])
        self.assertRaises(ValueError, e.project, [dict(a, reuse='unknown')])
        self.assertRaises(ValueError, e.project, [dict(a, reuse='denied')])
        self.assertRaises(ValueError, e.project, [dict(a, kind='hypothesis')])
        self.assertRaises(ValueError, e.project, [dict(a, verification='checked-twice', secondCheck=None)])
        graph = dict(xAxis='time', xUnit='s', yAxis='core', yUnit='°C', readingError=1, method='manual')
        self.assertRaises(ValueError, e.project, [dict(a, extraction=graph)])
        self.assertEqual(e.project([dict(a, extraction=graph, uncertainty=2, secondCheck='review-2',
                                         verification='checked-twice')]), [])
        b.update(self.other, product=False, verification='pending', reuse='permitted')
        self.assertRaises(ValueError, e.project, [a, dict(b, origin=a['origin'], purpose='calibration')])
        self.assertRaises(ValueError, e.project, [a, dict(b, id='copy', canonical=a['canonical'])])

    def test_no_unreviewed_observations_in_comparison(self):
        a = dict(self.sample, reuse='permitted', verification='pending')
        self.assertIn('verification', e.compare(a, dict(a, id='b', origin='b')))
        self.assertIn('reuse', e.compare(dict(a, reuse='denied'), dict(a, id='b', origin='b')))


class Register(unittest.TestCase):
    def test_offline_search_and_refresh_preview(self):
        with patch.object(e, 'HTTPSConnection', side_effect=AssertionError('offline')):
            for words, expected in [('dikey GPU cam mesafesi', 'gn-glass'), ('vertical gpu glass gap', 'gn-glass'),
                                    ('radyatör basınç kaybı', 'hwc-radiator'), ('flow-through GPU', 'igor-flow'),
                                    ('filtre ve fan sesi', 'hwc-filter'), ('filter fan noise', 'hwc-filter'),
                                    ('FİLTRE', 'hwc-filter'), ('--refresh', 'gn-glass')]:
                with self.subTest(words=words), redirect_stdout(io.StringIO()) as out:
                    e.main([words])
                    self.assertIn(expected, out.getvalue())
            self.assertEqual(e.search(e.load(), 'unknown OR *'), [])

    def test_reviewed_projection_matches_shipped_json(self):
        rows = e.load()
        self.assertEqual({r['publisher'] for r in rows}, set(e.PUBLISHERS.values()))
        self.assertTrue(all(r['value'] is None for r in rows))
        for publisher in e.PUBLISHERS.values():
            self.assertGreaterEqual(sum(r['publisher'] == publisher for r in rows), 3)
        self.assertEqual(e.project(rows), json.loads(e.METHODS.read_bytes()))
        self.assertEqual(len(e.project(rows)), 5)
        self.assertEqual({e.urlsplit(m['url']).netloc for m in e.project(rows)}, set(e.PUBLISHERS))

    def test_ui_has_original_notes_for_requested_topics(self):
        cards = e.project(e.load())
        for query in ('dikey GPU cam mesafesi', 'radyatör basınç kaybı', 'flow-through GPU', 'filtre ve fan sesi'):
            self.assertTrue(any(all(word in ' '.join(m.values()).lower() for word in query.lower().split())
                                for m in cards), query)

    def test_invalid_or_pending_never_reaches_product(self):
        record = next(r for r in e.load() if r['product'])
        self.assertEqual(len(e.project([record])), 1)
        for patch_ in [dict(value=0), dict(rawUnit='°C'), dict(kind='model'), dict(reuse='denied'),
                       dict(verification='pending'), dict(url='https://unknown.test/'), dict(extra='HTML'),
                       dict(published='2026-02-30'), dict(tr='<img>'), dict(conditions={'rpm': -1}),
                       dict(purpose='calibration'), dict(en=''), dict(product='false')]:
            with self.subTest(patch_=patch_), self.assertRaises(ValueError):
                e.project([dict(record, **patch_)])
        self.assertRaises(ValueError, e.project, [record, dict(record, id='dup', url=record['url'] + '#x')])

    def test_product_rejects_measurements_in_visible_text(self):
        note = next(r for r in e.load() if r['id'] == 'hb-pq')
        for field, text in [('en', 'Measured flow: 42 L/s at 1200 rpm.'),
                            ('keywords', 'measured 42 L/s'),
                            ('tr', 'Ölçülen debi: 42,5 L/sn, devir: 1200 dev/dk.'),
                            ('title', 'ΔT: 3,5 K')]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                e.project([dict(note, **{field: text})])

    def test_staging_cannot_hide_readings_behind_null_value(self):
        rows = e.load()
        note = dict(rows[0], product=False, access='blocked', accessed=None, reuse='link-only', value=None)
        self.assertFalse(e.stage(rows, [note])[0]['record']['product'])
        conditions = dict.fromkeys(e.CONDITIONS)
        conditions['rpm'] = 1200
        for fields in [dict(ambientC=22), dict(conditions=conditions), dict(uncertainty=.3),
                       dict(rawUnit='L/s'), dict(siUnit='m³/s'),
                       dict(ambientC=22, conditions=conditions, rawUnit='L/s', uncertainty=.3)]:
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                e.stage(rows, [dict(note, **fields)])

    def test_staging_does_not_publish(self):
        rows = e.load()
        old = rows[0]
        staged = e.stage(rows, [dict(old, etag='"new"')])
        self.assertEqual(staged[0]['changed'], ['etag'])
        self.assertEqual(staged[0]['record']['verification'], 'pending')
        self.assertFalse(staged[0]['record']['product'])
        self.assertEqual(e.stage(rows, [old]), [])
        self.assertEqual(e.load(), rows)
        self.assertRaises(ValueError, e.stage, rows, [dict(old, id='another')])
        self.assertRaises(ValueError, e.stage, rows, [dict(old, tr='')])


if __name__ == '__main__':
    unittest.main()

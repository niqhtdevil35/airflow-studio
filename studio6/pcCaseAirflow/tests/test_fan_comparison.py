"""Recompute the pressure differences exported by the offline browser app."""
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class FanComparison(unittest.TestCase):
    def test_measured_operating_points(self):
        try:
            import numpy as np
        except ModuleNotFoundError:
            self.skipTest('Needs NumPy')
        raw = json.loads((ROOT/'studio/Database/curves6.json').read_bytes())
        app = json.loads((ROOT/'validation/p12-max-comparison.json').read_bytes())
        ref, lab = raw['p12-max'], raw['bench']
        self.assertEqual(app['sources'], [ref['source'], lab['source']])
        self.assertEqual(app['units'], {'flow': 'CFM', 'pressure': 'Pa'})
        q0, p0 = np.asarray(ref['points']).T
        q, p, rpm, _, _ = np.asarray(lab['points']).reshape(80, 5).T
        ratio = rpm/ref['rpm']
        prediction = 9.80665*ratio**2*np.interp(q/ratio, q0, p0, left=np.nan, right=np.nan)
        measured = 9.80665*p
        diff = prediction-measured
        self.assertTrue(np.all(np.isfinite(diff)))
        for name, column in dict(setting=np.repeat(np.arange(10, 101, 10), 8), cfm=q, rpm=rpm,
                                 predicted=prediction, observed=measured, error=diff).items():
            np.testing.assert_allclose([row[name] for row in app['rows']], column, atol=1e-10, rtol=0)
        for record, errors in zip([app['overall'], *app['groups']], [diff, *diff.reshape(10, 8)], strict=True):
            self.assertEqual(record['n'], len(errors))
            self.assertAlmostEqual(record['bias'], np.mean(errors))
            self.assertAlmostEqual(record['mae'], np.mean(abs(errors)))
            self.assertAlmostEqual(record['rmse'], np.sqrt(np.mean(errors**2)))
            self.assertAlmostEqual(record['peak'], max(abs(errors)))

import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from cad6_check import check, report, ARCHIVE


class CaseGeometry(unittest.TestCase):
    def test_shipped_solids(self):
        rows=check()
        self.assertEqual(len(rows),14)
        self.assertEqual(report(rows),(ARCHIVE/'CAD6.md').read_text(encoding='utf8'))
        for name,n,f,removed,before,after,inward in rows:
            with self.subTest(model=name):
                self.assertGreater(n,50)
                self.assertGreater(f,30000)
                self.assertLessEqual(after,.0100001)
                self.assertLessEqual(inward,.4900001)

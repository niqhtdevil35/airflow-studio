import unittest
from portable import release as r


class ReleaseChecks(unittest.TestCase):
    def test_mismatched_release(self):
        args = dict(repo=r.REPO, tag='v'+r.VERSION, prerelease=True, draft=False)
        r.identity(**args)
        for bad in [dict(tag='v8.0.0'), dict(tag='v8.0.0-rc.2'), dict(repo='other/repo'),
                    dict(draft=True), dict(prerelease=False)]:
            with self.assertRaises(ValueError):
                r.identity(**(args | bad))

    def test_incomplete_package(self):
        wanted = r.members(False)
        r.entries(wanted, False)
        for name in ['LICENSE', 'NOTICE.md', 'Start.html', 'PoyrazFlow.html', 'profiles/vertical.json']:
            with self.assertRaises(ValueError):
                r.entries(wanted - {name}, False)
        with self.assertRaises(ValueError):
            r.entries([*wanted,'Start.html'],False)
        with self.assertRaises(ValueError):
            r.entries(wanted,True)

    def test_corrupt_download(self):
        with self.assertRaises(ValueError):
            r.digest(b'wrong', '0'*64)

    def test_placeholder_html(self):
        with self.assertRaises(ValueError):
            r.page_check('<html>'+r.VERSION+'</html>')

    def test_bad_copy(self):
        for bad in ['[Windows](https://github.com/x/releases/download/v8.0.0-rc.2/file.zip)',
                    '![photo](docs/missing.png)', 'C:/Users/private/project', 'my personal PC']:
            with self.assertRaises(ValueError):
                r.copy_check(bad, r.VERSION)

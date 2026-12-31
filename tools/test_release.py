import hashlib
import unittest
from portable import release as r


class ReleaseChecks(unittest.TestCase):
    def test_media_identity(self):
        video = b'final capture'
        records = [dict(file=r.VIDEO, version=r.VERSION, bytes=len(video), sha256=hashlib.sha256(video).hexdigest())]
        r.check_media(records, video)
        for invalid in [[], records * 2, [records[0] | dict(version='old')],
                        [records[0] | dict(bytes=124)]]:
            with self.assertRaises(ValueError):
                r.check_media(invalid, video)
        with self.assertRaises(ValueError):
            r.check_media(records, b'Final capture')

    def test_delayed_publish(self):
        for current in ['8.0.0-rc.9','8.0.0-rc.10','8.1.0-rc.1','latest']:
            with self.assertRaises(ValueError):
                r.check_channel(current,'8.0.0-rc.8')
        r.check_channel('8.0.0-rc.8','8.0.0-rc.10')
        r.check_channel(r.VERSION,r.VERSION)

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

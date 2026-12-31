import hashlib
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class Plates(unittest.TestCase):
    def test_media_toolchain(self):
        from PIL import Image, __version__
        self.assertIn('Pillow=='+__version__,Path('portable/media-requirements.txt').read_text())
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            meta = {}
            for name in 'product flow vertical editor gallery rpm950 profiles mount limit workshop glass point pair bracket tour'.split():
                Image.new('RGB',(64,36),'blue').save(root/(name+'.png'))
                meta[name] = {'style':'product'}
            (root/'capture.json').write_text(json.dumps(meta))
            (root/'Poyraz-Flow-8.mp4').write_bytes(b'new capture')
            font = 'C:/Windows/Fonts/segoeuib.ttf' if sys.platform=='win32' else 'DejaVuSans-Bold.ttf'
            subprocess.run([sys.executable,'portable/plates.py',tmp,root/'art',font],check=True)
            record, = json.loads((root/'video.json').read_bytes())
            self.assertEqual(record['bytes'], 11)
            self.assertEqual(record['sha256'], hashlib.sha256(b'new capture').hexdigest())
            with Image.open(root/'art/social.png') as social:
                self.assertEqual(social.size,(1280,640))

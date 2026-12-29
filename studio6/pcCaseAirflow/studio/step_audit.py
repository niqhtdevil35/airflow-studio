"""Build the 14 STEP assets and retain the bounds of each source part for offline checks."""
from pathlib import Path
import json
import sys
from step_case import solids, reduce_case
from step_modern import models, pack


def build(folder, loader=solids):
    audit, modern = {}, {}
    for key in ['o11d',*models]:
        path = folder/('lian.step' if key=='o11d' else key+'.step')
        bodies = list(loader(path))
        parts = []
        if key=='o11d':
            old = data = reduce_case(bodies,path,parts)
        else:
            modern[key] = data = pack(key,path,bodies,parts)
        audit[key] = dict(sha256=data['sha256'],solids=len(bodies),parts=parts)
    root = Path(__file__).resolve().parent
    for file, content in [('Database/o11.json',old), ('Database/cases6.json',modern),
                          ('../validation/cad6.json',audit)]:
        (root/file).write_text(json.dumps(content,allow_nan=False,separators=(',',':')),encoding='utf8')


if __name__=='__main__':
    build(Path(sys.argv[1]))

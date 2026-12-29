"""Verify the local Studio 6 delivery. Only --write updates the manifest."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'pcCaseAirflow'
MANIFEST = ROOT / 'Airflow_Studio_6_SHA256.txt'


def files():
    paths = [ROOT / name for name in (
        'AirflowStudio.exe', 'pc_airflow_studio.html', 'O11D_RTX4090_Studio6.json',
        'Airflow_Studio_6.md', 'Airflow_Studio_6_O11D.pdf', 'Airflow_Studio_6_O11D.png',
        'Airflow_Studio_6_Dogrulama.pdf', 'Airflow_Studio_6_Kasalar.jpg',
        'Airflow_Studio_6_Ekran_Kartlari.jpg', 'Airflow_Studio_6_Kasa_Detaylari.jpg',
        'Airflow_Studio_6_Marka_Model.csv', 'Airflow_Studio_6_Marka_Model.xlsx')]
    paths += [APP / 'pc_airflow_studio.html', APP / 'README.md']
    paths += [p for p in APP.iterdir() if p.suffix in {'.py', '.sh'}]
    paths += list((APP/'tests').glob('*.py'))
    for folder in (ROOT/'Airflow_Studio_6_Profiller', APP/'validation', APP/'studio', APP/'config'):
        for path in folder.rglob('*'):
            if {'__pycache__', 'node_modules'} & set(path.relative_to(folder).parts):
                continue
            if path.is_file():
                paths.append(path)
    return sorted(paths, key=lambda p:p.relative_to(ROOT).as_posix())


def verify_set():
    page = (ROOT/'pc_airflow_studio.html').read_bytes()
    if not page or page != (APP/'pc_airflow_studio.html').read_bytes() or page not in (ROOT/'AirflowStudio.exe').read_bytes():
        raise ValueError('HTML and desktop build do not match')
    profiles = ROOT/'Airflow_Studio_6_Profiller'
    keys = {p.stem for p in profiles.glob('*.json')}
    cases = json.loads((APP/'validation'/'series6.json').read_bytes())
    if len(keys)!=14 or keys!={c['key'] for c in cases} or keys!={p.stem for p in (profiles/'4K').glob('*.png')}:
        raise ValueError('Missing profile, 4K render or simulation')
    for key in keys:
        profile = json.loads((profiles/(key+'.json')).read_bytes())
        if profile['version']!=6:
            raise ValueError('Profile version: '+key)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write', action='store_true')
    args=parser.parse_args()
    verify_set()
    entries=[]
    for p in files():
        digest=hashlib.sha256(p.read_bytes()).hexdigest()
        entries.append(f'{digest}  {p.relative_to(ROOT).as_posix()}\n')
    if args.write:
        MANIFEST.write_bytes(''.join(entries).encode('utf8'))
    else:
        expected=MANIFEST.read_text(encoding='utf8').splitlines(keepends=True)
        if entries!=expected:
            changed=sorted({row[66:].strip() for row in set(expected)^set(entries)})
            raise SystemExit('Manifest mismatch: '+', '.join(changed))
    print(f'{len(entries)} SHA-256 records; HTML and embedded EXE payload match')


if __name__=='__main__':
    main()

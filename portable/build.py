"""Assemble the portable edition without mutating the archived source tree."""
import argparse
import json
import os
import sys
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'studio6'
APP = SOURCE / 'pcCaseAirflow'
GALLERY = ROOT / 'studio8' / 'gallery'
VERSION = json.loads((ROOT / 'portable/package.json').read_bytes())['version']
EXCLUDED = {'o11.json', 'cases6.json', 'curves6.json'}


def update(path, before, after):
    text = path.read_text('utf8')
    if text.count(before) != 1:
        raise ValueError(f'Check portable adaptation in {path.name}: {before[:55]}')
    path.write_text(text.replace(before, after), encoding='utf8')


def build(output, windows, test, capture_source=False):
    output.mkdir(parents=True, exist_ok=True)
    if any(output.iterdir()):
        raise SystemExit('Use an empty output directory')
    with tempfile.TemporaryDirectory() as temp:
        base = Path(temp)
        app = base / 'pcCaseAirflow'
        studio = app / 'studio'
        # Keep the complete 6.0 tree intact. V8 replaces only the changed paths.
        shutil.copytree(APP, app, ignore=shutil.ignore_patterns('__pycache__', 'pc_airflow_studio.html', 'AirflowStudio*.exe', 'runs'))
        shutil.copytree(ROOT / 'studio8' / 'pcCaseAirflow', app, dirs_exist_ok=True)
        shutil.copytree(GALLERY, studio / 'gallery')
        if capture_source:
            # Bootstrap product photos without bundling stale thumbnails in a release.
            (studio / 'gallery/showcase.json').write_text('[]', encoding='utf8')
        shutil.copy2(ROOT / 'studio8/profiles/flagship.json', base / 'flagship.json')
        for name in ['O11D_RTX4090.json','O11D_RTX4090_Studio6.json']:
            shutil.copy2(SOURCE / name, base / name)
        shutil.copytree(SOURCE / 'Airflow_Studio_6_Profiller', base / 'Airflow_Studio_6_Profiller', ignore=shutil.ignore_patterns('4K'))
        env = dict(os.environ, AIRFLOW_BUILD_DIR=str(base), AIRFLOW_VERSION=VERSION, PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1')
        if test:
            # Exercise the exact V8 inputs in addition to the historical fixtures.
            shutil.copytree(ROOT / 'studio8/profiles', base / 'profiles')
            subprocess.run(['npm.cmd' if os.name == 'nt' else 'npm', 'test'], cwd=studio, env=env, check=True)
            subprocess.run([sys.executable, '-m', 'unittest', 'discover', '-s', 'tests'], cwd=app, env=env, check=True)
        for filename in EXCLUDED:
            (studio / 'Database' / filename).unlink()
        shutil.copy2(ROOT / 'studio8/profiles/o11d.json', base / 'O11D_RTX4090.json')
        for filename in EXCLUDED:
            assert not (studio / 'Database' / filename).exists()
        cad = studio / 'cad.js'
        text = cad.read_text('utf8')
        for line in text.splitlines():
            if 'Database/' in line:
                text = text.replace(line, '')
        cad.write_text(text[:text.index('const bytes=')] + 'export function enclosureCAD(){return [];}\n' +
                       text[text.index('// Transform triangles'):], encoding='utf8')
        update(studio / 'view.js', 'const cad=product.step&&detail>0,', 'const cad=false,')
        update(studio / 'twin-settings.js', "import curves from './Database/curves6.json' with {type:'json'};", 'const curves={};')
        ui = studio / 'twin-ui.js'
        update(ui, '127.0.0.1:17848', '127.0.0.1:17849')
        update(ui, "['Tahmini','ARCTIC CFD','Cybenetics + ARCTIC']", "['Tahmini · Portable']")
        update(ui, "if(e?.data===curves['p12-max'])", "if(e && e.data===curves['p12-max'])")
        update(ui, 'Güncel STEP montajları', 'Portable · Temsilî kasa modelleri')
        update(ui, 'Orta ve yüksek ayrıntıda üretici kabuğu gösterilir.', 'Kasa dış yüzeyleri basitleştirilmiştir. STEP yüzeyleri dahil değildir.')
        library = studio / 'library-ui.js'
        update(library, "${m.step?' Orta ve yüksek ayrıntıda sadeleştirilmiş STEP.':''}", '')
        update(library, 'Orta/yüksek ayrıntıda sadeleştirilmiş CAD.', 'Portable sürümüne STEP yüzeyleri dahil değildir.')
        update(library, 'A: sadeleştirilmiş üretici CAD modeli', 'A: üretici CAD kaynağı (Portable yalnızca yaklaşık geometri gösterir)')
        update(studio / 'engineering-ui.js', 'CAD sadeleştirildi.',
               'Portable sürümünde STEP yüzeyleri yoktur.')
        old = next(x for x in ui.read_text('utf8').splitlines() if 'Cybenetics yalnız' in x)
        update(ui, old, "          `<p>Portable: yerel eğri önceliklidir. Diğer fanlar için tahmini eğri kullanılır.</p>`+")
        launcher = studio / 'Desktop.cs'
        launcher.write_text(launcher.read_text('utf8').replace('17848','17849'), encoding='utf8')
        script = studio / 'build.mjs'
        source = script.read_text('utf8')
        update(script, source[source.index("  '\\nLIAN LI:"):source.index("  '\\nMarcos Ponce")],
               "  '\\nPortable edition: simplified cases and estimated fan curves. No vendor STEP surfaces or fan tables.' +\n")
        subprocess.run(['node', 'gallery/prepare.mjs', ROOT / 'studio8/profiles', VERSION],
                       cwd=studio, env=env, check=True)
        subprocess.run(['node', 'build.mjs'], cwd=studio, env=env, check=True)
        shutil.copy2(base / 'Start.html', output)
        html = base / 'pc_airflow_studio.html'
        data = html.read_bytes()
        if not 1_000_000 < len(data) < 12_000_000 or b'Portable' not in data or VERSION.encode() not in data:
            raise ValueError('Unexpected portable build')
        shutil.copy2(html, output / 'PoyrazFlow.html')
        if windows:
            subprocess.run(['pwsh', '-NoProfile', '-File', 'desktop.ps1'], cwd=studio, env=env, check=True)
            exe = base / 'PoyrazFlow.exe'
            if data not in exe.read_bytes():
                raise ValueError('Desktop payload mismatch')
            shutil.copy2(exe, output)
    profiles = output / 'profiles'
    profiles.mkdir()
    for file in sorted((ROOT / 'studio8/profiles').glob('*.json')):
        profile = json.loads(file.read_bytes())
        if profile['version'] != 8 or profile.get('parts'):
            raise ValueError(file)
        shutil.copy2(file, profiles)
    for file in ['LICENSE', 'NOTICE.md']:
        shutil.copy2(ROOT / file, output)
    shutil.copy2(ROOT / 'portable' / 'README.md', output)
    print(f'{len(data):,} bytes HTML, {len(list(profiles.glob("*.json")))} profiles, Windows={windows}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('output', type=Path)
    parser.add_argument('--windows', action='store_true')
    parser.add_argument('--test', action='store_true')
    parser.add_argument('--capture-source', action='store_true', help='Temporary editor for generating the new gallery images')
    args = parser.parse_args()
    build(args.output.resolve(), args.windows, args.test, args.capture_source)

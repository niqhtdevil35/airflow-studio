"""Import a Studio export as a fresh layout. No solver is started without --run."""
import argparse
from datetime import datetime
import json
import math
from pathlib import Path
import subprocess

from configure_pc import load_config, save_config
from scripts.model import validate_layout

ROOT = Path(__file__).resolve().parent


def prepare(data, cfg):
    if data['version'] != 2 or data['studio']['case'] != 'standard_mid_tower':
        raise ValueError('Standart Mid-Tower için Studio CFD dosyası (şema 2) gerekli.')
    studio = data['studio']
    defaults = json.loads((ROOT / 'config/studio_defaults.json').read_text(encoding='utf-8'))
    models = [studio.get('gpu'), studio.get('cooler'), *(f.get('model') for f in studio.get('fans', {}).values())]
    if (studio.get('pull') is not None or any(k in studio for k in ('mesh','calibration','board','psu','ram','tuning','mounts'))
            or any(str(k).startswith(('local_', 'v4_')) for k in models)
            or studio.get('design', defaults) != defaults):
        raise ValueError('Özel geometri, ortam ve kalibrasyon standart CFD ağıyla kullanılamaz.')
    raw = data['layout']
    layout = {k: raw[k] for k in ('geometry', 'intake', 'exhaust', 'fanFlows_m3_s')}
    if not all(isinstance(layout[k], list) for k in ('intake', 'exhaust')):
        raise ValueError('Fan listeleri geçersiz.')
    fans = layout['intake'] + layout['exhaust']
    if not isinstance(layout['fanFlows_m3_s'], dict) or set(fans) != set(layout['fanFlows_m3_s']):
        raise ValueError('Her aktif fan için tek bir debi gerekli.')
    for q in layout['fanFlows_m3_s'].values():
        if type(q) not in (int, float) or not 0 < q <= .25:
            raise ValueError('Fan debisi aralık dışında.')
    bounds = {'cpuHeat_W': (0, 400), 'gpuHeat_W': (0, 700), 'gpuFlow_m3_s': (.001, .25),
              'roomTemperature_K': (283.15, 313.15), 'cpu_Rth': (.001, 2), 'gpu_Rth': (.001, 2),
              'cooler_rpm': (100, 6000)}
    for key, (lo, hi) in bounds.items():
        v = raw[key]
        if type(v) not in (int, float) or not math.isfinite(v) or not lo <= v <= hi:
            raise ValueError(f'Geçersiz değer: {key}')
        layout[key] = v
    if layout['geometry'] in ('pump', 'aio'):
        rad = raw['radiator']
        front = rad['position'] == 'front'
        expected = {'front_high', 'front_mid', 'front_low'} if front else {'top_front', 'top_rear'}
        if layout['geometry'] == 'aio':
            expected.add('top_mid')
        if set(rad['fans']) != expected:
            raise ValueError('Radyatör ile hesaplama ağı uyuşmuyor.')
        layout['radiator'] = {k: rad[k] for k in ('position', 'fans')}
    name = datetime.now().strftime('studio_%Y%m%d_%H%M%S_%f')
    if name in cfg['layouts'] or (ROOT / 'runs' / name).exists():
        raise ValueError('Çalışma zaten mevcut.')
    cfg['layouts'][name] = layout
    validate_layout(cfg, name)
    return name


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('file', type=Path)
    p.add_argument('--run', action='store_true')
    p.add_argument('--check', action='store_true', help='Validate without writing')
    args = p.parse_args()
    cfg = load_config()
    try:
        name = prepare(json.loads(args.file.read_text(encoding='utf-8-sig')), cfg)
    except (OSError, ValueError, TypeError, KeyError, OverflowError) as e:
        p.error(f'CFD dosyası okunamadı: {e}')
    print('Düzen:', name, flush=True)
    if args.check:
        return
    cmd = ['wsl.exe', '-u', 'root', '-e', 'bash', './run_wsl.sh']
    if args.run:
        subprocess.run(['wsl.exe', '-e', 'bash', './run_wsl.sh', '--check'], cwd=ROOT, check=True)
    save_config(cfg)
    if args.run:
        subprocess.run(cmd + [name], cwd=ROOT, check=True)
        print('Raporlar:', ROOT / 'results')


if __name__ == '__main__':
    try:
        main()
    except (OSError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f'Çalışma başlatılamadı veya yarıda kaldı. WSL ve OpenFOAM kayıtlarını inceleyin. {exc}')

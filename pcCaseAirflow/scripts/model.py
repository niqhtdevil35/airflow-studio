"""Shared layout conventions for OpenFOAM case generation and reports."""
import math
import re


def validate_name(name):
    if not re.fullmatch(r'[a-zA-Z0-9_][a-zA-Z0-9_-]*', name) or name.endswith(('_dust', '_dust_asT', '_dust_upwind')):
        raise ValueError('Geçersiz düzen adı. Harf, rakam, alt çizgi ve tire kullanın; toz çalışması ekleri ayrılmıştır.')


def fan_flow(cfg, layout, fan):
    for source in (layout, cfg):
        flows = source.get('fanFlows_m3_s', {})
        if fan in flows:
            return float(flows[fan])
    large = fan.startswith('top_') and layout.get('geometry') != 'aio'
    return float(cfg['fan140Flow_m3_s' if large else 'fan120Flow_m3_s'])


def radiator_flow(cfg, layout):
    return sum(fan_flow(cfg, layout, fan) for fan in layout['radiator']['fans'])


def validate_layout(cfg, name):
    validate_name(name)
    la = cfg['layouts'][name]
    geom = la.get('geometry', '')
    if geom not in ('', 'viewer', 'pump', 'aio'):
        raise ValueError(f'Bilinmeyen geometri: {geom}')
    available = {'front_low', 'front_mid', 'front_high', 'top_front', 'top_rear', 'rear'}
    if geom in ('viewer', 'aio'):
        available.update(('bottom_front', 'bottom_rear'))
    if geom == 'aio':
        available.add('top_mid')
    fans = la['intake'] + la['exhaust']
    if set(fans) - available or len(set(fans)) != len(fans):
        raise ValueError(f'{name}: geometrinin desteklemediği veya yinelenen fan: {fans}')
    if geom in ('aio', 'pump'):
        rad = la.get('radiator', {})
        front = rad.get('position', 'top') == 'front'
        group = la['intake'] if front else la['exhaust']
        positions = rad.get('fans', [])
        if (rad.get('position', 'top') not in ('front', 'top') or not positions
                or len(set(positions)) != len(positions)
                or any(f not in group or not f.startswith('front_' if front else 'top_') for f in positions)):
            raise ValueError(f'{name}: radyatör fanları ve akış yönleri uyumsuz.')
    ranks = cfg['mpiRanksPerLayout']
    if type(ranks) is not int or ranks < 2:
        raise ValueError('Paralel çalıştırma için en az 2 MPI işlemi gerekli.')
    for key in ('cpuHeat_W', 'gpuHeat_W', 'roomTemperature_K', 'gpuFlow_m3_s', 'cpuFlow_m3_s'):
        value = float(la.get(key, cfg[key]))
        if not math.isfinite(value) or value < 0 or (not key.endswith('Heat_W') and value == 0):
            raise ValueError(f'Geçersiz değer: {key}')
    for fan in fans:
        flow = fan_flow(cfg, la, fan)
        if not math.isfinite(flow) or flow <= 0:
            raise ValueError(f'Geçersiz fan debisi: {fan}')

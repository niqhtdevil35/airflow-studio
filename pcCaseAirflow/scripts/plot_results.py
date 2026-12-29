#!/usr/bin/env python3
import sys
from pathlib import Path
import pandas as pd, matplotlib.pyplot as plt

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

R = Path(__file__).resolve().parents[1]
out = R / 'results'

DEFAULT_COLORS = {
    'positive': '#2b6cb0',
    'negative': '#c53030',
    'even': '#2f855a',
    'viewer': '#b7791f',
    'twoInTwoOut': '#6b46c1',
    'custom_personal': '#0d9488',
}
EXTRA_PALETTE = ['#0d9488', '#ea580c', '#e11d48', '#8b5cf6', '#06b6d4', '#84cc16', '#f59e0b', '#ec4899', '#14b8a6']

# Discover all solved history files in results/
history_files = sorted(out.glob('*_history.csv'))
colors = {}
palette_idx = 0
for hf in history_files:
    name = hf.name[:-len('_history.csv')]
    if name in DEFAULT_COLORS:
        colors[name] = DEFAULT_COLORS[name]
    else:
        colors[name] = EXTRA_PALETTE[palette_idx % len(EXTRA_PALETTE)]
        palette_idx += 1

if not colors:
    print("Henüz çizilecek *_history.csv dosyası bulunamadı.")
    raise SystemExit(0)

fig, ax = plt.subplots(3, 1, figsize=(10, 9), sharex=True)
for name, c in colors.items():
    d = pd.read_csv(out / f'{name}_history.csv')
    ax[0].plot(d.time, d.gpuRise_C, label=name, color=c, lw=1.2)
    ax[1].plot(d.time, d.cpuRise_C, color=c, lw=1.2)
    ax[2].plot(d.time, d.casePressure_Pa, color=c, lw=1.2)

windows = set()
if (out / 'summary.csv').exists():
    for row in pd.read_csv(out / 'summary.csv').itertuples():
        if row.layout in colors and isinstance(getattr(row, 'window_s', None), str):
            windows.add(tuple(map(float, row.window_s.split('-'))))
for a in ax:
    if len(windows) == 1:
        a.axvspan(*next(iter(windows)), color='0.8', alpha=0.3)
    a.grid(alpha=0.25)

ax[0].set_ylabel('GPU intake rise (°C)')
ax[1].set_ylabel('CPU intake rise (°C)')
ax[2].set_ylabel('Mean gauge p (Pa)')
ax[2].set_xlabel('Time after switch-on (s)')
ax[0].legend(ncol=min(len(colors), 4))
fig.tight_layout()
fig.savefig(out / 'histories.png', dpi=180)
plt.close(fig)

if (out / 'summary.csv').exists():
    summary_df = pd.read_csv(out / 'summary.csv').set_index('layout')
    valid_layouts = [x for x in summary_df.index if x in colors]
    if valid_layouts:
        s = summary_df.loc[valid_layouts]
        fig, ax = plt.subplots(1, 3, figsize=(11, 4))
        cs = [colors[x] for x in s.index]
        ax[0].bar(s.index, s.gpu_rise_C, color=cs)
        ax[0].set_ylabel('GPU intake above room (°C)')
        ax[1].bar(s.index, s.case_pressure_Pa, color=cs)
        ax[1].axhline(0, color='k', lw=0.8)
        ax[1].set_ylabel('Mean gauge pressure (Pa)')
        ax[2].bar(s.index, s.dust_unfiltered_percent, color=cs)
        ax[2].set_ylabel('Unfiltered share of entering air (%)')
        for a in ax:
            a.grid(axis='y', alpha=0.25)
            a.tick_params(axis='x', rotation=20)
        fig.tight_layout()
        fig.savefig(out / 'comparison.png', dpi=180)
        plt.close(fig)

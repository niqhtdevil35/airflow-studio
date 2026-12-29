#!/usr/bin/env python3
"""The aio layouts' settled statistics and heat budget -> results/aio_summary.csv, and where
across the case's depth each filter mesh passes air at 8 s -> results/aio_vent_depth.csv; the
radiator layouts' settled statistics and heat budget -> results/aio_radiator_summary.csv.

For each of runs/aioFrontIn, runs/aioFrontBottomIn, runs/aioRadiatorFront and
runs/aioRadiatorTop that has been solved, over the settled window (6-8 s), from the monitors
make_case.py writes for these layouts:

- the air entering the card (gpuIntake) and the radiator (radiatorBoundaryTemperature, its
  fans' flow-weighted air), as rises above the room, over the window, over each half of it,
  and its standard deviation. A radiator on the front intakes breathes room air: their faces
  carry the air after the radiator, so its rise, 150 W over their flow, is taken off again;
- the case's mean gauge pressure;
- each panel opening's one-way flows, in and out separately, from sum(phi) and sumMag(phi);
- the heat carried out through every fan and opening, rho cp sum(phi (T - T_room)), outward
  positive, and their sum, which should be the card's 300 W: the radiator is outside the air
  volume, so the CPU's 150 W either never enters the case air (on exhausts) or enters through
  the front fans and leaves again (on intakes).

Means over the window are taken on a 2 ms grid, the 0.02 s records interpolated linearly.

Then, for the aio layouts, from the 8 s fields (the only full fields written after the start),
each filter mesh's flow split into 30 mm bands across the case's depth (z), out and in
separately. The card-middle section is at z = 0.082 m and the fan column (120 mm fans centred
at z = 0.105 m) spans z 0.045-0.165 m, so this shows how much of each mesh's flow passes beside
the fans, off the section. Needs PyVista with its OpenFOAM reader.

    python3 scripts/summarize_aio.py [--runs runs]
"""
import argparse
import json
import os
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd
from model import radiator_flow

R = Path(__file__).resolve().parents[1]
C = json.loads((R / "config/model.json").read_text())
# The aio layouts (their own mesh) and the radiator layouts (the pump mesh), each to its own file.
GROUPS = {"aio": "aio_summary.csv", "pump": "aio_radiator_summary.csv"}
REQUIRED = os.getenv('AIRFLOW_REQUIRED_LAYOUT')
LAYOUTS = [x for x in C['layouts'] if not REQUIRED or x == REQUIRED]
T_ROOM, RHO, CP = C["roomTemperature_K"], C["rhoReference_kg_m3"], C["cp_J_kgK"]
LO, HI = C["settledWindow_s"]
OPENINGS = ("vent_front", "vent_top", "vent_slots")
FANS = ("fan_front_low", "fan_front_mid", "fan_front_high", "fan_rear", "fan_top_front",
        "fan_top_mid", "fan_top_rear", "fan_bottom_front", "fan_bottom_rear")


def read_monitor(run, name, lo, hi):
    d = Path(run) / "postProcessing" / name
    f = next(d.glob("*/*FieldValue.dat"), None)
    if not f:
        raise FileNotFoundError(d)
    data = np.loadtxt(f, comments="#", ndmin=2)
    if len(data) < 2 or data[0, 0] > lo or data[-1, 0] < hi or not np.isfinite(data).all():
        raise ValueError(f'{name}: {lo:g}–{hi:g} s ölçümleri eksik')
    return data


def window(t, v, lo, hi):
    """Mean over [lo, hi] of a record sampled every 0.02 s, on a 2 ms grid."""
    tg = np.arange(lo, hi + 1e-9, 0.002)
    return float(np.interp(tg, t, v).mean())


def front_radiator_rise(layout, cfg=C):
    """K the radiator adds to the room air its fans bring in, if it is on intakes, else 0."""
    la = cfg['layouts'][layout]
    rad = la.get('radiator', {})
    if rad.get("position") != "front":
        return 0.0
    return la.get('cpuHeat_W', cfg['cpuHeat_W']) / (cfg['rhoReference_kg_m3'] * cfg['cp_J_kgK'] * radiator_flow(cfg, la))


def settled(run, layout, cfg=C):
    la = cfg['layouts'][layout]
    LO, HI = cfg['settledWindow_s']
    T_ROOM = la.get('roomTemperature_K', cfg['roomTemperature_K'])
    RHO, CP = cfg['rhoReference_kg_m3'], cfg['cp_J_kgK']
    def record(run, name):
        return read_monitor(run, name, LO, HI)
    row = {}
    for part, rec in (("card", "gpuIntake"), ("radiator", "radiatorBoundaryTemperature")):
        g = record(run, rec)
        t, rise = g[:, 0], g[:, 1] - T_ROOM
        if part == "radiator":
            rise = rise - front_radiator_rise(layout, cfg)
        row[f"{part}_intake_rise_K"] = round(window(t, rise, LO, HI), 3) + 0.0   # no -0.0
        row[f"{part}_intake_rise_first_half_K"] = round(window(t, rise, LO, (LO + HI) / 2), 3)
        row[f"{part}_intake_rise_second_half_K"] = round(window(t, rise, (LO + HI) / 2, HI), 3)
        row[f"{part}_intake_rise_std_K"] = round(float(rise[(t >= LO) & (t <= HI)].std()), 3)
        row[f"{part}_intake_C"] = round(window(t, rise, LO, HI) + T_ROOM - 273.15, 2)
    p = record(run, "casePressure")
    # the record is kinematic (volAverage(p), m2/s2); times rho for Pa
    row["case_gauge_pressure_Pa"] = round(RHO * window(p[:, 0], p[:, 1], LO, HI), 4)
    for o in OPENINGS:
        net, mag = record(run, f"{o}_net"), record(run, f"{o}_absolute")
        t = net[:, 0]
        row[f"{o}_in_L_s"] = round(1000 * window(t, 0.5 * (mag[:, 1] - net[:, 1]), LO, HI), 2)
        row[f"{o}_out_L_s"] = round(1000 * window(t, 0.5 * (mag[:, 1] + net[:, 1]), LO, HI), 2)
    heat = {}
    for n in FANS + OPENINGS:
        if not (Path(run) / "postProcessing" / f"heatFlow_{n}").exists():
            continue        # the bottom fans in aioFrontIn are walls
        q, qt = record(run, f"heatFlow_{n}"), record(run, f"heatPhiT_{n}")
        heat[n] = round(window(q[:, 0], RHO * CP * (qt[:, 1] - T_ROOM * q[:, 1]), LO, HI), 2)
    for n in FANS + OPENINGS:
        row[f"{n}_heat_out_W"] = heat.get(n, np.nan)
    row["heat_out_net_W"] = round(sum(heat.values()), 2)

    # Hardware & Thermal metrics
    gpu_heat = float(la.get('gpuHeat_W', cfg['gpuHeat_W']))
    cpu_heat = float(la.get('cpuHeat_W', cfg['cpuHeat_W']))
    gpu_flow = float(la.get('gpuFlow_m3_s', cfg['gpuFlow_m3_s']))
    rad_flow = radiator_flow(cfg, la)
    gpu_rth = float(la.get('gpu_Rth', 0.065))
    aio_rth = float(la.get('cpu_Rth', 0.085))
    cooler_rpm = float(la.get('cooler_rpm', 2000.0))

    gpu_air_in = row["card_intake_C"]
    gpu_air_out = round(gpu_air_in + gpu_heat / (RHO * CP * gpu_flow), 2)
    gpu_core = round(gpu_air_in + (gpu_heat * gpu_rth * ((0.040 / gpu_flow) ** 0.45)), 2)
    gpu_hotspot = round(gpu_core + (gpu_heat * 0.022), 2)

    rad_air_in = row["radiator_intake_C"]
    rad_air_out = round(rad_air_in + cpu_heat / (RHO * CP * rad_flow), 2)
    coolant = round(rad_air_in + cpu_heat / (18.5 * ((rad_flow / 0.0495) ** 0.75)), 2)
    cpu_core = round(coolant + (cpu_heat * aio_rth * ((2000.0 / cooler_rpm) ** 0.35)), 2)

    row["gpu_air_in_C"] = gpu_air_in
    row["gpu_air_out_C"] = gpu_air_out
    row["gpu_core_C"] = gpu_core
    row["gpu_hotspot_C"] = gpu_hotspot
    row["radiator_air_in_C"] = rad_air_in
    row["radiator_air_out_C"] = rad_air_out
    row["coolant_temp_C"] = coolant
    row["cpu_core_C"] = cpu_core

    return row


def vent_depth(run, time=8):
    """Each mesh patch's flow at `time`, split into 30 mm bands of z, in L/s."""
    import pyvista as pv
    tmp = Path(tempfile.mkdtemp(prefix="aio_depth_"))
    for d in ("constant", "system", str(time)):
        os.symlink(Path(run).resolve() / d, tmp / d)
    (tmp / "c.foam").touch()
    r = pv.OpenFOAMReader(str(tmp / "c.foam"))
    r.disable_all_point_arrays()
    r.enable_all_patch_arrays()
    r.disable_patch_array("internalMesh")
    r.disable_all_cell_arrays()
    r.enable_cell_array("U")
    r.set_active_time_value(float(time))
    b = r.read()["boundary"]
    rows = []
    for v in OPENINGS:
        s = b[v].extract_surface(algorithm="dataset_surface").compute_normals(
            cell_normals=True, point_normals=False, auto_orient_normals=False,
            consistent_normals=False, split_vertices=False)
        A = s.compute_cell_sizes(length=False, volume=False)["Area"]
        q = np.einsum("ij,ij->i", s.cell_data["U"], s.cell_data["Normals"]) * A
        z = s.cell_centers().points[:, 2]
        rows.append(dict(opening=v, z_from_m="all", z_to_m="all",
                         out_L_s=round(1000 * float(q[q > 0].sum()), 2),
                         in_L_s=round(-1000 * float(q[q < 0].sum()), 2)))
        for z0 in np.arange(0.0, 0.21, 0.03):
            m = (z >= z0) & (z < z0 + 0.03)
            if m.any():
                rows.append(dict(opening=v, z_from_m=f"{z0:.2f}", z_to_m=f"{z0 + 0.03:.2f}",
                                 out_L_s=round(1000 * float(q[m & (q > 0)].sum()), 2),
                                 in_L_s=round(-1000 * float(q[m & (q < 0)].sum()), 2)))
    for p in tmp.iterdir():
        p.unlink()
    tmp.rmdir()
    return rows


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--runs", default=str(R / "runs"))
    a = p.parse_args()
    rows, depth = {g: [] for g in GROUPS}, []
    for L in LAYOUTS:
        run = Path(a.runs) / L
        if not (run / "postProcessing").is_dir():
            continue
        snapshot = run / 'model.json'
        cfg = json.loads(snapshot.read_text()) if snapshot.exists() else C
        g = cfg['layouts'][L].get('geometry')
        if g not in GROUPS: continue
        lo, hi = cfg['settledWindow_s']
        try:
            rows[g].append(dict(layout=L, window_s=f"{lo:g}-{hi:g}", **settled(run, L, cfg)))
        except (FileNotFoundError, ValueError) as exc:
            print(f'{L}: atlandı: {exc}')
            continue
        end = f"{cfg['endTime_s']:g}"
        if g == "aio" and (run / end).is_dir():
            depth += [dict(layout=L, **r) for r in vent_depth(run, end)]
    if REQUIRED and not any(rows.values()):
        raise SystemExit(f'{REQUIRED}: AIO raporu üretilemedi.')
    (R / "results").mkdir(exist_ok=True)
    for g, name in GROUPS.items():
        if rows[g]:
            s = pd.DataFrame(rows[g]).dropna(axis=1, how="all")   # fans a mesh lacks
            merge_results(name, s)
            print(s.T.to_string())
    if depth:
        merge_results('aio_vent_depth.csv', pd.DataFrame(depth))
        print(pd.DataFrame(depth).to_string(index=False))


def merge_results(name, rows):
    path = R / 'results' / name
    if path.exists():
        old = pd.read_csv(path)
        rows = pd.concat([old[~old.layout.isin(rows.layout)], rows], ignore_index=True)
    rows.to_csv(path, index=False)


if __name__ == "__main__":
    main()

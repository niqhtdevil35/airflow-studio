#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Kişisel PC Kasa Konfigürasyon ve Yönetim Aracı (Gelişmiş Donanım & RPM/CFM Motoru)
OpenFOAM CFD pcCaseAirflow simülasyonu için model.json dosyasını yapılandırır.
"""

import argparse
import json
import math
import sys
from pathlib import Path
from scripts.model import validate_layout, validate_name, radiator_flow

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "config" / "model.json"

# ==============================================================================
# 1. HAZIR DONANIM VE FAN VERİTABANI
# ==============================================================================

FAN_DATABASE = {
    "standard_120": {"name": "Standart 120mm Fan", "size": 120, "max_cfm": 50.0, "max_rpm": 1500},
    "standard_140": {"name": "Standart 140mm Fan", "size": 140, "max_cfm": 65.0, "max_rpm": 1400},
    "nzxt_f120_core": {"name": "NZXT F120 RGB Core", "size": 120, "max_cfm": 78.86, "max_rpm": 1800},
    "asus_rog_ryujin_120": {"name": "ASUS ROG Ryujin ARGB 120mm", "size": 120, "max_cfm": 70.07, "max_rpm": 2200},
    "noctua_nf_a12x25": {"name": "Noctua NF-A12x25 PWM", "size": 120, "max_cfm": 60.10, "max_rpm": 2000},
    "lian_li_p28": {"name": "Lian Li Uni Fan P28", "size": 120, "max_cfm": 92.00, "max_rpm": 2600},
    "arctic_p12": {"name": "Arctic P12 PWM PST", "size": 120, "max_cfm": 56.30, "max_rpm": 1800},
    "arctic_p14": {"name": "Arctic P14 PWM PST", "size": 140, "max_cfm": 72.80, "max_rpm": 1700},
}

COOLER_DATABASE = {
    "viewer_reversed": {"name": "Ters Kule + Alt Fan", "type": "viewer", "default_rpm": 1500, "r_th": 0.120},
    "asus_rog_ryujin_360": {
        "name": "ASUS ROG Ryujin III 360 ARGB",
        "type": "aio",
        "default_pos": "top",
        "radiator_size": 360,
        "fan_count": 3,
        "fan_model": "asus_rog_ryujin_120",
        "default_rpm": 2200,
        "r_th": 0.085,
    },
    "arctic_liquid_freezer_360": {
        "name": "Arctic Liquid Freezer III 360",
        "type": "aio",
        "default_pos": "top",
        "radiator_size": 360,
        "fan_count": 3,
        "fan_model": "arctic_p12",
        "default_rpm": 1800,
        "r_th": 0.082,
    },
    "arctic_liquid_freezer_280": {
        "name": "Arctic Liquid Freezer III 280",
        "type": "aio",
        "default_pos": "top",
        "radiator_size": 280,
        "fan_count": 2,
        "fan_model": "arctic_p14",
        "default_rpm": 1700,
        "r_th": 0.084,
    },
    "enermax_ets_t50": {
        "name": "Enermax ETS-T50 AXE ARGB (Kule)",
        "type": "air",
        "fan_count": 1,
        "fan_model": "standard_120",
        "default_rpm": 1600,
        "r_th": 0.145,
    },
    "peerless_assassin_120": {
        "name": "Thermalright Peerless Assassin 120 SE (Çift Kule)",
        "type": "air",
        "fan_count": 2,
        "fan_model": "standard_120",
        "default_rpm": 1550,
        "r_th": 0.115,
    },
    "noctua_nh_d15": {
        "name": "Noctua NH-D15 (Çift Kule)",
        "type": "air",
        "fan_count": 2,
        "fan_model": "standard_140",
        "default_rpm": 1500,
        "r_th": 0.110,
    },
}

CPU_DATABASE = {
    "custom_cpu": {"name": "Özel CPU", "game_watts": 120.0, "tdp_watts": 120.0, "tj_max": "?"},
    "ryzen_7_9800x3d": {"name": "AMD Ryzen 7 9800X3D", "game_watts": 85.0, "tdp_watts": 120.0, "tj_max": 95},
    "ryzen_5_7600": {"name": "AMD Ryzen 5 7600", "game_watts": 65.0, "tdp_watts": 105.0, "tj_max": 95},
    "intel_i9_14900k": {"name": "Intel Core i9-14900K", "game_watts": 140.0, "tdp_watts": 253.0, "tj_max": 100},
    "intel_i9_14900hx": {"name": "Intel Core i9-14900HX", "game_watts": 115.0, "tdp_watts": 175.0, "tj_max": 100},
}

GPU_DATABASE = {
    "custom_gpu": {"name": "Özel GPU", "game_watts": 300.0, "tdp_watts": 300.0, "flow": 0.040, "r_th": 0.065},
    "rtx_5090": {"name": "NVIDIA GeForce RTX 5090", "game_watts": 450.0, "tdp_watts": 575.0, "flow": 0.055, "r_th": 0.042},
    "rtx_4080_super": {"name": "NVIDIA GeForce RTX 4080 Super", "game_watts": 250.0, "tdp_watts": 300.0, "flow": 0.040, "r_th": 0.065},
    "rtx_4070_ti": {"name": "NVIDIA GeForce RTX 4070 Ti", "game_watts": 220.0, "tdp_watts": 285.0, "flow": 0.038, "r_th": 0.068},
    "rx_vega_64": {"name": "AMD Radeon RX Vega 64", "game_watts": 190.0, "tdp_watts": 260.0, "flow": 0.032, "r_th": 0.085},
    "rtx_4090": {"name": "NVIDIA GeForce RTX 4090", "game_watts": 380.0, "tdp_watts": 450.0, "flow": 0.048, "r_th": 0.048},
    "rtx_4070": {"name": "NVIDIA GeForce RTX 4070", "game_watts": 160.0, "tdp_watts": 200.0, "flow": 0.035, "r_th": 0.080},
}

CASE_DATABASE = {
    "antec_flux_pro": {"name": "Antec Flux Pro", "depth": 530, "height": 545, "width": 245},
    "lian_li_lancool_207": {"name": "Lian Li Lancool 207", "depth": 455, "height": 455, "width": 219},
    "lian_li_a3_matx": {"name": "Lian Li A3-mATX", "depth": 443, "height": 321, "width": 194},
    "jonsbo_z20": {"name": "Jonsbo Z20", "depth": 370, "height": 295, "width": 186},
    "standard_mid_tower": {"name": "Standart Mid-Tower", "depth": 440, "height": 460, "width": 210},
}

# ==============================================================================
# 2. FAN VE AKIŞ HESAPLAMA MOTORU
# ==============================================================================

CFM_TO_M3S = 0.00047194745
FILTER_EFFICIENCY = 0.70  # Filtre ve ızgara direnci sonrası efektif verim çarpanı

def calc_fan_flow(fan_model_key="standard_120", rpm=None, custom_cfm=None, custom_size=None):
    """
    Fan modeli, RPM ve serbest CFM değerinden efektif m3/s debisini hesaplar.
    """
    finfo = FAN_DATABASE.get(fan_model_key, FAN_DATABASE["standard_120"]).copy()
    if custom_cfm is not None:
        finfo["max_cfm"] = float(custom_cfm)
    if custom_size is not None:
        finfo["size"] = int(custom_size)

    max_rpm = finfo["max_rpm"]
    max_cfm = finfo["max_cfm"]
    cur_rpm = float(rpm) if rpm is not None else float(max_rpm)
    if not math.isfinite(cur_rpm) or not 0 <= cur_rpm <= 3500:
        raise ValueError('Fan hızı 0–3500 RPM aralığında olmalı.')

    # Anlık CFM = Max_CFM * (RPM / Max_RPM)
    inst_cfm = max_cfm * (cur_rpm / max_rpm) if max_rpm > 0 else 0.0
    # Efektif m3/s = Anlık_CFM * 0.00047194745 * 0.70
    eff_m3s = inst_cfm * CFM_TO_M3S * FILTER_EFFICIENCY

    return {
        "model": finfo["name"],
        "size": finfo["size"],
        "rpm": cur_rpm,
        "inst_cfm": round(inst_cfm, 2),
        "eff_m3s": round(eff_m3s, 6),
        "eff_ls": round(eff_m3s * 1000.0, 2),
    }

# ==============================================================================
# 3. YAPILANDIRMA VE TERMAL HESAPLAYICI
# ==============================================================================

def load_config():
    if not MODEL_PATH.exists():
        sys.exit(f"Hata: {MODEL_PATH} dosyası bulunamadı!")
    with open(MODEL_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

def save_config(cfg):
    text = json.dumps(cfg, indent=2, ensure_ascii=False, allow_nan=False)
    tmp = MODEL_PATH.with_suffix('.json.tmp')
    tmp.write_text(text + '\n', encoding='utf-8')
    tmp.replace(MODEL_PATH)

def configure_full_pc(
    layout_name="custom_personal",
    case_key="standard_mid_tower",
    cpu_key="ryzen_5_7600",
    gpu_key="rtx_4080_super",
    cooler_key="peerless_assassin_120",
    cooler_mode=None,  # 'air', 'aio_top', 'aio_front', 'viewer'
    fan_model_key="standard_120",
    fan_rpm=1500,
    front_fans=3,
    top_fans=1,
    rear_fan="exhaust",
    bottom_fans=0,
    cpu_load_mode="tdp",  # 'game' or 'tdp'
    gpu_load_mode="tdp",
    manual_cpu_watts=None,
    manual_gpu_watts=None,
    room_temp_c=22.0,
    mpi_ranks=6,
):
    cfg = load_config()
    validate_name(layout_name)
    if front_fans not in range(4) or bottom_fans not in range(3) or top_fans not in range(4):
        raise ValueError('Fan sayısı sınırları: ön 0–3, alt 0–2, üst 0–3.')

    # Donanım parametreleri
    c_info = CPU_DATABASE.get(cpu_key, CPU_DATABASE["ryzen_5_7600"])
    g_info = GPU_DATABASE.get(gpu_key, GPU_DATABASE["rtx_4080_super"])
    clr_info = COOLER_DATABASE.get(cooler_key, COOLER_DATABASE["peerless_assassin_120"])
    case_info = CASE_DATABASE.get(case_key, CASE_DATABASE["standard_mid_tower"])

    # Güç (Watt)
    cpu_w = float(manual_cpu_watts) if manual_cpu_watts is not None else (c_info["tdp_watts"] if cpu_load_mode == "tdp" else c_info["game_watts"])
    gpu_w = float(manual_gpu_watts) if manual_gpu_watts is not None else (g_info["tdp_watts"] if gpu_load_mode == "tdp" else g_info["game_watts"])
    gpu_flow = float(g_info.get("flow", 0.040))

    # Soğutucu modu
    actual_mode = cooler_mode or ("aio_top" if clr_info["type"] == "aio" else clr_info['type'])
    if actual_mode.startswith('aio') != (clr_info['type'] == 'aio'):
        raise ValueError('Soğutucu türü ve montaj modu uyumsuz.')
    if actual_mode == 'aio_front' and clr_info['fan_count'] != 3:
        raise ValueError('Ön radyatör geometrisi yalnızca 360 mm destekliyor.')
    if actual_mode in ('air', 'aio_front') and top_fans > 2:
        raise ValueError('Bu geometride en fazla iki üst fan var.')
    if actual_mode == 'viewer':
        front_fans, bottom_fans, top_fans = 0, 2, 1
    elif actual_mode == 'aio_top':
        top_fans = clr_info['fan_count']
    elif actual_mode == 'aio_front':
        front_fans = 3
    if bottom_fans and actual_mode != 'viewer' and not (actual_mode == 'aio_top' and top_fans == 3):
        raise ValueError('Alt fanlar ters kule (viewer) ve üst 360 mm AIO geometrilerinde destekleniyor.')
    cooler_rpm = float(clr_info.get("default_rpm", 1500))

    # Fan Akışları Hesaplama
    case_fan_flow = calc_fan_flow(fan_model_key, rpm=fan_rpm)
    top_fan_model = clr_info['fan_model'] if actual_mode == 'aio_top' else 'standard_140'
    top_fan_rpm = cooler_rpm if actual_mode == 'aio_top' else fan_rpm
    top_fan_flow = calc_fan_flow(top_fan_model, rpm=top_fan_rpm)

    intakes = []
    exhausts = []
    fan_flows_dict = {}

    all_front = ["front_low", "front_mid", "front_high"]
    all_bottom = ["bottom_front", "bottom_rear"]
    all_top_140 = ["top_rear", "top_front"]
    all_top_120 = ["top_front", "top_mid", "top_rear"]

    layout_entry = {}

    if actual_mode == "viewer":
        layout_entry["geometry"] = "viewer"
        intakes = ["bottom_front", "bottom_rear", "rear", "top_rear"]
        exhausts = ["top_front"]
        for f in intakes:
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        for f in exhausts:
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
    elif actual_mode == "aio_top":
        layout_entry["geometry"] = "aio" if top_fans == 3 else "pump"
        rad_fans = all_top_120 if top_fans == 3 else ['top_front', 'top_rear']
        layout_entry["radiator"] = {
            "position": "top",
            "fans": rad_fans
        }
        for f in all_front[:min(front_fans, 3)]:
            intakes.append(f)
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        for f in all_bottom[:min(bottom_fans, 2)]:
            intakes.append(f)
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        if rear_fan == "exhaust":
            exhausts.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        elif rear_fan == "intake":
            intakes.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        for f in rad_fans:
            exhausts.append(f)
            fan_flows_dict[f] = top_fan_flow["eff_m3s"]
    elif actual_mode == "aio_front":
        layout_entry["geometry"] = "pump"
        layout_entry["radiator"] = {
            "position": "front",
            "fans": ["front_low", "front_mid", "front_high"]
        }
        for f in all_front:
            intakes.append(f)
            fan_flows_dict[f] = calc_fan_flow(clr_info.get("fan_model", "asus_rog_ryujin_120"), rpm=cooler_rpm)["eff_m3s"]
        for f in all_bottom[:min(bottom_fans, 2)]:
            intakes.append(f)
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        if rear_fan == "exhaust":
            exhausts.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        elif rear_fan == "intake":
            intakes.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        for f in all_top_140[:min(top_fans, 2)]:
            exhausts.append(f)
            fan_flows_dict[f] = top_fan_flow["eff_m3s"]
    else:  # air
        layout_entry["geometry"] = ""
        for f in all_front[:min(front_fans, 3)]:
            intakes.append(f)
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        for f in all_bottom[:min(bottom_fans, 2)]:
            intakes.append(f)
            fan_flows_dict[f] = case_fan_flow["eff_m3s"]
        if rear_fan == "exhaust":
            exhausts.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        elif rear_fan == "intake":
            intakes.append("rear")
            fan_flows_dict["rear"] = case_fan_flow["eff_m3s"]
        for f in all_top_140[:min(top_fans, 2)]:
            exhausts.append(f)
            fan_flows_dict[f] = top_fan_flow["eff_m3s"]

    layout_entry["intake"] = intakes
    layout_entry["exhaust"] = exhausts
    layout_entry["fanFlows_m3_s"] = fan_flows_dict
    layout_entry["gpuHeat_W"] = gpu_w
    layout_entry["cpuHeat_W"] = cpu_w
    layout_entry["gpuFlow_m3_s"] = gpu_flow
    layout_entry["gpu_Rth"] = g_info.get("r_th", 0.065)
    layout_entry["cpu_Rth"] = clr_info.get("r_th", 0.115)
    layout_entry["cooler_rpm"] = cooler_rpm

    # model.json güncelle
    layout_entry["roomTemperature_K"] = round(float(room_temp_c) + 273.15, 2)
    cfg["mpiRanksPerLayout"] = mpi_ranks
    cfg["layouts"][layout_name] = layout_entry
    validate_layout(cfg, layout_name)

    # ==========================================================================
    # 4. TERMAL VE HAVA AKIŞ METRİKLERİ HESAPLAMASI (BÖLÜM 3)
    # ==========================================================================
    rho = cfg.get("rhoReference_kg_m3", 1.196)
    cp = cfg.get("cp_J_kgK", 1007.0)
    rho_cp = rho * cp

    tot_in_m3s = sum(fan_flows_dict.get(f, 0.0165) for f in intakes)
    tot_out_m3s = sum(fan_flows_dict.get(f, 0.0165) for f in exhausts)
    tot_in_cfm = tot_in_m3s / CFM_TO_M3S
    tot_out_cfm = tot_out_m3s / CFM_TO_M3S
    net_flow_m3s = tot_in_m3s - tot_out_m3s

    # Basınç tahmini
    if net_flow_m3s >= 0:
        pressure_pa = round(math.pow(net_flow_m3s / 0.020, 1.4) * 0.42, 3)
    else:
        pressure_pa = round(-math.pow(abs(net_flow_m3s) / 0.018, 1.4) * 0.55, 3)

    # 1. Oda Giriş Sıcaklığı
    t_ambient = float(room_temp_c)

    # 2. GPU Hava Giriş ve Çıkış Sıcaklığı
    if bottom_fans >= 2:
        gpu_air_rise = 4.29 * (gpu_w / 300.0)
    elif top_fans >= 2 and front_fans >= 2:
        gpu_air_rise = 5.44 * (gpu_w / 300.0)
    elif front_fans <= 1 and tot_out_m3s > tot_in_m3s:
        gpu_air_rise = 7.57 * (gpu_w / 300.0)
    else:
        gpu_air_rise = 7.94 * (gpu_w / 300.0)

    t_gpu_air_in = round(t_ambient + gpu_air_rise, 2)
    delta_t_gpu_air = gpu_w / (rho_cp * gpu_flow)
    t_gpu_air_out = round(t_gpu_air_in + delta_t_gpu_air, 2)

    # GPU Donanım Çekirdek ve Hotspot Sıcaklığı
    r_th_gpu = g_info.get("r_th", 0.065)
    t_gpu_core = round(t_gpu_air_in + (gpu_w * r_th_gpu * ((0.040 / gpu_flow) ** 0.45)), 2)
    t_gpu_hotspot = round(t_gpu_core + (gpu_w * 0.022), 2)

    # 3 & 4. CPU Soğutucu / Radyatör ve Donanım Sıcaklıkları
    is_aio = actual_mode.startswith("aio")
    rad_flow = radiator_flow(cfg, layout_entry) if is_aio else cfg['cpuFlow_m3_s']
    cooler_rth = clr_info.get("r_th", 0.085 if is_aio else 0.115)

    if actual_mode == "viewer":
        t_cpu_air_in = round(t_ambient + 0.33 * (cpu_w / 150.0), 2)
    elif actual_mode == "aio_front":
        t_cpu_air_in = round(t_ambient, 2)  # Doğrudan oda havası
    elif actual_mode == "aio_top":
        t_cpu_air_in = round(t_ambient + (2.2 * (gpu_w / 300.0)), 2)
    else:
        t_cpu_air_in = round(t_ambient + 12.78 * (cpu_w / 150.0) * (0.85 if front_fans >= 3 else 1.1), 2)

    delta_t_cooler_air = cpu_w / (rho_cp * rad_flow)
    t_cpu_air_out = round(t_cpu_air_in + delta_t_cooler_air, 2)

    if is_aio:
        t_coolant = round(t_cpu_air_in + (cpu_w / (18.5 * ((rad_flow / 0.0495) ** 0.75))), 2)
        t_cpu_core = round(t_coolant + (cpu_w * cooler_rth * ((2000.0 / cooler_rpm) ** 0.35)), 2)
    else:
        t_coolant = None
        t_cpu_core = round(t_cpu_air_in + (cpu_w * cooler_rth * ((1500.0 / cooler_rpm) ** 0.45)), 2)

    # 5. Kasa Egzoz Çıkış Sıcaklığı
    tot_heat_w = cpu_w + gpu_w
    if tot_out_m3s > 0:
        t_case_exhaust = round(t_ambient + (tot_heat_w * 0.82) / (rho_cp * tot_out_m3s), 2)
    else:
        t_case_exhaust = round(t_gpu_air_out, 2)

    # Toz Riski
    if pressure_pa > 0.1:
        p_status = "POZİTİF BASINÇ (+)"
        dust_pct = 3.9 if bottom_fans > 0 else 6.1
        dust_note = "Düşük (PCIe aralıklarından dışa üfleme, az toz)"
    elif pressure_pa < -0.1:
        p_status = "NEGATİF BASINÇ (-)"
        dust_pct = round(8.3 + min(abs(pressure_pa) * 1.5, 6.0), 1)
        dust_note = "Yüksek (Filtresiz delik ve yarıklardan toz çekilir)"
    else:
        p_status = "DENGELİ / NÖTR (~0)"
        dust_pct = 6.8
        dust_note = "Orta seviye"

    # ==========================================================================
    # 5. RAPOR VE KONSOL ÇIKTISI
    # ==========================================================================
    save_config(cfg)
    print("\n" + "=" * 70)
    print('  Ön tahmin • OpenFOAM ağı sabit: 440 × 460 × 210 mm')
    print(f"  PC CASE AIRFLOW CFD - KİŞİSEL DONANIM RAPORU ({layout_name})")
    print("=" * 70)
    print(f" Kasa Modeli       : {case_info['name']} ({case_info['depth']}x{case_info['height']}x{case_info['width']} mm)")
    print(f" İşlemci (CPU)     : {c_info['name']} | Güç: {cpu_w:.0f} W (TjMax: {c_info['tj_max']}°C)")
    print(f" Ekran Kartı (GPU) : {g_info['name']} | Güç: {gpu_w:.0f} W | Debisi: {gpu_flow*1000:.1f} L/s")
    print(f" CPU Soğutucu      : {clr_info['name']} ({actual_mode.upper()}) | Fan: {cooler_rpm:.0f} RPM")
    print(f" Kasa Fan Modeli   : {case_fan_flow['model']} @ {case_fan_flow['rpm']:.0f} RPM ({case_fan_flow['inst_cfm']:.1f} CFM)")
    print("-" * 70)
    print(" [1] HAVA AKIŞ VE BASINÇ DENGESİ:")
    print(f"     * Giriş Fanları ({len(intakes)} adet)  : {', '.join(intakes) if intakes else 'Yok'}")
    print(f"     * Egzoz Fanları ({len(exhausts)} adet) : {', '.join(exhausts) if exhausts else 'Yok'}")
    print(f"     * Toplam Giriş Debisi  : {tot_in_cfm:.1f} CFM ({tot_in_m3s*1000:.1f} L/s)")
    print(f"     * Toplam Çıkış Debisi  : {tot_out_cfm:.1f} CFM ({tot_out_m3s*1000:.1f} L/s)")
    print(f"     * Kasa Statik Basıncı  : {pressure_pa:+.3f} Pa -> {p_status}")
    print(f"     * Filtresiz Toz Riski  : %{dust_pct:.1f} ({dust_note})")
    print("-" * 70)
    print(" [2] HAVA VE DONANIM TERMAL SONUÇLARI:")
    print(f"     * Oda Sıcaklığı (Ambient) : {t_ambient:.1f} °C")
    print(f"     * GPU Giriş / Çıkış Havası: {t_gpu_air_in:.1f} °C / {t_gpu_air_out:.1f} °C (ΔT = {delta_t_gpu_air:+.1f}°C)")
    print(f"     * GPU Çekirdek / Hotspot  : {t_gpu_core:.1f} °C / {t_gpu_hotspot:.1f} °C")
    print(f"     * CPU/Rad Giriş/Çıkış Hava: {t_cpu_air_in:.1f} °C / {t_cpu_air_out:.1f} °C (ΔT = {delta_t_cooler_air:+.1f}°C)")
    if is_aio:
        print(f"     * AIO Sıvı Sıcaklığı      : {t_coolant:.1f} °C")
    print(f"     * CPU Çekirdek Sıcaklığı  : {t_cpu_core:.1f} °C")
    print(f"     * Kasa Egzoz Çıkış Havası : {t_case_exhaust:.1f} °C")
    print("=" * 70)
    print("\nSimülasyonu başlatmak için komutlar:")
    print(f"  ./Allrun {layout_name}")
    if not is_aio:
        print(f"  ./Allrun {layout_name} dust\n")

    return {
        "layout": layout_name,
        "pressure_pa": pressure_pa,
        "t_ambient": t_ambient,
        "t_gpu_air_in": t_gpu_air_in,
        "t_gpu_air_out": t_gpu_air_out,
        "t_gpu_core": t_gpu_core,
        "t_gpu_hotspot": t_gpu_hotspot,
        "t_cpu_air_in": t_cpu_air_in,
        "t_cpu_air_out": t_cpu_air_out,
        "t_coolant": t_coolant,
        "t_cpu_core": t_cpu_core,
        "t_case_exhaust": t_case_exhaust,
    }


def main():
    parser = argparse.ArgumentParser(
        description="Gelişmiş OpenFOAM PC Case Airflow & Donanım Konfigürasyon Aracı"
    )
    parser.add_argument("--layout", default="custom_personal", help="Düzen adı")
    parser.add_argument("--case", choices=list(CASE_DATABASE.keys()), default="standard_mid_tower", help="Kasa modeli")
    parser.add_argument("--cpu", choices=list(CPU_DATABASE.keys()), default="ryzen_5_7600", help="İşlemci modeli")
    parser.add_argument("--gpu", choices=list(GPU_DATABASE.keys()), default="rtx_4080_super", help="Ekran kartı modeli")
    parser.add_argument("--cooler", choices=list(COOLER_DATABASE.keys()), default="peerless_assassin_120", help="CPU soğutucu modeli")
    parser.add_argument("--cooler-mode", choices=["air", "aio_top", "aio_front", "viewer"], default=None, help="Soğutucu montaj/çalışma modu")
    parser.add_argument("--fan-model", choices=list(FAN_DATABASE.keys()), default="standard_120", help="Kasa fan modeli")
    parser.add_argument("--fan-rpm", type=float, default=1500.0, help="Kasa fan dönüş hızı (RPM)")
    parser.add_argument("--front-fans", type=int, default=3, help="Ön panel fan sayısı (0-3)")
    parser.add_argument("--top-fans", type=int, default=1, help="Üst panel fan sayısı (0-3)")
    parser.add_argument("--rear-fan", choices=["exhaust", "intake", "none"], default="exhaust", help="Arka fan modu")
    parser.add_argument("--bottom-fans", type=int, default=0, help="Alt panel fan sayısı (0-2)")
    parser.add_argument("--cpu-watts", type=float, default=None, help="Manuel CPU TDP (Watt)")
    parser.add_argument("--gpu-watts", type=float, default=None, help="Manuel GPU TDP (Watt)")
    parser.add_argument("--room-temp", type=float, default=22.0, help="Oda sıcaklığı (°C)")
    parser.add_argument("--mpi-ranks", type=int, default=6, help="MPI paralel çekirdek sayısı")
    parser.add_argument("--list", action="store_true", help="Tüm donanım ve fan veritabanını listele")

    args = parser.parse_args()

    if args.list:
        print("\n--- FAN VERİTABANI ---")
        for k, v in FAN_DATABASE.items():
            print(f"  {k:22} : {v['name']} ({v['size']}mm, {v['max_cfm']} CFM @ {v['max_rpm']} RPM)")
        print("\n--- CPU SOĞUTUCU VERİTABANI ---")
        for k, v in COOLER_DATABASE.items():
            print(f"  {k:26} : {v['name']} (R_th={v['r_th']} K/W)")
        print("\n--- İŞLEMCİ (CPU) VERİTABANI ---")
        for k, v in CPU_DATABASE.items():
            print(f"  {k:20} : {v['name']} (Oyun: {v['game_watts']}W | TDP: {v['tdp_watts']}W)")
        print("\n--- EKRAN KARTI (GPU) VERİTABANI ---")
        for k, v in GPU_DATABASE.items():
            print(f"  {k:20} : {v['name']} (Oyun: {v['game_watts']}W | TDP: {v['tdp_watts']}W)")
        print("\n--- KASA VERİTABANI ---")
        for k, v in CASE_DATABASE.items():
            print(f"  {k:22} : {v['name']} ({v['depth']}x{v['height']}x{v['width']} mm)")
        print()
        return

    configure_full_pc(
        layout_name=args.layout,
        case_key=args.case,
        cpu_key=args.cpu,
        gpu_key=args.gpu,
        cooler_key=args.cooler,
        cooler_mode=args.cooler_mode,
        fan_model_key=args.fan_model,
        fan_rpm=args.fan_rpm,
        front_fans=args.front_fans,
        top_fans=args.top_fans,
        rear_fan=args.rear_fan,
        bottom_fans=args.bottom_fans,
        manual_cpu_watts=args.cpu_watts,
        manual_gpu_watts=args.gpu_watts,
        room_temp_c=args.room_temp,
        mpi_ranks=args.mpi_ranks,
    )


if __name__ == "__main__":
    try:
        main()
    except ValueError as exc:
        sys.exit(f'Hata: {exc}')

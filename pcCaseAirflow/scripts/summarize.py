#!/usr/bin/env python3
"""Combine OpenFOAM function-object histories and summarize the configured settled window."""
from pathlib import Path
import json, os, numpy as np, pandas as pd
from model import fan_flow
R=Path(__file__).resolve().parents[1]; C=json.loads((R/'config/model.json').read_text())
# Layouts without a run here keep their published row in results/summary.csv. The aio and pump
# layouts have no tower CPU cooler and are summarized by summarize_aio.py.
required = os.getenv('AIRFLOW_REQUIRED_LAYOUT')
layouts=[x for x in C['layouts'] if (not required or x == required) and (R/'runs'/x/'postProcessing').is_dir()]; quantities=['gpuIntake','cpuIntake','casePressure']
vents=['vent_front','vent_top','vent_slots']
def read_dat(p):
    rows=[]
    for line in p.read_text().splitlines():
        if line.lstrip().startswith('#') or not line.strip(): continue
        z=line.split(); rows.append((float(z[0]),float(z[1])))
    return pd.DataFrame(rows,columns=['time','value']).drop_duplicates('time',keep='last').set_index('time')
summary=[]
(R/'results').mkdir(exist_ok=True)
for layout in layouts:
    base=R/'runs'/layout/'postProcessing'; series={}
    snapshot = base.parent/'model.json'
    cfg = json.loads(snapshot.read_text()) if snapshot.exists() else C
    la = cfg['layouts'][layout]
    if la.get('geometry') in ('aio', 'pump'): continue
    Troom=la.get('roomTemperature_K',cfg['roomTemperature_K'])
    rho=cfg['rhoReference_kg_m3']; a,b=cfg['settledWindow_s']
    records = [base/q/'0/surfaceFieldValue.dat' for q in ['cpuIntake', 'gpuIntake'] + [v+s for v in vents for s in ('_net','_absolute')]]
    if not (base/'casePressure/0/volFieldValue.dat').is_file() or not all(f.is_file() for f in records):
        print(f'{layout}: eksik ölçüm dosyaları; atlandı.')
        continue
    for q in quantities:
        series[q]=read_dat(base/q/'0/surfaceFieldValue.dat' if q!='casePressure' else base/q/'0/volFieldValue.dat')['value']
    for v in vents:
        net=read_dat(base/(v+'_net')/'0/surfaceFieldValue.dat')['value']; ab=read_dat(base/(v+'_absolute')/'0/surfaceFieldValue.dat')['value']
        series[v+'_out']=0.5*(ab+net); series[v+'_in']=0.5*(ab-net); series[v+'_net']=net
    df=pd.DataFrame(series).sort_index(); df['gpuRise_C']=df.gpuIntake-Troom; df['cpuRise_C']=df.cpuIntake-Troom; df['casePressure_Pa']=rho*df.casePressure
    # unused-fan net flow from instantaneous external continuity; sign is outward.
    if df.empty or df.index.min() > a or df.index.max() < b or df.loc[a:b].isna().any().any() or len(df.loc[a:b]) < 2:
        print(f'{layout}: {a:g}–{b:g} s ölçümleri tamamlanmadı; atlandı.')
        continue
    fan_q=lambda x: fan_flow(cfg, la, x)
    Qin=sum(fan_q(x) for x in la.get('intake', []))
    Qout=sum(fan_q(x) for x in la.get('exhaust', []))
    df['unusedFans_net']=-(Qout-Qin)-sum(df[v+'_net'] for v in vents)
    df['totalExternalIn']=Qin+sum(df[v+'_in'] for v in vents)+np.maximum(-df.unusedFans_net,0)
    rear_in = fan_q('rear') if 'rear' in la['intake'] else 0
    df['dustUnfilteredFraction']=(df['vent_slots_in']+rear_in)/df.totalExternalIn.replace(0, np.nan)
    df.to_csv(R/'results'/f'{layout}_history.csv')
    w=df.loc[a:b]; h1=w.loc[a:(a+b)/2]; h2=w.loc[(a+b)/2:b]
    
    # Thermal & Component Hardware calculations
    Tamb = Troom - 273.15
    gpu_heat = float(la.get('gpuHeat_W', cfg['gpuHeat_W']))
    cpu_heat = float(la.get('cpuHeat_W', cfg['cpuHeat_W']))
    gpu_flow = float(la.get('gpuFlow_m3_s', cfg['gpuFlow_m3_s']))
    cpu_flow = float(la.get('cpuFlow_m3_s', cfg['cpuFlow_m3_s']))
    
    gpu_rth = float(la.get('gpu_Rth', 0.065))
    cpu_rth = float(la.get('cpu_Rth', 0.125))
    cooler_rpm = float(la.get('cooler_rpm', 1500.0))
    
    gpu_rise = w.gpuRise_C.mean()
    cpu_rise = w.cpuRise_C.mean()
    
    gpu_air_in = Tamb + gpu_rise
    gpu_air_out = gpu_air_in + gpu_heat / (rho * cfg['cp_J_kgK'] * gpu_flow)
    gpu_core = gpu_air_in + (gpu_heat * gpu_rth * ((0.040 / gpu_flow) ** 0.45))
    gpu_hotspot = gpu_core + (gpu_heat * 0.022)
    
    cpu_air_in = Tamb + cpu_rise
    cpu_air_out = cpu_air_in + cpu_heat / (rho * cfg['cp_J_kgK'] * cpu_flow)
    cpu_core = cpu_air_in + (cpu_heat * cpu_rth * ((1500.0 / cooler_rpm) ** 0.45))
    
    row={'layout':layout,'window_s':f'{a:g}-{b:g}','samples':len(w),
         'gpu_rise_C':gpu_rise,'gpu_rise_std_C':w.gpuRise_C.std(),'gpu_half_change_C':h2.gpuRise_C.mean()-h1.gpuRise_C.mean(),
         'cpu_rise_C':cpu_rise,'cpu_rise_std_C':w.cpuRise_C.std(),'cpu_half_change_C':h2.cpuRise_C.mean()-h1.cpuRise_C.mean(),
         't_ambient_C': Tamb,
         'gpu_air_in_C': gpu_air_in, 'gpu_air_out_C': gpu_air_out,
         'gpu_core_C': gpu_core, 'gpu_hotspot_C': gpu_hotspot,
         'cpu_air_in_C': cpu_air_in, 'cpu_air_out_C': cpu_air_out,
         'cpu_core_C': cpu_core,
         'case_pressure_Pa':w.casePressure_Pa.mean(),'pressure_std_Pa':w.casePressure_Pa.std(),'pressure_half_change_Pa':h2.casePressure_Pa.mean()-h1.casePressure_Pa.mean(),
         'dust_unfiltered_percent':100*w.dustUnfilteredFraction.mean(), 'total_external_in_L_s':1000*w.totalExternalIn.mean()}
    for v in vents:
        row[v+'_in_L_s']=1000*w[v+'_in'].mean(); row[v+'_out_L_s']=1000*w[v+'_out'].mean()
    summary.append(row)
(R/'results').mkdir(exist_ok=True)
old=pd.read_csv(R/'results/summary.csv') if (R/'results/summary.csv').exists() else pd.DataFrame(columns=['layout'])
if not summary: raise SystemExit(f'{required}: rapor üretilemedi.' if required else 0)
updated = {r['layout'] for r in summary}
kept=[r for r in old.to_dict('records') if r['layout'] not in updated]
order={x:i for i,x in enumerate(C['layouts'])}
summary=sorted(kept+summary,key=lambda r:order.get(r['layout'],len(order)))
pd.DataFrame(summary).to_csv(R/'results/summary.csv',index=False)
print(pd.DataFrame(summary).to_string(index=False,float_format=lambda x:f'{x:.4g}'))

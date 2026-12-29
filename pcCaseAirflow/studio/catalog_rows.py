"""Shared offline data for the V6 spreadsheet and its round-trip verifier."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = ROOT.parents[1] / 'Airflow_Studio_6_Marka_Model'


def catalog():
    return json.loads(subprocess.check_output(['node', 'catalog_rows.mjs'], cwd=ROOT))


def mounts(model):
    panels = {'top':'Üst', 'rear':'Arka', 'side':'Yan 2' if model.get('assembly')=='sup01' else 'Yan', 'bank':'Yan 1', 'bottom':'Alt', 'front':'Ön', 'shroud':'PSU üstü', 'under':'PSU örtüsü altı'}
    if model.get('limits', {}).get('bank140'): panels['bank']='İkinci bölme'
    return ' · '.join(f'{panels[key[:-3]]} {n} × {key[-3:]} mm'
                      for key,n in sorted(model.get('limits', {}).items()) if n)

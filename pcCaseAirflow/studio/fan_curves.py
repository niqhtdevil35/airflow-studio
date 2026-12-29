"""Rebuild the offline fan data from the named ARCTIC workbooks and fan report 83."""
import hashlib, json, re, sys
from pathlib import Path
import openpyxl


def extract(folder):
    out = {}
    for key in ('p12', 'p14', 'p12-max', 'p14-max', 'p12-pwm-pst', 'p14-pwm-pst', 'p12-slim-pwm-pst'):
        file = folder/(key+'.xlsx')
        sheet = openpyxl.load_workbook(file, data_only=True).worksheets[0]
        assert 'ft^3/min' in sheet['B12'].value and 'mmH2O' in sheet['C12'].value
        pairs = [[q,p] for q,p in sheet.iter_rows(min_row=14, max_row=100, min_col=2, max_col=3, values_only=True)
                 if isinstance(q, (float,int)) and isinstance(p, (float,int))]
        assert pairs[0][0] == 0 and len(pairs) >= 8 and abs(pairs[-1][1]) < .15
        label = {'p12-max':'P12 MAX','p14-max':'P14 Max'}.get(key,key[:3].upper())
        name = 'P12_SLIM_windtunnel_test_result.xlsx' if 'slim' in key else (label+' - PQ Curve for CFD.XLSX').replace(' ','%20')
        out[key] = dict(source=f'https://support.arctic.de/products/{key}/techdocs/{name}',
                        sha256=hashlib.sha256(file.read_bytes()).hexdigest(),name=sheet['C6'].value,
                        rpm=sheet['C7'].value,diameter=sheet['C8'].value,hub=sheet['C9'].value,points=pairs)
    report = (folder/'cyb83.htm').read_bytes()
    rows = [re.findall('<td[^>]*>([^<>]*)</td>',r) for r in re.findall(r'<tr.*?</tr>', report.decode(), re.S)]
    points = [list(map(float,r)) for r in rows if len(r)==5 and r[2].isdigit()]
    assert len(points)==80 and points[0][:3]==[0,.42,745] and points[-1][:3]==[85.02,-.03,3366]
    charts = [' '.join(re.sub('<[^>]+>', ' ', svg).split()) for svg in re.findall(r'<svg.*?</svg>',report.decode(),re.S)]
    def series(title, unit):
        matches = {tuple(re.findall(r'(\d+)'+unit+r' (\d+\.\d+)', chart)) for chart in charts if title+' ARCTIC P12 Max Black' in chart}
        assert len(matches)==1
        rows = next(iter(matches))
        assert len(rows)==12
        return [(int(k),float(v)) for k,v in rows]
    speed, duty = series('Noise at Each Fan Speed',' RPM'), series('Noise Output','%')
    assert [v for _,v in speed]==[v for _,v in duty]
    noise = [[p,n,v] for (p,v),(n,_) in zip(duty,speed)]
    assert noise[0]==[10,772,6] and noise[-1]==[100,3332,42]
    out['bench'] = dict(source='https://www.cybenetics.com/evaluations/fans/83/',sha256=hashlib.sha256(report).hexdigest(),
                        name='ARCTIC P12 Max Black',points=[points[i:i+8] for i in range(0,80,8)],noise=noise)
    return out


if __name__=='__main__':
    data = extract(Path(sys.argv[1]))
    for key,v in data.items(): print(key,len(v['points']),v['points'][-1])
    Path(__file__).with_name('Database').joinpath('curves6.json').write_text(json.dumps(data),encoding='utf8')

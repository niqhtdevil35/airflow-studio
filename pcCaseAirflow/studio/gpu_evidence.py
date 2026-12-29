"""Compile individual graphics cards from normalized manufacturer pages (URL, newline, text)."""
import hashlib
import json
import re
import sys
from pathlib import Path


def card(url, text):
    t = re.sub('[®™]', '', text).replace('×','x').replace('”','"').replace('″','"')
    t = ' '.join(t.split())
    if url.startswith('https://www.pny.com/'):
        vendor = 'PNY'
        sku = re.search(r'\bSKU: ([A-Z0-9-]+)', t)
        if not sku or t.count('SKU: ') != 1 or t.count('Card Dimensions ') != 1:
            return
        name = 'PNY GeForce '+t[:sku.start()].split('PNY GeForce ')[-1].strip()
        chip = re.search(r'GeForce RTX [2-5]\d{3}(?: Ti)?(?: SUPER)?', name, re.I)
        dims = t.split('Card Dimensions ')[1].split(' Box')[0]
        numbers = re.match(r'([\d.]+)"? *x *([\d.]+)"? *x *([\d.]+) *(mm|")',dims,re.I)
        if not numbers:
            return
        scale = 1 if numbers[4]=='mm' else 25.4
        size = sorted([round(float(n)*scale,3) for n in numbers.groups()[:3]],reverse=True)
        power = re.search(r'\b(?:TDP|TGP|Total Graphics Power) *:? *(\d+) *W', t,re.I)
        fan = name
    elif url.startswith('https://www.sapphiretech.com/en/consumer/'):
        vendor = 'Sapphire'
        name = re.sub('^SAPPHIRE ', '', t.split(' Click here')[0],flags=re.I)
        name = vendor+' '+name
        chip = re.search(r'RX [45]\d{2,3}(?: XT)?',name,re.I)
        sku = re.search(r'#SKU#: (\d{5}-[\dA-Z-]+)',t)
        matches = set(re.findall(r'Form Factor [^:]{0,32}?(?:Dimension: *)?(\d{3}(?:\.\d+)?) *(?:\(L\))? *[xX] *(\d{2,3}(?:\.\d+)?) *(?:\(W\))? *[xX] *(\d{2}(?:\.\d+)?) *(?:\(H\))? *(?:Dimension/|\()?mm',t))
        if len(matches)!=1 or not sku:
            return
        code = re.search(r'/consumer/(\d{5}-[\d]+-\d+g)-',url,re.I)
        memory = re.search(r'-(\d+)g-',url,re.I)
        if code and code[1].upper()!=sku[1] or memory and re.search(r'\b\d+GB\b',name) and memory[1]+'GB' not in name:
            return
        size = list(map(float,matches.pop()))
        power = re.search(r'Power Consumption (\d+) *W',t)
        fan = t.split('Form Factor ')[0][-90:]
    else:
        return
    if not chip or len(name)>110 or not (150<=size[0]<=400 and 70<=size[1]<=170 and 14<=size[2]<=90):
        return
    values = dict(length=size[0],breadth=size[1],thick=size[2],sku=sku[1])
    if power:
        values['tdp_watts'] = int(power[1])
    kind = re.search(r'(Single|Dual|Triple)[- ]Fan|Blower',fan,re.I)
    if kind:
        values['type'] = (kind[1] or 'blower').lower()
    if not kind or not power or re.search(r'\(\d+W\)',name) or not 30<=int(power[1])<=700:
        return
    if vendor=='Sapphire':
        rec = re.search(r'System Requirement Recommended (\d+) Watt',t)
        if rec:
            values['recommended'] = int(rec[1])
    return dict(name=name+' · '+sku[1],chip=('Radeon ' if vendor=='Sapphire' else '')+chip[0],
                dimensionUnit='in' if vendor=='PNY' and scale!=1 else 'mm',
                source=url,values=values,normalizedSHA256=hashlib.sha256(text.encode()).hexdigest())


if __name__=='__main__':
    rows={}
    for path in sorted(Path(sys.argv[1]).glob('httpswww*.txt')):
        url, text=path.read_text(encoding='utf8').split('\n',1)
        row=card(url,text)
        if row:
            key='v5_gpu_'+row['values']['sku'].lower().replace('-','_')
            if key in rows and rows[key]['values']!=row['values']:
                raise ValueError('Check variant: '+key)
            rows[key]=row
    print(len(rows),'cards')
    Path(sys.argv[2]).write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf8')

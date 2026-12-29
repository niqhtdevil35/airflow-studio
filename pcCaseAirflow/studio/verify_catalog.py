import csv,collections,zipfile
from catalog_rows import BASE, catalog, mounts
import openpyxl
p=BASE.with_suffix('.xlsx')
assert zipfile.ZipFile(p).testzip() is None
d=catalog()
cases={m['id']:m for m in d['out']['case']}
expected=collections.Counter((r['name'],r['id']) for ls in list(d['out'].values())+[d['compact']] for r in ls)
with p.with_suffix('.csv').open(encoding='utf-8-sig',newline='') as f:
    content=list(csv.reader(f,delimiter=';'))[1:]
    assert expected==collections.Counter((r[3],r[-1]) for r in content)
    assert sum(r[0]=='Katalog' for r in content)==23978
    assert collections.Counter(r[4] for r in content if r[0]=='Katalog')==dict(A=14,B=2,C=747,D=23215)
    assert sum(bool(r[8]) for r in content)==127
    assert sum(n>0 for m in cases.values() for n in m.get('limits',{}).values())==715
    for r in content:
        if r[1]=='Kasalar':
            model=cases[r[-1]]
            assert r[8:10]==[mounts(model),model.get('step','')]
    assert sum(bool(r[6]) for r in content)==591
w=openpyxl.load_workbook(p,read_only=True)
got=collections.Counter()
for s in w.worksheets[2:]:
    print(s.title,s.max_row-4)
    for r in s.iter_rows(min_row=5,values_only=True):
        got[r[1],r[-1]]+=1
        if s.title=='Kasalar':
            model=cases[r[-1]]
            assert (r[8] or '')==mounts(model) and bool(r[9])==bool(model.get('step'))
            assert r[10]==model.get('grade','D')
assert 'CAD modeli (14)' in w['Özet']['A23'].value and '(747)' in w['Özet']['A23'].value
w.close()
assert expected==got
print('All names and IDs matched:',sum(got.values()),p.stat().st_size,p.with_suffix('.csv').stat().st_size)

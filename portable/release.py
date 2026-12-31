"""Local release gates. No Git mutations, credentials or network calls."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
REPO = 'niqhtdevil35/airflow-studio'
PKG = json.loads((ROOT/'portable/package.json').read_bytes())
VERSION = PKG['version']
BASE = 'Poyraz-Flow-8'
PDF, VIDEO = BASE+'-TR.pdf', BASE+'.mp4'
ZIPS = [BASE+'-Web.zip', BASE+'-Windows.zip']
ASSETS = [*ZIPS, PDF, VIDEO]
SUMS = 'SHA256SUMS.txt'
TOUR = ROOT/'docs'/('rc'+VERSION.rsplit('.',1)[-1])/'tour'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def identity(repo, tag, prerelease, draft):
    require(repo == REPO and tag == 'v'+VERSION and prerelease is True and draft is False
            and re.fullmatch(r'8\.\d+\.\d+-rc\.[1-9]\d*', VERSION), 'Wrong repository, tag or release type')
    require(PKG['name'] == '@'+REPO and PKG['publishConfig'] == {'registry':'https://npm.pkg.github.com'}
            and PKG['repository'] == f'git+https://github.com/{REPO}.git', 'Wrong package destination')
    lock = json.loads((ROOT/'portable/package-lock.json').read_bytes())
    for record in (lock, lock['packages']['']):
        require(all(record[k] == PKG[k] for k in ('name','version')), 'Stale package lock')
    require(lock['packages']['']['devDependencies'] == PKG['devDependencies'], 'Stale dependencies')


def check_channel(current, candidate=VERSION):
    def order(value):
        match = re.fullmatch(r'(\d+)\.(\d+)\.(\d+)-rc\.([1-9]\d*)',value)
        require(match, 'Unknown registry channel version')
        return tuple(map(int,match.groups()))
    require(order(current)<=order(candidate),'Refusing to roll back the rc tag')


def members(windows):
    profiles = {'profiles/'+p.name for p in (ROOT/'studio8/profiles').glob('*.json')}
    return profiles | {'LICENSE','NOTICE.md','README.md','Start.html','PoyrazFlow.html', PDF} | (
        {'PoyrazFlow.exe'} if windows else set())


def entries(names, windows):
    names = list(names)
    require(len(names) == len(set(names)) and set(names) == members(windows),
            f'Duplicate or unexpected archive contents: {set(names) ^ members(windows)}')


def digest(data, expected):
    require(hashlib.sha256(data).hexdigest() == expected, 'SHA-256 mismatch')


def copy_check(body, version, folder=ROOT):
    require(not re.search(r'[A-Z]:[\\/]Users[\\/]|/Users/|/home/\w+/|my personal PC|benim bilgisayarım|\b(?:deviceUUID|machineId)\b',body,re.I), 'Check private content')
    for link in re.findall(r'https://[^\s)"<>]+/releases/download/[^\s)"<>]+',body):
        require(link in {f'https://github.com/{REPO}/releases/download/v{version}/{n}' for n in ASSETS+[SUMS]}, 'Stale download button')
    for image in re.findall(r'!\[[^\]]*\]\(([^)]+)\)',body):
        require((folder/image).is_file(), 'Missing image: '+image)


def page_check(text):
    require(text.startswith('<!doctype html>') and text.rstrip().endswith('</html>')
            and len(text)>1_000_000 and VERSION in text and 'showcase_5090_fe' in text,
            'Missing or incomplete RC page')


def check_media(records, video=None):
    names = [item['file'] for item in records]
    require(names.count(VIDEO) == 1 and len(names) == len(set(names)), 'Missing video or duplicate media')
    for item in records:
        require(item['version'] == VERSION, 'Stale media version')
        name = item['file']
        require(Path(name).name == name, 'Invalid media path')
        if name == VIDEO:
            require(item['bytes'] > 0, 'Empty video')
            if video is None:
                continue  # The documentation preview is a separate capture.
            digest(video, item.get('sha256'))
            size = len(video)
        else:
            size = (TOUR/name).stat().st_size
        require(size == item['bytes'], 'Changed media: '+name)


def check(dist, public, windows=False):
    identity(REPO,'v'+VERSION,True,False)
    for name in ['README.md','README.tr.md']:
        body = (ROOT/name).read_text('utf8')
        copy_check(body, public)
        for asset in ZIPS+[SUMS]:
            require(f'/releases/download/v{public}/{asset})' in body, 'Missing '+asset)
    records = json.loads((TOUR/'media.json').read_bytes())
    check_media(records)
    require({i['file'] for i in records} == {VIDEO} | {p.name for p in TOUR.iterdir() if p.suffix in ('.webp','.png')},
            'Incomplete media inventory')
    for name in ['Start.html','PoyrazFlow.html','README.md']:
        text = (dist/name).read_text('utf8')
        require(VERSION in text, 'Wrong version in '+name)
        if name.endswith('.html'):
            page_check(text)
        copy_check(text, VERSION)
    for name in members(False)-{PDF,'Start.html','PoyrazFlow.html'}:
        base = 'studio8' if name.startswith('profiles/') else 'portable' if name=='README.md' else '.'
        require((dist/name).read_bytes() == (ROOT/base/name).read_bytes(), name)
    if windows or (dist/'PoyrazFlow.exe').exists():
        require((dist/'PoyrazFlow.html').read_bytes() in (dist/'PoyrazFlow.exe').read_bytes(), 'Wrong Windows payload')
    print('Checked',VERSION,'public links',public)


def sums(out):
    return ''.join(f'{hashlib.sha256((out/name).read_bytes()).hexdigest()}  {name}\n' for name in ASSETS).encode()


def payload(dist, out, name):
    return (out if name == PDF else dist).joinpath(name).read_bytes()


def archives(dist, out, pack):
    video = (out/VIDEO).read_bytes()
    check_media(json.loads((out/'video.json').read_bytes()), video)
    require((out/PDF).read_bytes().startswith(b'%PDF') and video[4:8] == b'ftyp', 'Missing guide or video')
    if pack:
        require(not any((out/n).exists() for n in ZIPS+[SUMS]), 'Use a fresh output directory')
        for windows, name in enumerate(ZIPS):
            with ZipFile(out/name,'x',ZIP_DEFLATED,compresslevel=9) as z:
                for f in sorted(members(windows)):
                    z.writestr(BASE+'/'+f,payload(dist,out,f))
        with (out/SUMS).open('xb') as stream:
            stream.write(sums(out))
    require((out/SUMS).read_bytes() == sums(out), 'Invalid checksum file')
    for windows,name in enumerate(ZIPS):
        with ZipFile(out/name) as z:
            prefix = BASE+'/'
            require(all(f.startswith(prefix) for f in z.namelist()), 'Unexpected archive root')
            entries([f[len(prefix):] for f in z.namelist()], windows)
            for f in members(windows):
                require(z.read(prefix+f) == payload(dist,out,f), 'Unexpected bytes: '+f)
        print(name,(out/name).stat().st_size,'bytes',len(members(windows)),'members')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['check','pack','verify','event','web','channel'])
    parser.add_argument('dist',type=Path)
    parser.add_argument('output',type=Path,nargs='?')
    parser.add_argument('--public',default=(ROOT/'docs/public-version.txt').read_text().strip())
    parser.add_argument('--windows',action='store_true')
    args = parser.parse_args()
    if args.action == 'channel':
        check_channel(json.loads(args.dist.read_bytes()))
    elif args.action == 'event':
        import os
        event = json.loads(args.dist.read_bytes())
        identity(os.environ['GITHUB_REPOSITORY'],event['tagName'],event['isPrerelease'],event['isDraft'])
        require(os.environ['GITHUB_REF'] == 'refs/tags/v'+VERSION,'Wrong workflow ref')
    elif args.action == 'web':
        # Use the checked Web release as the registry payload on every platform.
        with ZipFile(args.dist) as z:
            entries([f.removeprefix(BASE+'/') for f in z.namelist()],False)
            args.output.mkdir()
            for name in members(False)-{PDF}:
                target = args.output/name
                target.parent.mkdir(exist_ok=True)
                target.write_bytes(z.read(BASE+'/'+name))
        check(args.output,args.public)
    else:
        check(args.dist,args.public,args.windows or args.action in ('pack','verify'))
        if args.action != 'check':
            archives(args.dist,args.output,args.action=='pack')

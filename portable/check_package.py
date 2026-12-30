"""Compare the npm distribution to a Portable build without extracting the archive."""
from pathlib import Path
import json
import sys
import tarfile


def check_package(dist, archive):
    portable = Path(__file__).resolve().parent
    manifest = portable / 'package.json'
    meta = json.loads(manifest.read_bytes())
    profiles = sorted((portable.parent / 'studio8/profiles').glob('*.json'))
    expected = {name: dist / name for name in ('Start.html', 'PoyrazFlow.html', 'LICENSE', 'NOTICE.md', 'README.md')}
    expected['package.json'] = manifest
    expected.update({f'profiles/{file.name}': file for file in profiles})
    remaining = {f'package/{name}': path for name, path in expected.items()}
    with tarfile.open(archive, 'r:gz') as package:
        for member in package:
            source = remaining.pop(member.name, None)
            if source is None or not member.isfile():
                raise ValueError(f'Unexpected or duplicate package entry: {member.name}')
            if member.size != source.stat().st_size or package.extractfile(member).read() != source.read_bytes():
                raise ValueError(f'Package bytes differ: {member.name}')
    if remaining:
        raise ValueError(f'Missing package entries: {sorted(remaining)}')
    print(f"{meta['name']}@{meta['version']}: {len(expected)} files match, including {len(profiles)} profiles")


if __name__ == '__main__':
    check_package(Path(sys.argv[1]), Path(sys.argv[2]))

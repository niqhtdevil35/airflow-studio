"""One pass of the local, one-way Airflow Studio backup task. Python 3.10+."""
import datetime as dt
import json
import logging
from logging.handlers import RotatingFileHandler
import os
from pathlib import Path
import re
import subprocess
import sys
import time


HOME = Path(__file__).resolve().parent
CFG = json.loads((HOME / 'settings.json').read_text(encoding='utf-8-sig'))
ROOT = Path(CFG['root'])
REPO = 'niqhtdevil35/airflow-studio'
URL = f'https://github.com/{REPO}.git'
ENV = {**os.environ, 'GIT_TERMINAL_PROMPT': '0', 'GCM_INTERACTIVE': 'Never',
       'GH_PROMPT_DISABLED': '1', 'GH_HOST': 'github.com',
       'PATH': str(Path(CFG['gh']).parent) + os.pathsep + os.environ['PATH']}
LOG = logging.getLogger('sync')
LOG.setLevel(logging.INFO)
LOG.addHandler(RotatingFileHandler(HOME / 'sync.log', maxBytes=256000, backupCount=2, encoding='utf-8'))
LOG.handlers[0].setFormatter(logging.Formatter('%(asctime)s %(message)s'))
PRIVATE = re.compile(rb'-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?<![A-Za-z0-9_])(?:gh[pours]_[A-Za-z0-9]{36,}|github_pat_[a-zA-Z0-9_]{60,}|AKIA[A-Z0-9]{16}\b|sk-(?:proj-)?[A-Za-z0-9_-]{35,})|https?://[^/\s:@]{2,80}:[^/\s@]{6,80}@')


def run(tool, *args):
    result = subprocess.run([CFG[tool], *args], cwd=ROOT, env=ENV, capture_output=True,
                            timeout=300, creationflags=subprocess.CREATE_NO_WINDOW)
    if result.returncode:
        raise RuntimeError(f'{tool} {args[0]} failed ({result.returncode})')
    return result.stdout.decode('utf-8', errors='replace').rstrip('\r\n')


def git(*args):
    return run('git', *args)


def check_private():
    if git('remote', 'get-url', '--push', '--all', 'origin') != URL or git('remote', 'get-url', 'origin') != URL:
        raise RuntimeError('Unexpected origin')
    remote = json.loads(run('gh', 'api', f'repos/{REPO}'))
    if (remote['node_id'] != 'R_kgDOWmIDiQ' or remote['full_name'] != REPO
            or remote['visibility'] != 'private' or remote['private'] is not True):
        raise RuntimeError('Unexpected repository or visibility')


def main():
    meta = ROOT / '.git'
    if not meta.is_dir() or Path(git('rev-parse', '--show-toplevel')).resolve() != ROOT.resolve():
        raise RuntimeError('Project path changed')
    if git('symbolic-ref', '--short', 'HEAD') != 'main':
        return
    if any((meta / f).exists() for f in ['index.lock', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD',
                                        'rebase-merge', 'rebase-apply', 'BISECT_LOG', 'sequencer']):
        return
    if git('diff', '--cached', '--name-only', '-z'):
        LOG.warning('Manual staging in progress; waiting')
        return
    changed = git('ls-files', '--modified', '--others', '--exclude-standard', '-z')
    paths = sorted(set(changed.rstrip('\0').split('\0'))) if changed else []
    head = git('rev-parse', 'HEAD')
    previous = git('rev-parse', 'refs/remotes/origin/main')
    if not paths and head == previous:
        return
    for name in paths:
        file = ROOT / name
        if not file.exists():
            continue
        if file.is_symlink() or not file.is_file() or not file.resolve().is_relative_to(ROOT):
            raise RuntimeError('Review non-regular path: ' + name)
        info = file.stat()
        if time.time() - info.st_mtime < 8:
            return
        if info.st_size >= 100 * 1024 * 1024 or PRIVATE.search(file.read_bytes()):
            raise RuntimeError('Review oversized file or possible sensitive content: ' + name)
    if paths:
        if git('rev-parse', 'HEAD') != head or git('symbolic-ref', '--short', 'HEAD') != 'main':
            return
        if git('diff', '--cached', '--name-only', '-z'):
            return
        # Only add the inspected paths. No force pushes, pulls, resets or automatic merges.
        listing = HOME / 'changes.nul'
        listing.write_bytes(changed.encode('utf-8'))
        try:
            git('--literal-pathspecs', 'add', '-A', '--pathspec-from-file=' + str(listing), '--pathspec-file-nul')
        finally:
            listing.unlink(missing_ok=True)
        if git('diff', '--cached', '--name-only', '-z'):
            stamp = dt.datetime.now().astimezone().isoformat(timespec='seconds')
            git('commit', '-q', '-m', f'Airflow Studio: otomatik kayıt {stamp} ({len(paths)} dosya)')
    check_private()
    git('-c', 'http.version=HTTP/1.1', 'push', 'origin', 'refs/heads/main:refs/heads/main')
    LOG.info('Pushed main %s', git('rev-parse', 'refs/remotes/origin/main'))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        LOG.error('%s', error)
        sys.exit(1)

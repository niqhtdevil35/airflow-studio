"""Poyraz Flow source register. Only /robots.txt can be requested, by explicit opt-in."""
import argparse
import json
import math
import re
import sqlite3
import sys
import time
from datetime import date
from contextlib import closing
from email.utils import parsedate_to_datetime
from fractions import Fraction
from http.client import HTTPSConnection, HTTPException
from pathlib import Path
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'docs/hardware'
METHODS = ROOT / 'studio8/pcCaseAirflow/studio/methods.json'
PUBLISHERS = {
    'hwbusters.com': 'Hardware Busters', 'www.hwcooling.net': 'HWCooling',
    'www.igorslab.de': 'Igor’sLAB', 'gamersnexus.net': 'GamersNexus',
}
AGENT = 'PoyrazFlowResearch'
LIMIT = 512 * 1024
SCHEMA = json.loads((DATA / 'evidence.schema.json').read_bytes())['items']
CONDITIONS = SCHEMA['properties']['conditions']['required']


def identity(url):
    parsed = urlsplit(url)
    if (parsed.scheme != 'https' or parsed.netloc not in PUBLISHERS or parsed.query
            or not re.fullmatch(r'/[a-zA-Z0-9/_-]*', parsed.path) or '//' in parsed.path
            or any(c.isspace() or not c.isprintable() for c in url)):
        raise ValueError('Expected a public HTTPS article on a registered host')
    return 'https://' + parsed.netloc + parsed.path.rstrip('/')


def source_urls(record):
    """Both the cited page and its canonical link identify the same source."""
    urls = {identity(record['url'])}
    if record.get('canonical'):
        urls.add(identity(record['canonical']))
    return urls


def changes(before, after):
    keys = ['canonical', 'etag', 'modified']
    diff = [key for key in keys if before.get(key) != after.get(key)]
    return diff or ([] if after.get('etag') or after.get('modified') else ['unverified'])


def allowed(text, url, permission):
    """Advisory only. A positive robots check never grants permission."""
    identity(url)
    rules = RobotFileParser()
    rules.parse(text.splitlines())
    return bool(permission and rules.can_fetch(AGENT, url))


def robots(host):
    if host not in PUBLISHERS:
        raise ValueError('Unknown publication')
    conn = HTTPSConnection(host, timeout=10)
    try:
        conn.request('GET', '/robots.txt', headers={'User-Agent': AGENT + '/1.0', 'Accept': 'text/plain'})
        response = conn.getresponse()
        headers = {key.lower(): value for key, value in response.getheaders()}
        # No redirects, cookies, other paths, compression or unbounded reads.
        body = b''
        if (response.status == 200 and 'retry-after' not in headers
                and headers.get('content-encoding', 'identity') == 'identity'
                and headers.get('content-type', '').split(';')[0].lower() == 'text/plain'
                and int(headers.get('content-length', '0')) <= LIMIT):
            body = response.read(LIMIT + 1)
        return response.status, headers, body
    finally:
        conn.close()


def retry_delay(value):
    if value and value.isdecimal():
        return int(value)
    try:
        return math.ceil(parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError, OSError):
        return 60


def audit(request=robots, wait=time.sleep):
    """Serial, fail closed; retain only policy metadata, never article bodies."""
    report = []
    for host in PUBLISHERS:
        row = {'host': host, 'status': None, 'decision': 'stop'}
        report.append(row)
        delay = 5
        retry = False
        try:
            status, headers, body = request(host)
            row['status'] = status
            if status == 429 or 'retry-after' in headers:
                retry = True
                delay = max(delay, retry_delay(headers.get('retry-after')))
                row['retrySeconds'] = delay
            elif (status == 200 and headers.get('content-type', '').split(';')[0].lower() == 'text/plain'
                  and 0 < len(body) <= LIMIT):
                text = body.decode('utf-8-sig')
                rules = RobotFileParser()
                rules.parse(text.splitlines())
                rate = rules.request_rate(AGENT)
                delay = max(delay, rules.crawl_delay(AGENT) or 0, rate.seconds if rate else 0)
                row.update(etag=headers.get('etag'), modified=headers.get('last-modified'),
                           delay=delay, sitemaps=len(rules.site_maps() or []))
                if rules.can_fetch(AGENT, 'https://' + host + '/') and re.search('(?im)^user-agent:', text):
                    row['decision'] = 'manual'
        except (HTTPException, OSError, ValueError) as exc:
            row['error'] = type(exc).__name__
        if delay > 300:  # defer the rest of this run; never retry within a pilot
            row['deferred'] = True
            break
        if retry or len(report) < len(PUBLISHERS):
            wait(delay)
    return report


# (variable, raw unit) -> SI unit, multiplier, offset. Bounds use only the multiplier.
UNITS = {
    ('flow', 'L/s'): ('m³/s', .001, 0), ('flow', 'CFM'): ('m³/s', .0004719474432, 0),
    ('flow', 'm³/s'): ('m³/s', 1, 0), ('pressure', 'mmH2O'): ('Pa', 9.80665, 0),
    ('pressure', 'Pa'): ('Pa', 1, 0), ('temperature', '°C'): ('K', 1, 273.15),
    ('temperature', 'K'): ('K', 1, 0), ('rise', 'Δ°C'): ('K', 1, 0),
    ('rise', 'ΔK'): ('K', 1, 0), ('power', 'W'): ('W', 1, 0),
}


def number(value):
    return type(value) in (float, int) and math.isfinite(value)


def conversion(variable, unit, value):
    if (variable, unit) not in UNITS or not number(value):
        raise ValueError('Unknown unit, quantity or reading')
    return UNITS[variable, unit]


def to_si(variable, unit, value):
    target, scale, offset = conversion(variable, unit, value)
    return target, value * scale + offset


def compare(a, b):
    """Conservative interval comparison. Never pools results or adjusts the model."""
    if any(r.get('reuse') != 'permitted' for r in (a, b)):
        return 'blocked: reuse'
    if any(r.get('access') != 'page' or not r.get('accessed') for r in (a, b)):
        return 'blocked: access'
    if any(r.get('verification') != 'checked-twice' or not r.get('secondCheck') for r in (a, b)):
        return 'blocked: verification'
    if any(not r.get('url') for r in (a, b)):
        return 'missing: url'
    if source_urls(a) & source_urls(b):
        return 'duplicate'
    fields = ['kind', 'sku', 'revision', 'lab', 'method', 'variable', 'sensor', 'position',
              'ambientC', 'purpose', 'siUnit']
    for field in ['id', 'origin', *fields, *CONDITIONS]:
        x, y = [(r.get('conditions') or {}).get(field) if field in CONDITIONS else r.get(field)
                for r in (a, b)]
        if x in (None, '') or y in (None, ''):
            return 'missing: ' + field
        if field in ('id', 'origin'):
            if x == y:
                return 'duplicate'
        elif x != y or (field == 'kind' and x != 'independent'):
            return 'incompatible: ' + field
    intervals = []
    for r in (a, b):
        bound = r.get('uncertainty')
        if not number(bound) or bound < 0 or not number(r.get('value')):
            return 'missing: reading or uncertainty'
        variable, unit = r['variable'], r.get('rawUnit')
        target, scale, offset = conversion(variable, unit, r['value'])
        if target != r['siUnit']:
            return 'incompatible: siUnit'
        # Preserve the decimal inputs across subtraction, scaling and offset.
        # A floating-point tolerance could hide a real gap between intervals.
        value, radius, factor, shift = (Fraction(str(n)) for n in (r['value'], bound, scale, offset))
        intervals.append(((value - radius) * factor + shift, (value + radius) * factor + shift))
    lower, upper = max(lo for lo, _ in intervals), min(hi for _, hi in intervals)
    return 'conflict' if lower > upper else 'consistent'


def validate(value, rule, name):
    """Check the field types, bounds and closed objects used by the bundled schema."""
    if 'enum' in rule:
        if value not in rule['enum']:
            raise ValueError(name)
        return
    if value is None and 'null' in rule['type']:
        return
    if isinstance(value, dict) and 'object' in rule['type']:
        if set(value) != set(rule['required']):
            raise ValueError(name + ': unexpected or missing fields')
        for key, item in value.items():
            validate(item, rule['properties'][key], name + '.' + key)
    elif isinstance(value, str) and 'string' in rule['type']:
        if not value.strip() or not value.isprintable() or not re.fullmatch(rule.get('pattern', '.+'), value):
            raise ValueError(name)
        if rule.get('format') == 'date' and date.fromisoformat(value).isoformat() != value:
            raise ValueError(name)
        if rule.get('format') == 'uri':
            identity(value)
    elif number(value) and 'number' in rule['type']:
        if not (rule.get('minimum', -math.inf) <= value <= rule.get('maximum', math.inf)
                and value > rule.get('exclusiveMinimum', -math.inf)):
            raise ValueError(name)
    elif type(value) is not bool or rule['type'] != 'boolean':
        raise ValueError(name)


def project(rows):
    """Validate the register before projecting only original, tested, non-numeric notes."""
    seen, urls, roles, cards = set(), {}, {}, []
    if not isinstance(rows, list) or not rows:
        raise ValueError('Expected a nonempty register')
    for r in rows:
        validate(r, SCHEMA, 'record')
        key = r['id']
        if key in seen:
            raise ValueError('Duplicate ID: ' + key)
        seen.add(key)
        for url in source_urls(r):
            if PUBLISHERS[urlsplit(url).netloc] != r['publisher'] or urls.setdefault(url, key) != key:
                raise ValueError('Duplicate URL or publisher mismatch: ' + key)
        if roles.setdefault(r['origin'], r['purpose']) != r['purpose']:
            raise ValueError('Source already used for another purpose: ' + key)
        if r['access'] == 'page' and not (r['accessed'] and r['article']):
            raise ValueError('Missing provenance: ' + key)
        # A missing result does not make the rest of an experiment reusable.
        measurement = ('value', 'conditions', 'ambientC', 'rawUnit', 'siUnit', 'uncertainty', 'extraction')
        if any(r[k] is not None for k in measurement):
            if r['reuse'] != 'permitted' or r['access'] != 'page':
                raise ValueError('Reading without permission or provenance: ' + key)
        if r['value'] is not None:
            if r['purpose'] == 'method' or r['kind'] == 'hypothesis':
                raise ValueError('Reading in method or hypothesis: ' + key)
            if to_si(r['variable'], r['rawUnit'], r['value'])[0] != r['siUnit']:
                raise ValueError('Incorrect SI unit: ' + key)
            if r['extraction'] and (r['extraction']['yUnit'] != r['rawUnit'] or r['uncertainty'] is None
                                    or r['uncertainty'] < r['extraction']['readingError']):
                raise ValueError('Invalid extraction bound: ' + key)
            if r['verification'] != 'pending' and not (r['secondCheck'] and r['verification'] == 'checked-twice'):
                raise ValueError('Unreviewed reading: ' + key)
        if r['product']:
            if (r['kind'] not in ('derivation', 'hypothesis') or r['purpose'] != 'method'
                    or r['reuse'] != 'link-only' or r['verification'] != 'guidance-tested'
                    or r['access'] == 'blocked'
                    or any(c in '<>' or c.isnumeric() for k in ('title', 'tr', 'en', 'keywords') for c in r[k])):
                raise ValueError('Ineligible product note: ' + key)
            cards.append({k: r[k] for k in ('title', 'tr', 'en', 'keywords', 'url')})
    return cards


def load():
    rows = json.loads((DATA / 'evidence.json').read_bytes())
    project(rows)
    return rows


def stage(rows, proposals):
    """Prepare a local review file; no write access to the product or register."""
    existing = {r['id']: r for r in rows}
    pending = []
    seen = set()
    if not isinstance(proposals, list):
        raise ValueError('Expected an array of complete records')
    for r in proposals:
        validate(r, SCHEMA, 'candidate')
        key = r['id']
        if key in seen:
            raise ValueError('Multiple proposals for ' + key)
        seen.add(key)
        old = existing.get(key, {})
        if r != old:
            updated = dict(r, verification='pending', product=False, secondCheck=None)
            existing[key] = updated
            pending.append({'changed': sorted(k for k in r if k not in old or r[k] != old[k]),
                            'http': changes(old, r), 'record': updated})
    project(list(existing.values()))
    return pending


def terms(text):
    text = text.casefold().replace('ı', 'i').replace('\u0307', '')
    return [w for w in re.findall(r'[^\W_]+', text) if w not in ('ve', 'and', 'the')]


def search(rows, query):
    words = terms(query)
    if not words:
        return rows if not query.strip() else []
    fields = ('id', 'publisher', 'article', 'section', 'title', 'tr', 'en', 'keywords', 'sku', 'variable')
    with closing(sqlite3.connect(':memory:')) as db:
        db.execute('CREATE VIRTUAL TABLE notes USING fts5(body)')
        for index, row in enumerate(rows):
            body = ' '.join(terms(' '.join(row[k] or '' for k in fields)))
            db.execute('INSERT INTO notes(rowid,body) VALUES (?,?)', (index, body))
        match = ' AND '.join('"' + word + '"*' for word in words)
        return [rows[i] for i, in db.execute('SELECT rowid FROM notes WHERE notes MATCH ? ORDER BY rank', (match,))]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('query', nargs='*', help='TR/EN search terms (offline)')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--refresh', action='store_true', help='preview monthly checklist, offline')
    mode.add_argument('--check-robots', action='store_true', help='network: four serial robots.txt requests')
    mode.add_argument('--stage', action='store_true', help='candidate JSON array from stdin; pending diff to stdout')
    mode.add_argument('--methods', action='store_true', help='preview eligible product JSON')
    args = parser.parse_args(argv)
    if args.query and (args.stage or args.methods or args.check_robots):
        parser.error('Search terms apply only to offline previews')
    if args.check_robots:
        print(json.dumps(audit(), indent=2))
        return
    rows = load()
    if args.stage or args.methods:
        result = stage(rows, json.load(sys.stdin)) if args.stage else project(rows)
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return
    query = ' '.join(args.query)
    if len(query) > 160:
        parser.error('Maximum query length: 160')
    results = search(rows, query)
    print('Offline preview ·', len(results), '· docs/hardware/sources.md')
    for r in results:
        print(r['id'], r['publisher'], r['access'], r['reuse'], r['verification'], r['url'])
        print(r['tr'], r['en'])
        print(r['limits'], '→', r['code'], '/', r['test'])
        if args.refresh:
            print('Review terms, then check:', {k: r[k] for k in ('canonical', 'etag', 'modified', 'accessed')})


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    try:
        main()
    except ValueError as exc:
        sys.exit('Invalid evidence: ' + str(exc))

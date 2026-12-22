"""Turn the local GitHub response into a compact public snapshot."""
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

AREAS = {
    'Control Plane': ('api/', 'pkg/controller/', 'pkg/webhook/'),
    'Gateway': ('pkg/plugins/', 'pkg/gateway/', 'cmd/plugins/'),
    'KV Cache': ('pkg/cache/', 'pkg/kvevent/', 'aibrix_kvcache/'),
    'Runtime': ('python/aibrix/',),
    'Docs & Examples': ('docs/', 'samples/'),
    'Testing': ('test/',),
    'Delivery': ('.github/workflows/', 'dist/', 'config/'),
}
TITLES = {
    'Control Plane': 'Control Plane Architect', 'Gateway': 'Traffic Maestro',
    'KV Cache': 'Memory Architect', 'Runtime': 'Runtime Engineer',
    'Docs & Examples': 'Knowledge Builder', 'Testing': 'Quality Guardian',
    'Delivery': 'Release Builder',
}


def login(actor):
    if not actor or actor['__typename'] != 'User':
        return None
    name = actor['login']
    return None if name.endswith('[bot]') or name == 'ghost' else name


def aggregate(prs, year):
    def profile():
        return dict(merged=0, reviewed=set(), months=set(), added=0, deleted=0,
                    approvers=Counter(), areas=Counter())

    people = defaultdict(profile)
    for pr in prs:
        author = login(pr['author'])
        merged = pr['mergedAt'] or ''
        approved = set()
        for review in pr['reviews']['nodes']:
            reviewer = login(review['author'])
            when = review['submittedAt']
            if not reviewer or reviewer == author or not when:
                continue
            if when[:4] == year:
                people[reviewer]['reviewed'].add(pr['number'])
                people[reviewer]['months'].add(when[:7])
            if review['state'] == 'APPROVED' and when <= merged:
                approved.add(reviewer)
        if not author or merged[:4] != year:
            continue
        person = people[author]
        person['merged'] += 1
        person['added'] += pr['additions']
        person['deleted'] += pr['deletions']
        person['months'].add(merged[:7])
        person['approvers'].update(approved)
        files = pr['files']
        if not files or len(files['nodes']) != files['totalCount']:
            raise ValueError(f"Incomplete files for PR {pr['number']}")
        for area, prefixes in AREAS.items():
            if any(f['path'].startswith(prefixes) for f in files['nodes']):
                person['areas'][area] += 1

    def top(counts, limit):
        return sorted(counts.items(), key=lambda kv: (-kv[1], kv[0].lower()))[:limit]

    result = {}
    for name, row in people.items():
        row['months'] = len(row['months'])
        row['reviewed'] = len(row['reviewed'])
        row['approvers'] = top(row['approvers'], 5)
        row['areas'] = top(row['areas'], 3)
        role = 'Community Builder' if row['merged'] else 'Code Guardian'
        if row['areas']:
            primary, count = row['areas'][0]
            # Prefer engineering work when it appears in at least half as many PRs.
            for area, n in row['areas']:
                if area in ('Control Plane', 'Gateway', 'KV Cache', 'Runtime') and n * 2 >= count:
                    primary = area
                    break
            role = TITLES[primary]
        row.update(name=name, role=role)
        result[name.lower()] = row
    return result


if __name__ == '__main__':
    year = str(int(sys.argv[1]))
    source = Path('.cache', year + '.json')
    people = aggregate(json.loads(source.read_text()), year)
    if not people:
        raise ValueError('Empty snapshot')
    stamp = datetime.fromtimestamp(source.stat().st_mtime, timezone.utc)
    date = min(stamp.date().isoformat(), year + '-12-31')
    data = dict(date=date, year=year, people=people)
    Path('site', year + '.json').write_text(json.dumps(data, sort_keys=True, indent=1)+'\n')
    print(year, len(people), people.get('googs1025'))

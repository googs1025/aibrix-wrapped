"""Build the public yearbook from merge and review events in UTC."""
import json
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path


def login(actor):
    if not actor or actor['__typename'] != 'User':
        return None
    name = actor['login']
    return None if name.endswith('[bot]') or name == 'ghost' else name


BADGE_RULES = {
    'Year-Round Builder': 'Be active in all 12 months.',
    'Code Guardian': 'Review more than 100 distinct PRs by others.',
    'Ship It': 'Have more than 50 of your PRs merged.',
    'On Fire': 'Be active for at least 6 consecutive months.',
    'Team Player': 'Review PRs by at least 10 different authors.',
    'First Brick': 'Have at least one PR merged this year.',
    'First Review': 'Submit a review on someone else’s PR this year.',
}


def longest_streak(months):
    longest = current = 0
    for month in range(1, 13):
        current = current + 1 if month in months else 0
        longest = max(current, longest)
    return longest


def badges(merged, reviewed, months, authors):
    earned = []
    if len(months) == 12:
        earned.append('Year-Round Builder')
    if reviewed > 100:
        earned.append('Code Guardian')
    if merged > 50:
        earned.append('Ship It')
    if longest_streak(months) >= 6:
        earned.append('On Fire')
    if authors >= 10:
        earned.append('Team Player')
    if merged:
        earned.append('First Brick')
    if reviewed:
        earned.append('First Review')
    return earned


# Current roster, not historical tenure. Verified 2026-12-24 against
# vllm-project/aibrix docs/source/community/community.rst (ace7b1e).
MAINTAINERS = {
    'jeffwan', 'varungup90', 'dwyaneshi', 'zhangjyr',
    'happyandslow', 'xunzhuo', 'googs1025',
}


def yearbook(prs, year):
    def profile():
        return dict(merges=[], reviews=[], months=set(), authors=Counter(),
                    added=0, deleted=0, approvers=Counter())

    people = defaultdict(profile)
    since = {}
    reviewed_prs = set()
    maintainer_prs = set()
    participants = set()
    maintainers = set()
    submissions = maintainer_submissions = 0

    def record(name, when):
        since[name] = min(since.get(name, when[:4]), when[:4])

    for pr in prs:
        author = login(pr['author'])
        merged = pr['mergedAt'] or ''
        if author and merged:
            record(author, merged)
        approved = set()
        first_reviews = {}
        approvals = set()
        for review in pr['reviews']['nodes']:
            reviewer = login(review['author'])
            when = review['submittedAt']
            if not reviewer or reviewer.lower() == (author or '').lower() or not when:
                continue
            record(reviewer, when)
            if when[:4] == year:
                submissions += 1
                reviewed_prs.add(pr['number'])
                participants.add(reviewer)
                if reviewer.lower() in MAINTAINERS:
                    maintainer_prs.add(pr['number'])
                    maintainer_submissions += 1
                    maintainers.add(reviewer)
                if review['state'] == 'APPROVED':
                    approvals.add(reviewer)
                people[reviewer]['months'].add(int(when[5:7]))
                first_reviews[reviewer] = min(when, first_reviews.get(reviewer, when))
            if review['state'] == 'APPROVED' and when <= merged:
                approved.add(reviewer)
        for reviewer, when in first_reviews.items():
            people[reviewer]['reviews'].append((when, pr['number'], pr['title']))
            if author:
                people[reviewer]['authors'][author] += 1
            if reviewer in approvals:
                people[reviewer]['approved'] = people[reviewer].get('approved', 0) + 1
        if not author or merged[:4] != year:
            continue
        person = people[author]
        person['merges'].append((merged, pr['number'], pr['title']))
        person['added'] += pr['additions']
        person['deleted'] += pr['deletions']
        person['months'].add(int(merged[5:7]))
        person['approvers'].update(approved)

    def monthly(events):
        counts = Counter(int(timestamp[5:7]) for timestamp, _, _ in events)
        return [counts[i] for i in range(1, 13)]

    result = {}
    for name, row in people.items():
        merges = row.pop('merges')
        reviews = row.pop('reviews')
        months = row.pop('months')
        date, number, title = min(merges or reviews)
        row['first'] = dict(date=date[:10], number=number, title=title)
        if reviews:
            row['maintainer'] = name.lower() in MAINTAINERS
            row.setdefault('approved', 0)
            row['topAuthors'] = sorted(row['authors'].items(),
                                       key=lambda x: (-x[1], x[0].lower()))[:4]
        row['authors'] = len(row['authors'])
        row['streak'] = longest_streak(months)
        row['badges'] = badges(len(merges), len(reviews), months, row['authors'])
        row['monthly'] = dict(merged=monthly(merges), reviewed=monthly(reviews))
        row['approvers'] = sorted(row['approvers'].items(),
                                  key=lambda item: (-item[1], item[0].lower()))[:5]
        row.update(name=name, since=since[name], months=len(months), merged=len(merges), reviewed=len(reviews))
        result[name.lower()] = row
    summary = {
        'reviewers': len(participants), 'prs': len(reviewed_prs), 'submissions': submissions,
        'maintainers': len(maintainers), 'maintainerPRs': len(maintainer_prs),
        'maintainerSubmissions': maintainer_submissions,
    }
    return result, summary


def aggregate(prs, year):
    return yearbook(prs, year)[0]


if __name__ == '__main__':
    year = str(int(sys.argv[1]))
    source = Path('.cache', year + '.json')
    people, summary = yearbook(json.loads(source.read_text()), year)
    if not people:
        raise ValueError('Empty snapshot')
    stamp = datetime.fromtimestamp(source.stat().st_mtime, timezone.utc)
    date = min(stamp.date().isoformat(), year + '-12-31')
    data = dict(date=date, year=year, people=people, rules=BADGE_RULES, reviews=summary)
    Path('site', year + '.json').write_text(json.dumps(data, sort_keys=True, indent=1)+'\n')
    print(year, len(people), 'contributors')

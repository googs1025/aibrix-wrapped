import json
import unittest
from pathlib import Path
from build import aggregate, badges, BADGE_RULES, longest_streak, yearbook


def pr(number, month, review_months):
    return dict(number=number, title=f"PR {number}", author={'login':'author', '__typename':'User'},
                mergedAt=f'2026-{month:02}-09T00:00:00Z', additions=5, deletions=3,
                reviews=dict(nodes=[dict(state='APPROVED', author={'login':'reader','__typename':'User'},
                                         submittedAt=f'2026-{m:02}-01T00:00:00Z')
                                    for m in review_months]))


class Yearbook(unittest.TestCase):
    def test_months_and_first(self):
        people = aggregate([pr(1, 9, [8, 7]), pr(2, 3, [4])], '2026')
        author, reader = people['author'], people['reader']
        self.assertEqual(author['first']['number'], 2)
        self.assertEqual(author['monthly']['merged'][2], 1)
        self.assertEqual(author['approvers'], [('reader', 1)])
        self.assertEqual(reader['first']['date'], '2026-04-01')
        self.assertEqual(reader['months'], 3)
        self.assertEqual(reader['monthly']['reviewed'][6:8], [1, 0])
        self.assertEqual(reader['reviewed'], 2)
        self.assertEqual(reader['badges'], ['First Review'])

    def test_since(self):
        early = pr(3, 8, [7])
        early['mergedAt'] = '2025-08-01T00:00:00Z'
        early['reviews']['nodes'][0]['submittedAt'] = '2024-12-03T00:00:00Z'
        rows = aggregate([pr(4, 1, [1]), early], '2026')
        self.assertEqual(rows['reader']['since'], '2024')
        self.assertEqual(rows['author']['since'], '2025')
        self.assertEqual(rows['author']['merged'], 1)
        self.assertEqual(rows['reader']['reviewed'], 1)

    def test_exclusions(self):
        item = pr(1, 3, [1, 1, 2, 2])
        a, b, c, d = item['reviews']['nodes']
        a['author'] = item['author']
        b['author']['__typename'] = 'Bot'
        c['submittedAt'] = None
        d['submittedAt'] = '2025-12-01T00:00:00Z'
        self.assertEqual(list(aggregate([item], '2026')), ['author'])

    def test_review_impact(self):
        a, b = pr(1, 4, [1, 2]), pr(2, 2, [3])
        b['reviews']['nodes'][0]['state'] = 'COMMENTED'
        a['reviews']['nodes'].append(dict(state='APPROVED', submittedAt='2026-01-02',
                                         author={'login': 'Jeffwan', '__typename': 'User'}))
        people, counts = yearbook([a, b], '2026')
        self.assertEqual(counts, dict(prs=2, reviewers=2, submissions=4,
                                      maintainers=1, maintainerPRs=1, maintainerSubmissions=1))
        self.assertEqual(people['reader']['topAuthors'], [('author', 2)])
        self.assertEqual(people['reader']['approved'], 1)
        self.assertEqual(people['reader']['authors'], 1)
        self.assertNotIn('topAuthors', people['author'])
        self.assertTrue(people['jeffwan']['maintainer'])

    def test_badges(self):
        self.assertEqual(badges(50, 100, {1,2,3,5,6,7}, 9), ['First Brick', 'First Review'])
        self.assertEqual(badges(51, 101, set(range(7,13)), 10),
                         ['Code Guardian','Ship It','On Fire','Team Player','First Brick','First Review'])
        self.assertEqual(badges(0, 12, set(range(1,13)), 10),
                         ['Year-Round Builder','On Fire','Team Player','First Review'])
        self.assertEqual(badges(51,101,set(range(1,13)),10),list(BADGE_RULES))
        self.assertEqual(longest_streak({1,2,3,6,7,8,9,10,11,12}),7)
        self.assertEqual(longest_streak({1,2,3,10,11,12}),3)

    def test_snapshots(self):
        for year in ('2025','2026'):
            data = json.loads(Path('site',year+'.json').read_text())
            self.assertEqual(data['year'], year)
            self.assertTrue(data['people'])
            reviewers = [p for p in data['people'].values() if p['reviewed']]
            self.assertEqual(data['reviews']['reviewers'], len(reviewers))
            self.assertEqual(data['reviews']['maintainers'], sum(p['maintainer'] for p in reviewers))
            for row in reviewers:
                self.assertLessEqual(row['approved'], row['reviewed'])
                self.assertLessEqual(sum(n for _, n in row['topAuthors']), row['reviewed'])
            for key, p in data['people'].items():
                self.assertTrue('2024' <= p['since'] <= year)
                self.assertEqual(key, p['name'].lower())
                self.assertTrue(1 <= p['months'] <= 12)
                self.assertTrue(1 <= len(p['badges']) <= 7)
                self.assertTrue(set(p['badges']) <= data['rules'].keys())
                self.assertTrue(1 <= p['streak'] <= p['months'])
                self.assertTrue(p['authors'] <= p['reviewed'])
                self.assertTrue(p['first']['date'].startswith(year+'-'))
                self.assertGreater(p['first']['number'], 0)
                for field in ('merged','reviewed'):
                    self.assertEqual(len(p['monthly'][field]), 12)
                    self.assertEqual(sum(p['monthly'][field]), p[field])
                for _, n in p['approvers']:
                    self.assertTrue(0 < n <= p['merged'])

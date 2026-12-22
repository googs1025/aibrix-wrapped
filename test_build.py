import json
import unittest
from pathlib import Path
from build import aggregate


class Yearbook(unittest.TestCase):
    def test_counts(self):
        def review(user, state='APPROVED', when='2026-01-01', kind='User'):
            return dict(author={'login':user, '__typename':kind},
                        submittedAt=when, state=state)

        reviews = [review('A'), review('B'), review('B'), review('C', 'COMMENTED'),
                   review('D', when=None), review('E', when='2026-03-01'),
                   review('bot', kind='Bot')]
        pr = dict(number=1, author=reviews[0]['author'], mergedAt='2026-02-01',
                  additions=42, deletions=7, reviews=dict(nodes=reviews),
                  files=dict(totalCount=2, nodes=[dict(path='docs/a'),dict(path='docs/b')]))
        result = aggregate([pr], '2026')
        self.assertEqual(set(result), {'a','b','c','e'})
        self.assertEqual(result['a']['reviewed'], 0)
        self.assertEqual(result['a']['approvers'], [('B',1)])
        self.assertEqual(result['a']['areas'], [('Docs & Examples',1)])
        self.assertEqual(result['b']['reviewed'], 1)
        self.assertEqual(result['c']['merged'], 0)
        pr['files']['totalCount'] = 3
        with self.assertRaises(ValueError):
            aggregate([pr], '2026')

    def test_snapshots(self):
        for year in ['2025','2026']:
            data = json.loads(Path('site',year+'.json').read_text())
            self.assertEqual(data['year'], year)
            self.assertIn('googs1025', data['people'])
            for key, p in data['people'].items():
                self.assertEqual(key,p['name'].lower())
                self.assertTrue(1 <= p['months'] <= 12)
                self.assertGreater(p['merged']+p['reviewed'],0)
                for _,n in p['areas']+p['approvers']:
                    self.assertTrue(0<n<=p['merged'])

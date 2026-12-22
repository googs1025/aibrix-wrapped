import json
import unittest
from pathlib import Path
from build import aggregate
from components import classify, patch_topics, TITLES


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
                  files=dict(totalCount=2, nodes=[dict(path='docs/model-claim.rst'),dict(path='samples/modelclaim/demo.yaml')]))
        result = aggregate([pr], '2026')
        self.assertEqual(set(result), {'a','b','c','e'})
        self.assertEqual(result['a']['reviewed'], 0)
        self.assertEqual(result['a']['approvers'], [('B',1)])
        self.assertEqual(result['a']['areas'], [('Model Management', 1)])
        self.assertEqual(result['a']['features']['Model Management'], ['ModelClaim'])
        self.assertEqual(dict(result['a']['types']), {'Documentation': 1, 'Examples': 1})
        self.assertEqual(result['b']['types'], [('Review', 1)])
        self.assertEqual(result['b']['reviewed'], 1)
        self.assertEqual(result['c']['merged'], 0)
        pr['files']['totalCount'] = 3
        with self.assertRaises(ValueError):
            aggregate([pr], '2026')

    def test_components(self):
        cases = {
            'Model Management': 'docs/source/features/model-warmup.rst',
            'Workload Orchestration': 'docs/source/designs/aibrix-stormservice.rst',
            'Autoscaling': 'docs/source/features/autoscaling/metric-based-autoscaling.rst',
            'Gateway & Routing': 'test/e2e/routing_strategy_test.go',
            'KV Cache': 'samples/kv-event-sync/README.md',
            'Inference Runtime': 'python/aibrix/aibrix/runtime/app.py',
            'Observability': 'pkg/metrics/metrics.go',
            'Batch Inference': 'docs/source/features/batch-api.rst',
            'Developer Platform': 'apps/console/api/server.go',
            'Infrastructure': 'dist/chart/Chart.yaml',
            'Community': 'docs/source/community/community.rst',
        }
        self.assertEqual(set(cases), set(TITLES))
        for name, path in cases.items():
            with self.subTest(path=path):
                hits, _ = classify({'files': {'nodes': [{'path': path}]}})
                self.assertEqual({a for a, _ in hits}, {name})

    def test_cross_module_and_metadata(self):
        paths = ['pkg/controller/modelclaim/controller.go', 'test/integration/modelclaim_test.go',
                 'docs/model-claim.rst', 'samples/stormservice/app.yaml',
                 'pkg/client/modeladapter.go', '.github/workflows/stormservice.yml']
        pr = {'files': {'nodes': [{'path': p} for p in paths]},
              'labels': {'nodes': [{'name': 'area/gateway'}]}}
        hits, formats = classify(pr)
        self.assertEqual(hits, {('Model Management', 'ModelClaim'),
                                ('Workload Orchestration', 'StormService')})
        self.assertEqual(formats, {'Testing', 'Code', 'Documentation', 'Examples', 'CI/CD'})
        pr['files']['nodes'] = [{'path': 'docs/guide.rst'}]
        self.assertIn(('Gateway & Routing', 'Gateway'), classify(pr)[0])
        pr['title'] = 'Document RoleSet'
        self.assertEqual(classify(pr)[0], {('Workload Orchestration', 'RoleSet')})
        self.assertFalse(classify({'files': {'nodes': [{'path': 'pkg/cache/cache_init.go'}]}})[0])

    def test_doc_and_sample_fallback(self):
        headings = patch_topics('docs/guide.rst', '+StormService guide\n+==================\n+mentions ModelClaim')
        self.assertEqual(headings, ['StormService guide'])
        kinds = patch_topics('samples/demo.yaml', '+kind: PodAutoscaler\n+name: gateway')
        pr = {'files': {'nodes': [{'path': 'docs/guide.rst'}, {'path': 'samples/demo.yaml'}]},
              'topics': headings + kinds}
        hits, formats = classify(pr)
        self.assertEqual(formats, {'Examples', 'Documentation'})
        self.assertEqual({a for a, _ in hits}, {'Workload Orchestration', 'Autoscaling'})

    def test_snapshots(self):
        for year in ['2025','2026']:
            data = json.loads(Path('site',year+'.json').read_text())
            self.assertEqual(data['year'], year)
            self.assertTrue(data["people"])
            for key, p in data['people'].items():
                self.assertEqual(key,p['name'].lower())
                self.assertTrue(1 <= p['months'] <= 12)
                self.assertGreater(p['merged']+p['reviewed'],0)
                self.assertTrue(all(a in TITLES for a, _ in p['areas']))
                self.assertEqual(set(p['features']), {a for a, _ in p['areas']})
                for kind, count in p['types']:
                    self.assertTrue(0 < count <= p['reviewed' if kind == 'Review' else 'merged'])
                if p['areas']:
                    self.assertEqual(p['role'], TITLES[p['areas'][0][0]])
                for _,n in p['areas']+p['approvers']:
                    self.assertTrue(0<n<=p['merged'])

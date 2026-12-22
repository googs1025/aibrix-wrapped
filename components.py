"""Functional areas and contribution formats are independent, per-PR sets."""
import re

# Each specific feature belongs to one area. Patterns accept e.g. ModelWarmup,
# model-warmup.rst, model_warmup_test.go and "model warmup" in a PR title.
AREAS = {
    'Model Management': ('Control Plane Architect', {
        'ModelClaim': 'modelclaim', 'ModelWarmup': 'modelwarmup',
        'Model Adapter': 'modeladapter|loradynamic|loraadapter|samples/adapter/',
    }),
    'Workload Orchestration': ('Service Orchestrator', {
        'StormService': 'stormservice', 'RoleSet': 'roleset',
        'PodSet': 'podset', 'RayCluster': 'raycluster',
    }),
    'Autoscaling': ('Elasticity Engineer', {
        'PodAutoscaler': 'podautoscal', 'KPA': r'\bkpa\b', 'APA': r'\bapa\b',
        'Scaling Metrics': 'scalingmetrics|externalmetrics',
    }),
    'Gateway & Routing': ('Traffic Maestro', {
        'Gateway': 'gateway|cmd/plugins/', 'Routing': 'routing|router|trafficdrain',
        'Prefix Cache': 'prefixcache|prefixrouting',
    }),
    'KV Cache': ('Memory Architect', {
        'KV Events': 'kvevent', 'Cache Offloading': 'kvcacheoffload',
        'KV Cache': 'kvcache',
    }),
    'Inference Runtime': ('Runtime Engineer', {
        'Model Download': 'modeldownload|/downloader/',
        'Engine Integration': 'vllm|sglang|tensorrt|multiengine',
        'Runtime': r'\bruntime\b',
    }),
    'Observability': ('Observability Engineer', {
        'Metrics': 'pkg/metrics/|prometheus|/observability/metrics|python/aibrix/aibrix/metrics/',
        'Monitoring': 'grafana|monitoring', 'Tracing': 'opentelemetry|tracing',
    }),
    'Batch Inference': ('Batch Engineer', {
        'Batch API': 'batchapi', 'Batch Processing': 'batchprocessing|/batch/',
    }),
    'Developer Platform': ('Developer Tools Builder', {
        'Console': 'apps/console/|cmd/console/', 'CLI': r'\bcli\b',
        'Portal': 'apps/portal/', 'Chat': 'apps/chat/',
    }),
    'Infrastructure': ('Infrastructure Builder', {
        'Helm': 'dist/chart/|helm', 'Deployment': 'deployment/|kustomiz|/installation/|installationguide',
        'Build': 'build/|makefile', 'CI/CD': 'cicd|githubactions',
    }),
    'Community': ('Community Builder', {
        'Governance': 'governance|/community/|agents.md|security.md',
        'Contributor Guide': 'contributing|contributorguide',
    }),
}
TITLES = {name: title for name, (title, _) in AREAS.items()}
RULES = [(area, feature, re.compile(pattern)) for area, (_, features) in AREAS.items()
         for feature, pattern in features.items()]
GENERAL = {
    'Autoscaling': 'autoscal|scalingperformance',
    'Observability': 'observability',
    'Batch Inference': 'batchinference|area/batch',
    'Workload Orchestration': 'area/orchestration',
    'Infrastructure': 'area/installation',
}


def matches(value):
    raw = value.lower()
    value = re.sub(r'[-_ ]', '', raw)
    found = {(area, feature) for area, feature, rule in RULES if rule.search(value)}
    for token in re.findall(r'\b(kpa|apa|cli|runtime)\b', raw):
        found.update((a, f) for a, f, rule in RULES if rule.fullmatch(token))
    return found | {(area, '') for area, pattern in GENERAL.items() if re.search(pattern, value)}


def format_of(path):
    if path.startswith('samples/'):
        return 'Examples'
    if path.startswith('docs/') or path.endswith(('.md', '.rst', '.po')):
        return 'Documentation'
    if path.startswith(('test/', 'tests/')) or '/tests/' in path or path.endswith('_test.go'):
        return 'Testing'
    if path.startswith(('.github/', 'dist/', 'build/', 'deployment/', 'config/')) or path == 'Makefile':
        return 'CI/CD'
    return 'Code'


def classify(pr):
    hits, formats, fallback = set(), set(), set()
    for file in pr['files']['nodes']:
        path = file['path']
        if path.startswith(('pkg/client/', 'config/crd/')) or 'zz_generated.' in path:
            continue
        kind = format_of(path)
        formats.add(kind)
        hits.update(matches(path))
        if path.startswith('python/aibrix/aibrix/'):
            fallback.add(('Inference Runtime', 'Runtime'))
        if kind == 'CI/CD' or path.startswith(('hack/', 'test/framework/', 'scripts/')):
            fallback.add(('Infrastructure', 'CI/CD' if path.startswith('.github/workflows/') else ''))
        if path in ('README.md', 'CONTRIBUTING.md') or path.startswith((
                'docs/source/community/', 'docs/source/development/', 'docs/source/getting_started/quickstart')):
            fallback.add(('Community', ''))

    # Only use metadata to disambiguate general paths. A broad repository label
    # must not reclassify a clearly named feature.
    secondary = {'Community', 'Infrastructure'}
    if not any(area not in secondary for area, _ in hits):
        title = matches(pr.get('title', ''))
        labels = {pair for label in pr.get('labels', {}).get('nodes', [])
                  if label['name'].startswith('area/') for pair in matches(label['name'])}
        hits.update(title or labels or fallback)
    if not hits:
        for topic in pr.get('topics', []):
            hits.update(matches(topic))
    specific = {pair for pair in hits if pair[0] not in secondary}
    return specific or hits, formats


def patch_topics(filename, patch):
    """Only inspect changed headings and resource kinds, not incidental prose."""
    lines = [line[1:] for line in patch.splitlines() if line.startswith('+')]
    if filename.endswith(('.yaml', '.yml')):
        return [s for s in lines if re.match(r'^kind:\s+\w+', s)]
    if filename.endswith(('.md', '.mdx')):
        return [s for s in lines if re.match(r'^#{1,6}\s+', s)]
    if filename.endswith('.rst'):
        return [s for s, underline in zip(lines, lines[1:])
                if re.fullmatch(r'[=~^*-]{3,}', underline.strip())]
    return []

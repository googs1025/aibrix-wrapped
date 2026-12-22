"""Collect public PRs via gh; store raw responses outside the published site."""
import json
import subprocess
import sys
import time
from pathlib import Path

from components import classify, patch_topics

CACHE = Path('.cache')
FIELDS = """number title labels(first:100){nodes{name}} updatedAt author { login __typename } mergedAt additions deletions
 files(first:100){totalCount nodes{path} pageInfo{hasNextPage endCursor}}
 reviews(first:100){nodes{state submittedAt author{login __typename}} pageInfo{hasNextPage endCursor}}"""
REPO = 'repository(owner:"vllm-project",name:"aibrix")'

def query(body):
    for delay in (1, 3, 8):
        p = subprocess.run(['gh','api','graphql','-f','query=query{'+REPO+'{'+body+'}}'],
                           capture_output=True, text=True, timeout=120)
        if p.returncode == 0:
            return json.loads(p.stdout)['data']['repository']
        print(p.stderr[:200], file=sys.stderr)
        time.sleep(delay)
    raise RuntimeError(p.stdout[:400])

def after(page):
    return ',after:'+json.dumps(page['pageInfo']['endCursor'])

def complete(pr, key, fields):
    page = pr[key]
    while page and page['pageInfo']['hasNextPage']:
        page = query('pullRequest(number:%d){%s(first:100%s){nodes{%s} pageInfo{hasNextPage endCursor}}}' %
                     (pr['number'],key,after(page),fields))['pullRequest'][key]
        pr[key]['nodes'].extend(page['nodes'])

def supplement(pr):
    hits, formats = classify(pr)
    if hits or not formats.intersection({'Documentation', 'Examples'}):
        return
    endpoint = f"repos/vllm-project/aibrix/pulls/{pr['number']}/files?per_page=100"
    try:
        result = subprocess.run(['gh', 'api', '--paginate', '--slurp', endpoint],
                                capture_output=True, text=True, timeout=90, check=True)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        print(f"Optional patch unavailable for #{pr['number']}", file=sys.stderr)
        return
    pr['topics'] = [topic for page in json.loads(result.stdout) for file in page
                    for topic in patch_topics(file['filename'], file.get('patch') or '')]


def collect(year):
    CACHE.mkdir(exist_ok=True)
    cursor = ''
    prs = {}
    while True:
        page = query('pullRequests(first:45,orderBy:{field:UPDATED_AT,direction:DESC}'+cursor+
                     '){nodes{'+FIELDS+'} pageInfo{hasNextPage endCursor}}')['pullRequests']
        for pr in page['nodes']:
            if pr['updatedAt'][:4] < year:
                break
            complete(pr,'reviews','state submittedAt author{login __typename}')
            if (pr['mergedAt'] or '')[:4] == year:
                complete(pr,'files','path')
                supplement(pr)
            prs[pr['number']] = pr
        print(len(prs), page['nodes'][-1]['updatedAt'], flush=True)
        if not page['pageInfo']['hasNextPage'] or page['nodes'][-1]['updatedAt'][:4] < year:
            break
        cursor = after(page)
    dest = CACHE / (year+'.json')
    dest.with_suffix('.tmp').write_text(json.dumps(list(prs.values())))
    dest.with_suffix('.tmp').replace(dest)

if __name__ == '__main__':
    collect(str(int(sys.argv[1])))

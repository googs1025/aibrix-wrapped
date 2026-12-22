# AIBrix Wrapped

[Open the yearbook](https://googs1025.github.io/aibrix-wrapped/) · [Example card](https://googs1025.github.io/aibrix-wrapped/?year=2026&user=googs1025)

An independent community project for contributors to [vllm-project/aibrix](https://github.com/vllm-project/aibrix). Enter a GitHub username, choose 2025 or 2026, then download a 1080 × 1350 PNG or copy the card link. Touch devices with Web Share can share an image or link directly.

Each square on the contributor wall represents one person. Brighter colors mean more months with a merge or review. Hover to explore, click or tap to pin a profile, then select **View card**. Typing an exact username highlights its square. Clearing the input resets the selection.

## Run locally

With Python 3.10 or newer, run the following from the repository root and open http://127.0.0.1:8834/.

```sh
python3 -m unittest -v
python3 -m http.server 8834 --bind 127.0.0.1 --directory site
```

No account, token or build step is needed to view the committed snapshots. The browser looks up usernames locally. Images load from GitHub's avatar service and fall back to initials if unavailable. Card links include the public username and year. The AIBrix image comes from the [community profile](https://github.com/aibrix).

## Refresh public data

With GitHub CLI authenticated, run these commands from the root. Replace 2026 with 2025 to rebuild the previous edition.

```sh
python3 collect.py 2026
python3 build.py 2026
python3 -m unittest -v
```

Only publish the site directory. Raw responses stay in the ignored .cache directory. GitHub Pages uses the Actions publishing source. Main branch pushes publish the committed snapshots. The scheduled workflow (20:17 UTC) and manual dispatch refresh 2026 before deployment, without writing to the repository. Refresh the committed snapshot before a new release to avoid reverting to older numbers.

## What counts

- UTC calendar years. We scan public PRs ordered by last update and paginate their reviews and changed paths. Missing identities, bot accounts identified by GitHub and self-reviews are excluded.
- Merged PRs count by merge date. Additions and deletions sum GitHub's per-PR diff totals including docs, generated files and tests.
- Reviews count distinct PRs by other authors with a submitted review during the year, including comment reviews. Ordinary issue comments do not count. An active month contains at least one merge or submitted review.
- Up to five approvers appear by distinct merged PRs with a recorded approval by merge time. Multiple people may approve one PR. GitHub may later dismiss or remove reviews.
- Top Components ranks up to three functional areas by distinct merged PRs. Each PR counts once per area, even when both a guide and tests mention the feature. Up to three subfeatures appear per area. Ties sort alphabetically. The leading area gives the informal title.
- [Feature rules](components.py) recognize named components across implementation, documentation, samples, tests and workflows. Generated client and CRD paths are skipped. PR titles and area labels help with generic paths. For otherwise unmatched documentation and samples, the collector checks added headings and YAML resource kinds when GitHub supplies a patch. Shared infrastructure and community paths are fallbacks. Unmatched changes still count toward totals. File names are evidence of a topic, not a measure of effort or ownership.
- Contribution Types lists the formats touched by merged PRs plus Review for submitted reviews of other authors' work. Review-only contributors receive Code Guardian.
- Data reflects public records available at collection time. Names, approvals and totals may change. Report discrepancies in this repository with a public PR link and year.

## Smoke test

Check a mixed-case username with an optional @, unknown ID, review-only contributor, long username and contributor without approvers. Switch years and open a copied link in another tab. Verify the downloaded PNG dimensions and on mobile check scrolling, touch targets and sharing. Test with avatar requests blocked to verify offline fallback.

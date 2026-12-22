# AIBrix Wrapped

[Open the yearbook](https://googs1025.github.io/aibrix-wrapped/) · [Example card](https://googs1025.github.io/aibrix-wrapped/?year=2026&user=googs1025)

An independent community project for contributors to [vllm-project/aibrix](https://github.com/vllm-project/aibrix). Enter a GitHub username, choose 2025 or 2026, then download a 1080 px wide PNG or copy the card link. Touch devices with Web Share can share an image or link directly.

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

- UTC calendar years. We scan public PRs ordered by last update and paginate their reviews. Missing identities, bot accounts identified by GitHub and self-reviews are excluded.
- Merged PRs count by merge date. Additions and deletions sum GitHub's per-PR diff totals including docs, generated files and tests.
- Reviews count distinct PRs by other authors with a submitted review during the year, including comment reviews. Ordinary issue comments do not count. An active month contains at least one merge or submitted review.
- Up to five approvers appear by distinct merged PRs with a recorded approval by merge time. Multiple people may approve one PR. GitHub may later dismiss or remove reviews.
- Monthly activity counts a reviewed PR once in the month of the first submitted review that year. Later reviews still count for active months. First Brick links to the earliest merge in the selected year. People with no merges get their earliest review instead.
- All seven badges can be unlocked independently. Select Achievements for the full list and personal progress. The PNG shows up to three badges in priority order. Year-Round Builder requires all 12 active months, Code Guardian more than 100 distinct PRs reviewed, Ship It more than 50 merges, On Fire at least six consecutive active months, and Team Player reviews for at least ten distinct authors. First Brick and First Review mark at least one merged PR and at least one submitted review of another author’s PR respectively.
- Data reflects public records available at collection time. Names, approvals and totals may change. Report discrepancies in this repository with a public PR link and year.

## Smoke test

Check a mixed-case username with an optional @, unknown ID, review-only contributor, long username and contributor without approvers. Switch years and open a copied link in another tab. Verify the downloaded PNG dimensions and on mobile check scrolling, touch targets and sharing. Test with avatar requests blocked to verify offline fallback.

# Runbook: Vercel deploy

Production `https://learn.limmengty.com`, built and deployed by **Vercel's Git integration** (project `mengty199s-projects/mengty-learns`).
Every push to `main` becomes a production deployment; every pull request gets a preview URL. GitHub Actions only checks and releases (`.github/workflows/release.yml`).
History: the site ran on Cloudflare Workers with OpenNext until 2026-12-16 (`CLOUDFLARE-WORKERS-PLAN.md`, superseded).

## 1. Setup (owner, once)

| # | Task | Notes |
|---|---|---|
| O1 | The Vercel project is connected to `mt-learns/mengty-learns`, production branch `main` | Framework preset Next.js; build command from `package.json` (`pnpm build`) |
| O2 | ✅ Done 2026-12-27: `learn.limmengty.com` added in Vercel → Project → Settings → Domains | |
| O3 | ✅ Done 2026-12-27: Cloudflare DNS has a DNS-only CNAME for `learn` to Vercel | Production is https://learn.limmengty.com/; `mengty-learns.vercel.app` still works as a fallback |
| O4 | ✅ Done 2026-12-27: Worker `mengty-learns` deleted (its custom domain and DNS record went with it) and the `CLOUDFLARE_*` GitHub secrets deleted | |

## 2. Check the domain and headers

```bash
B=https://learn.limmengty.com
curl -sI $B/ | grep -iE "^HTTP|^server|content-security-policy|strict-transport|x-content-type|referrer-policy|permissions-policy|x-frame-options"
curl -sI $B/sw.js | grep -iE "^HTTP|^cache-control|^service-worker-allowed"   # no-cache, Service-Worker-Allowed: /
curl -s -o /dev/null -w "%{http_code}\n" $B/this-page-does-not-exist/          # 404
```

Expected: `200`, `server: Vercel`, and all six security headers from `lib/security-headers.mjs` (applied by `next.config.mjs` to pages and static files). Ctrl+K search works, and the console shows no CSP reports on `/`, `/docs/`, `/review/` and `/radar/`.

## 3. Roll back

Vercel → Project → Deployments → pick the last good production deployment → **Instant Rollback** (or "Promote to Production"). Then revert the bad commit on `main` and ship the fix as the next PATCH release (section 5). A later push to `main` deploys again, so fix `main` before merging anything else.

## 4. Local preview and QA

```bash
pnpm preview                       # next build, then next start on http://localhost:8787
node scripts/qa-axe.mjs            # axe against the running server
pnpm exec lhci autorun             # Lighthouse, thresholds in lighthouserc.json
```

Quality Gates (`quality.yml`) run the same Lighthouse and axe checks in CI against `next start`.

## 5. Releases

Rule: AGENTS.md section 8. Vercel deploys `main`; a release records what production serves.

1. **Prepare:** GitHub → Actions → **Prepare release** → *Run workflow* → pick `patch`, `minor` or `major`. It pushes `release/vX.Y.Z` with the commit `chore(release): vX.Y.Z`, starts CI and Quality Gates on it, and opens the pull request. If Actions may not open pull requests in this repository, the run summary has a link to open it.
2. **Review:** CI and Quality Gates are green on the branch, and its Vercel preview looks right.
3. **Merge** the pull request. Vercel deploys `main` to production.
4. **Release runs by itself** (`release.yml`): lint, typecheck, test and build on the merged commit, then it waits for the commit's `Vercel` status to be success, checks that `https://learn.limmengty.com/sw-manifest.json` serves `X.Y.Z`, and creates the tag `vX.Y.Z` and the GitHub Release with generated notes and the Vercel deployment link.

```bash
gh workflow run prepare-release.yml -f bump=minor      # same as step 1, from a terminal
gh run watch $(gh run list --workflow release.yml --limit 1 --json databaseId -q '.[0].databaseId')
gh release view v0.5.0
curl -s https://learn.limmengty.com/sw-manifest.json | grep '"version"'
```

If the Release run fails at the Vercel or production step, fix the cause and re-run the failed jobs; the tag is only created at the end.
Pushing a tag `vX.Y.Z` by hand still works (same checks). For an old tag without a GitHub Release, run **Release** from the Actions tab with that tag: it checks and builds that commit and creates the missing release, without the production checks.
If the last step fails with `HTTP 403: Resource not accessible by integration`, the released commit itself changes a file in `.github/workflows/`, and the Actions token may not create a release there. The checks already passed, so the lead creates it with their own login: `gh release create vX.Y.Z --verify-tag --title vX.Y.Z --generate-notes` (this happened for `v0.4.1`).
Once a release exists, its tag is permanent.

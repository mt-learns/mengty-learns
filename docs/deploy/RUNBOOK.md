# Runbook: Vercel deploy

Production `https://learn.limmengty.com`, built and deployed by **Vercel's Git integration** (project `mengty199s-projects/mengty-learns`).
Every push to `main` becomes a production deployment; every pull request gets a preview URL. GitHub Actions only checks and releases (`.github/workflows/release.yml`).
History: the site ran on Cloudflare Workers with OpenNext until 2026-12-16 (`CLOUDFLARE-WORKERS-PLAN.md`, superseded).

## 1. Setup (owner, once)

| # | Task | Notes |
|---|---|---|
| O1 | The Vercel project is connected to `mt-learns/mengty-learns`, production branch `main` | Framework preset Next.js; build command from `package.json` (`pnpm build`) |
| O2 | Add `learn.limmengty.com` in Vercel → Project → Settings → Domains | Vercel shows the DNS record to create |
| O3 | Point DNS for `learn.limmengty.com` at Vercel, as the dashboard says | While the name still points at the old Cloudflare Worker, production stays on the old site |
| O4 | ✅ Done 2026-12-27: Worker `mengty-learns` deleted (its custom domain and DNS record went with it) and the `CLOUDFLARE_*` GitHub secrets deleted | `learn.limmengty.com` has no DNS record until O2/O3 point it at Vercel |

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

Rule: AGENTS.md section 8. Vercel already deployed `main`; the tag records the release.

```bash
# on main, after CI, Quality Gates and the Vercel deployment are green
npm pkg set version=0.5.0                       # MAJOR.MINOR.PATCH, see AGENTS.md section 8
git commit -am "chore(release): v0.5.0"
git push origin main
git tag -a v0.5.0 -m "v0.5.0"
git push origin v0.5.0
gh run watch $(gh run list --workflow release.yml --limit 1 --json databaseId -q '.[0].databaseId')
gh release view v0.5.0
```

The Release workflow checks that the tag equals `package.json` `version` and is on `main`, runs lint, typecheck, test and build, then creates the GitHub Release. Once a release exists, its tag is permanent.

# Research portfolio handoff

This work was developed on `research-blogs` from `origin/main`. Federated Triage uses the portfolio navigation, styling and Vercel build.

## Navigation and publishing

The intended visitor flow is **Home → Projects & Research tile → research article → Open the demo**. Keep direct links to each demo available. Lead each article with the business problem in plain language, then explain what to try in the demo and how to interpret the results.

| Project | Research article | Demo |
| --- | --- | --- |
| Federated Triage | `/blogs/cloud-security-triage` | `/projects/cloud-triage` |

Tile links live in [Background.js](../src/components/Background.js). Article content and demo links live in [researchPosts.js](../src/components/researchPosts.js). The archive at `/blogs` includes articles bundled with the frontend and additional posts from the blog backend. The editor at `/blogs/write` offers a preview and uses a shared server-side publishing key. Comments and per-author accounts remain outside the current scope.

## Federated Triage

The [browser experiment](../src/cloudTriage/federation.js) compares four training methods and checks how much the result depends on the way inputs are encoded. Two links reproduce the article at round 20, seed 42.

| Healthcare test | Local | Centralised | Federated | Personalised | Local, common inputs |
| --- | ---: | ---: | ---: | ---: | ---: |
| [No IAM history, IAM only](http://127.0.0.1:58067/projects/cloud-triage?scenario=iam) | 22 / 0 | 1 / 1 | 1 / 1 | 0 / 3 | 1 / 1 |
| [Earlier paging, all categories](http://127.0.0.1:58067/projects/cloud-triage?scenario=earlier) | 53 / 28 | 57 / 2 | 67 / 0 | 16 / 3 | 0 / 4 |

Each pair gives missed urgent findings / false alarms. Run `node scripts/check-federation.mjs` with Node 22.7+ to reproduce the article’s totals for seeds 42 through 61. Each seed changes training cases, test evidence and initial weights. The two policies within a seed use identical evidence. Compare methods within a row because the two rows score different populations.

**Practical assessment.** The synthetic rule works across categories. The first four models have separate inputs for each category, so withholding IAM from one team creates an artificial disadvantage. A local model that reuses the same inputs across categories matches the featured IAM result. The known rule itself reproduces every label exactly. Federation would merit a trial only if the teams have comparable features and labels, cannot pool histories and still see a benefit over local alternatives. Evaluate later analyst-reviewed cases at each team’s real alert mix and compare missed escalations at a fixed paging budget. Leave paging decisions with analysts during the trial. The browser simulation measures neither deployment costs nor privacy.

## Deployment and verification

- Deploy the portfolio frontend from the committed branch with the [Vercel route rewrites](../vercel.json). The triage demo trains locally in the browser without API keys or MongoDB.
- Configure the separate blog backend only when publishing or serving posts from MongoDB. The backend uses `MONGODB_URI` and `BLOG_PUBLISH_KEY`, with optional `MONGODB_DB`. Frontend API routing uses `REACT_APP_BACKEND_URL` if a backend URL override is needed. The built-in research articles and demos work independently.
- Verify the tile-to-article-to-demo path with `npm test -- --watchAll=false --runInBand` and `npm run build`.

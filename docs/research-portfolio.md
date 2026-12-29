# Research portfolio handoff

This work was developed on `research-blogs` from `origin/main`. Federated Triage uses the portfolio navigation, styling and Vercel build.

## Navigation and publishing

The intended visitor flow is **Home → Projects & Research tile → research article → Open the demo**. Keep direct links to each demo available. Lead each article with the business problem in plain language, then explain what to try in the demo and how to interpret the results.

| Project | Research article | Demo |
| --- | --- | --- |
| Federated Triage | `/blogs/cloud-security-triage` | `/projects/cloud-triage` |

Tile links live in [Background.js](../src/components/Background.js). Article content and demo links live in [researchPosts.js](../src/components/researchPosts.js). The archive at `/blogs` includes articles bundled with the frontend and additional posts from the blog backend. The editor at `/blogs/write` offers a preview and uses a shared server-side publishing key. Comments and per-author accounts remain outside the current scope.

## Federated Triage

Project decision, 12 December 2026. Lead with whether teams can share experience without pooling raw cloud logs. The owner wants a clear, testable question beyond model size. Show when federation helps a team with no IAM history and when a conflicting local policy makes it worse. Keep the blog and interactive demo aligned on missed escalations and false alarms.

The [browser experiment](../src/cloudTriage/federation.js) compares local, pooled, FedAvg and locally fine-tuned models. Reset to seed 42 and filter Healthcare to IAM for the knowledge transfer example. Reset again and set Healthcare to Earlier across all families for the policy conflict. Treat results as synthetic, with no production privacy guarantees. Recheck both examples after changing training or data generation.

## Deployment and verification

- Deploy the portfolio frontend from the committed branch with the [Vercel route rewrites](../vercel.json). The triage demo trains locally in the browser without API keys or MongoDB.
- Configure the separate blog backend only when publishing or serving posts from MongoDB. The backend uses `MONGODB_URI` and `BLOG_PUBLISH_KEY`, with optional `MONGODB_DB`. Frontend API routing uses `REACT_APP_BACKEND_URL` if a backend URL override is needed. The built-in research articles and demos work independently.
- Verify the tile-to-article-to-demo path with `npm test -- --watchAll=false --runInBand` and `npm run build`.

# Personal Portfolio Website in React

## Research demos

- [Federated Triage](http://127.0.0.1:58067/blogs/cloud-security-triage) compares local, centralised, federated and personalised training on synthetic cloud alerts. [Open the demo](http://127.0.0.1:58067/projects/cloud-triage) or read the [code walkthrough](docs/federated-triage-code-walkthrough.md).

For a local preview, install the frontend and backend dependencies, then run
`npm run build` and `npm run preview`. Open [Projects & Research](http://127.0.0.1:58067/#projects)
or [Blogs](http://127.0.0.1:58067/blogs). The preview reads the routes from
`vercel.json` so article and demo links also work on refresh.

For the project history, design decisions, benchmark results and deployment checklist, see [Research portfolio handoff](docs/research-portfolio.md).

## Blogs

The portfolio research articles live in `src/components/researchPosts.js`.
They appear first on the archive and have permanent URLs independent of MongoDB.
The shared publishing key still controls all submissions through the editor.

Visit `/blogs` to read articles or `/blogs/write` to write and preview one.
The editor supports plain text, headings starting with `## `, and code blocks
surrounded by lines of three backticks. Save a copy before leaving the editor.
Publishing immediately creates a public permalink.

Configure these settings in `backend/.env` and in the backend deployment.

- Set `MONGODB_URI` and optionally `MONGODB_DB` (defaults to `portfolio`).
  Articles use the `blog_posts` collection.
- Set `BLOG_PUBLISH_KEY` to a long random secret. Anyone with it can publish
  under a self-entered name. Share it privately with trusted contributors.
  Leaving it unset disables publishing. Keep it out of frontend variables.

Restart the backend after configuration. Deploy both projects for the new
routes. The frontend uses the existing `REACT_APP_BACKEND_URL` setting.
Run `node --test backend/blogs.test.js` to test the API with in-memory data.

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).


Built using:

- Front-end library: React
- CSS framework: React-bootstrap
- CSS animations library: Animate.css

In the /personal-portfolio, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### FHIR Foundry

Open `/projects/fhir-foundry` with the React and Express servers running as described below.
Factory generates synthetic outpatient records locally from six templates. Coding
and Evaluation compare predictions with the original chart, including after note
edits. Scores pool matches across visits completed by every selected engine.
Export downloads the current notes, visit CSV or a FHIR R4 collection. Session
data resets on refresh. The inspector checks identities and links locally.

Keyword coding works offline. Live coding sends fictional note text to the
configured provider after opt-in. The identifier filter catches some common
patterns only. Use synthetic data exclusively. The API defaults to the existing
`INSIGHTS_AI_*` settings. For a separate OpenAI-compatible endpoint, configure
`FOUNDRY_AI_BASE_URL`, `FOUNDRY_AI_KEY` and `FOUNDRY_AI_MODEL` in the backend.
Set `FOUNDRY_AI_MODEL_B` for a second model. Groq GPT-OSS 20B defaults to 120B
as its comparison option. An explicitly empty model B disables that default.
Requests are limited to 24 batches per minute per server instance. Resume
interrupted cohorts in Evaluation.

### URL shortener

Open **Professional Background → Projects & Research → URL shortener**, or visit
`/projects/url-shortener`. Short links use the same origin at `/s/<code>`.

Copy `backend/.env.example` to `backend/.env` and fill in `MONGODB_URI`.
The database defaults to `portfolio` (override with `MONGODB_DB`). The MongoDB
user needs read/write access to the database. Keep the URI server-side.

For local development, run `npm ci --prefix backend` and `npm start --prefix backend`
from the repository root. The API defaults to port 5001. In a second terminal,
run `npm ci --legacy-peer-deps` and `npm start` for the frontend. To override
the API origin, copy the root `.env.example` to `.env` and set
`REACT_APP_BACKEND_URL`. Restart the frontend after editing it.

For Vercel, deploy the frontend from the repository root and the Express API
from the `backend` root using `backend/vercel.json`. Set `MONGODB_URI` on the
backend project and `REACT_APP_BACKEND_URL` to its HTTPS origin on the frontend
project before rebuilding. Portfolio short links open the frontend, which
forwards the code to the backend for the HTTP redirect.

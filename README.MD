# Pullsight

Backend-focused code review for pull requests.

Pullsight is a GitHub App. When a pull request is opened or updated, it reads the changed files, looks for common backend mistakes, and comments on the exact lines with a short fix. It never approves, blocks or merges anything. A human reviewer still decides.

**Live dashboard:** https://3-109-111-219.sslip.io (the demo server runs on free AWS credits, so it may go offline after June 2027)

![Pullsight comment on a pull request](docs/pr-comment.png)

## What it checks

| Category | What it means |
|---|---|
| `n_plus_one` | A database or API call inside a loop |
| `unsafe_query` | A query built by joining strings or template literals with user data |
| `missing_validation` | Request data used without checking that it exists, its type or its format |
| `missing_error_handling` | A database or network call with no try/catch and no error response |
| `hardcoded_secret` | A password, key or token written in the code |
| `missing_index`, `breaking_api_change`, `missing_tests` | Reported only when the changed code clearly shows it. Not tested yet, see Limitations |

## How it works

```mermaid
flowchart LR
  GH["GitHub: pull request event"] -->|signed webhook| Caddy["Caddy (HTTPS)"]
  Caddy --> App["Fastify app: verify signature, queue a job"]
  App --> Redis[("Redis queue (BullMQ)")]
  Redis --> Worker["Worker: review pipeline"]
  Worker -->|installation token| GHAPI["GitHub API: read files, post comments"]
  Worker -->|changed code| LLM["Gemini API"]
  Worker --> PG[("PostgreSQL: runs and findings")]
  Caddy --> Web["React dashboard"]
  Web --> App
  App --> PG
```

1. GitHub sends a webhook. The server checks the HMAC-SHA256 signature on the raw request body, adds a job to a queue, and answers with 202 at once.
2. A separate worker takes the job. It signs in as the GitHub App and fetches the pull request's changed files.
3. For each file, it labels every added line with its real line number and asks the model for findings in a fixed JSON format.
4. Every finding is checked: the JSON shape must be valid, and the line must be a line that was actually added. Invalid findings are dropped.
5. Findings already posted on the pull request, or near an existing comment of the same kind, are skipped.
6. New findings are posted as one review with inline comments. Every run and finding is stored in PostgreSQL, and the dashboard reads them.

## Results

I tested the review code offline with a small harness (`backend/src/eval`). Each test file has an answer key that lists the real problems. Each file was reviewed 3 times, because model output varies between runs.

| Set | Files | Planted problems found | False alarms |
|---|---|---|---|
| Tuning (I improved the prompt using these) | 5 | 30 of 30 | 0 |
| Held-out (not looked at while tuning) | 3 | 15 of 21 | 0 |

The average review time was about 3 to 4 seconds per file.

Please read these numbers carefully:

- The sample is small, and I wrote every test file myself. Treat the results as a sanity check, not as accuracy.
- The tuning score is high because the prompt was shaped by those files. The held-out score is the honest one.
- All 6 misses on the held-out set were in `missing_validation` (0 of 6). Every other category was found every time.
- After reading the first results by hand, I widened the line tolerance for the "something is missing" categories from 1 line to 3, because valid comments on neighbouring lines were counted as false alarms. The report files in `backend/eval/results` record each run.
- The files in `backend/eval/cases` contain deliberately bad code, including a fake hardcoded password. They are test inputs, not real leaks.

## Design decisions

- **Queue between webhook and review.** Reviewing takes seconds, and GitHub expects a quick answer. The queue lets the server reply at once and gives retries for free.
- **Idempotent jobs.** The job ID is built from repository, pull request and commit SHA, so the same webhook delivered twice creates one job.
- **Retries and fallback.** A failed job retries up to 5 times with growing waits. If the main model is overloaded or unavailable, the review client tries a second model once.
- **Line numbers are computed in code.** Models count diff lines badly, and a comment on the wrong line is the most common failure of review bots. The diff parser labels each added line, and any finding that points at another line is dropped.
- **Duplicate protection without a database lookup.** Each comment carries a hidden fingerprint: a hash of the file, the problem type and the text of the flagged line. Before posting, the worker reads the comments already on the pull request. GitHub itself is the storage, so the worker stays stateless, and a comment the developer resolved is not raised again.
- **Noise control.** For "something is missing" problems (error handling, validation), one comment per area is enough, so a finding within 3 lines of an existing comment of the same kind is skipped.
- **The model's output is untrusted.** It must pass a schema, and the code under review is treated as data, never as instructions.

## Tech stack

Node.js, TypeScript, Fastify, BullMQ and Redis, PostgreSQL, Docker Compose, Caddy (automatic HTTPS), React and Vite for the dashboard, Gemini API for the model, Octokit for GitHub.

## Run it locally

You need Node.js 20 or newer, Docker, and a GitHub App.

1. **Create a GitHub App** (GitHub, Settings, Developer settings, GitHub Apps). Permissions: Pull requests (read and write), Contents (read), Metadata (read). Subscribe to the Pull request event. Set a webhook secret, generate a private key, and install the app on a test repository.
2. **Create `backend/.env`:**

   ```
   PORT=3000
   WEBHOOK_SECRET=your-webhook-secret
   GITHUB_APP_ID=your-app-id
   GITHUB_PRIVATE_KEY_PATH=./github-app.pem
   GEMINI_API_KEY=your-key
   GEMINI_MODEL=model-id
   GEMINI_FALLBACK_MODEL=optional-second-model-id
   DATABASE_URL=postgres://pullsight:pullsight@localhost:5433/pullsight
   ```

   Put the downloaded private key at `backend/github-app.pem`. Never commit either file. Both are in `.gitignore`.
3. **Start Redis and PostgreSQL:** `docker compose up -d redis postgres`
4. **Start the backend:**

   ```
   cd backend
   npm install
   npm run dev        # webhook server and API
   npm run worker     # review worker, in a second terminal
   ```
5. **Expose the webhook** while developing, for example with smee.io, and set that address as the app's webhook URL.
6. **Start the dashboard:** `cd frontend`, `npm install`, `npm run dev`.

Run the evaluation: `cd backend`, then `npx tsx src/eval/run.ts --label my-run --repeats 3 --set tuning`

## Deploy

The production setup is `docker-compose.prod.yml`. Only Caddy is exposed to the internet, on ports 80 and 443. The app, worker, PostgreSQL and Redis stay on a private Docker network. Create a `.env` file next to the compose file with `POSTGRES_PASSWORD` and `SITE_ADDRESS` (the hostname for HTTPS), put `backend/.env` and the private key on the server, then run `docker compose -f docker-compose.prod.yml up -d --build`.

## Project structure

```
backend/
  src/index.ts        webhook server, API registration
  src/webhook/        signature verification
  src/queue/          BullMQ queue definition
  src/worker.ts       the review pipeline
  src/github/         GitHub App authentication
  src/context/        diff parsing and line labelling
  src/review/         model call, schema checks, line validation
  src/db/             PostgreSQL schema and queries
  src/api/            read-only API for the dashboard
  src/eval/           offline evaluation harness
  eval/cases/         test files and answer keys
frontend/             React landing page and dashboard
deploy/               Caddy config and web image
docker-compose.yml        local development
docker-compose.prod.yml   production
```

## Limitations

- Each file is reviewed alone. There is no cross-file context, so `missing_index`, `breaking_api_change` and `missing_tests` are not tested and probably weak.
- Missing validation is the weakest tested category.
- Model output varies between runs. One run proves little, so the harness averages several.
- Files over 30,000 characters of diff are skipped, and a pull request with more than 100 files is not paginated.
- There is no unit test suite yet. The evaluation harness is the main test.
- The dashboard has no login. It shows repository names and finding texts, so install the app on public repositories only.
- The free tier of the model API may allow the provider to use submitted data to improve its models. Check the current terms before sending any private code.
- A retry after a partial failure can post a review twice.

## Security

- Webhook requests are verified with a timing-safe HMAC-SHA256 comparison on the raw body, before any parsing.
- The GitHub App uses short-lived installation tokens. Its private key is mounted into the worker only, read-only.
- Secrets live in untracked `.env` files, never in Git or in the Docker image.
- All database queries are parameterized.
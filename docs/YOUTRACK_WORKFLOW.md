# YouTrack → Agent → PR Workflow

This document explains the ChatOps-style workflow that lets you say **"Start work on HC-15"** and have agents
automatically fetch the story, create a branch, do the implementation, and open a PR for your review.

---

## One-Time Setup

### 1. Add required env vars to your `.env`

```bash
# YouTrack
YOUTRACK_BASE_URL=https://yourteam.youtrack.cloud
YOUTRACK_TOKEN=perm:your_youtrack_permanent_token

# GitHub
GITHUB_TOKEN=ghp_your_github_token_here
```

**YouTrack token** — create a permanent token at:
`YouTrack → Your Profile → Auth Tokens → New token`
Required scopes: `YouTrack` (read/write issues and comments).

**GitHub token** — create a personal access token at:
`github.com/settings/tokens → New token (classic)`
Required scopes: `repo` (includes creating PRs).

### 2. Install dependencies

```bash
npm install
```

`tsx` is now a devDependency and will be available via `npx tsx`.

---

## Daily Workflow

### Preview a story (read-only, no branch created)

```bash
npm run story:preview HC-15
```

Fetches the YouTrack story and prints:

- Title, description, type, priority, state, sprint
- Which agents are assigned and why

### Start work on a story

```bash
npm run story:start HC-15
```

This will:

1. Fetch `HC-15` from YouTrack
2. Determine which specialist agents are needed based on story content
3. Create a feature branch: `feature/hc-15-short-title`
4. Move the story to **In Progress** in YouTrack and add a kickoff note (branch + agent assignment)
5. Print a full task brief for the agents

### Log progress notes or issues while working

```bash
npm run story:note HC-15 "Blocked by Supabase migration mismatch"
```

Use this whenever you discover implementation issues, blockers, or key decisions that should live on the YouTrack story.

### After the work is done — create a PR

```bash
npm run story:pr HC-15
```

Or if you want to specify the branch explicitly:

```bash
npm run story:pr HC-15 feature/hc-15-short-title
```

This will:

1. Push the branch to GitHub
2. Create a Pull Request with a structured description (story details, agent assignment, checklist)
3. Move the story to **In Review** in YouTrack and add the PR link as a note
4. Print the PR URL for your review

---

## In-Chat Command (when using an AI coding agent)

You can say directly in chat:

> **"Start work on HC-15"**

The agent will:

1. Run `npm run story:start HC-15` (or equivalent fetch + routing)
2. Read the full story details
3. Implement all changes on the feature branch
4. Run `npm run story:pr HC-15` when done
5. Report back with the PR URL and a summary of what changed

You then **review and merge the PR yourself** — agents never merge to `main` directly.

---

## How Agent Routing Works

The `tools/agent-router.ts` script scans the story's title, description, type, and tags for keywords and assigns
specialist agents from `agents.md`.

| Keywords in story                 | Assigned agents                  |
|-----------------------------------|----------------------------------|
| auth, sign in, clerk, session     | Authentication + Security        |
| invoice, pdf, bulk, zip, export   | Invoicing Pipeline + Backend API |
| migration, schema, rls, supabase  | Supabase Data + Domain Hooks     |
| style, tailwind, dark mode, theme | UI System and Styling            |
| error, snackbar, alert, retry     | Reliability + Error Handling     |
| test, spec, coverage              | Testing and Quality              |
| screen, navigation, tab, modal    | Expo Frontend                    |
| docs, readme, runbook             | Documentation                    |

Testing is always added for non-trivial work.

---

## Branch and PR Naming

- **Branch:** `feature/hc-15-short-title-slug`
- **PR title:** `HC-15: Original Story Title`
- **Base branch:** auto-detected from `origin/HEAD` (usually `main`)

---

## Troubleshooting

| Error                               | Fix                                                     |
|-------------------------------------|---------------------------------------------------------|
| `YOUTRACK_BASE_URL is not set`      | Add it to your `.env`                                   |
| `YOUTRACK_TOKEN is not set`         | Add your permanent YouTrack token                       |
| `GITHUB_TOKEN is not set`           | Add your GitHub PAT                                     |
| YouTrack API 401                    | Token is invalid or expired — regenerate it             |
| GitHub API 422                      | PR already exists for this branch — check open PRs      |
| `Could not parse GitHub owner/repo` | Ensure `git remote get-url origin` returns a GitHub URL |


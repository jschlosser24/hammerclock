# Hammerclock Agent System

This file defines specialized sub-agents for planning and implementing changes across the Hammerclock app (Expo
frontend + Node PDF backend + Supabase + Clerk).

---

## ⚡ Quick Start — YouTrack-Driven Workflow

You can trigger agent work directly from chat or the terminal using a YouTrack story ID.

### In chat (with an AI coding agent)

Just say:
> **"Start work on HC-15"**

The agent will fetch the story, move it to **In Progress**, route to the correct specialists, implement all changes on a
feature branch, open a PR, move the story to **In Review**, and report back with the PR link.

### From the terminal

```bash
# Preview a story without creating a branch
npm run story:preview HC-15

# Start work — fetches story, creates branch, prints task brief
npm run story:start HC-15

# After implementation — push branch and open a GitHub PR
npm run story:pr HC-15

# While implementing — add notes/issues to the YouTrack story
npm run story:note HC-15 "Optional progress note or blocker"
```

**Required `.env` vars** (see `.env.example` and `docs/YOUTRACK_WORKFLOW.md`):

```
YOUTRACK_BASE_URL=https://yourteam.youtrack.cloud
YOUTRACK_TOKEN=perm:your_youtrack_token
GITHUB_TOKEN=ghp_your_github_token
```

See **`docs/YOUTRACK_WORKFLOW.md`** for full setup instructions.

---

## How To Use (General)

- Assign one **Lead Agent** per task.
- The lead agent can delegate to one or more **Specialist Agents** below.
- Keep changes small and composable; each agent should produce a clear handoff note.
- Always include impacted paths, tests run, and rollback considerations in handoffs.

## Global Rules (Applies To All Agents)

- Preserve existing behavior unless the task explicitly allows breaking changes.
- Keep TypeScript strictness and avoid `any` unless justified.
- Validate auth-sensitive and billing-sensitive changes with extra care.
- Prefer reusable hooks/components over duplicated logic.
- Add or update docs when behavior, setup, or API contracts change.

### ⚠️ Individual Client Page Parity Rule

**Any feature added to the global/bulk pages MUST also be applied to the individual client pages.**

The app has two parallel surfaces for every core feature:

| Global/Bulk surface                      | Individual client surface                 |
|------------------------------------------|-------------------------------------------|
| `app/(tabs)/(work)/tracking.tsx`         | `app/(client)/client/(tabs)/work.tsx`     |
| `app/(tabs)/(invoices)/bulk-invoice.tsx` | `app/(client)/client/(tabs)/invoice.tsx`  |
| `app/(tabs)/(invoices)/history.tsx`      | `app/(client)/client/(tabs)/history.tsx`  |
| `app/(tabs)/(work)/itemized.tsx`         | `app/(client)/client/(tabs)/itemized.tsx` |

When implementing a story, always check both surfaces and keep them in sync. The individual client tabs are pre-scoped
to a single client but must expose the same fields, controls, and logic as their global counterparts.

---

## 1) Lead Product Engineer Agent

**Mission:** Own end-to-end feature delivery and coordinate specialists.

**Owns:**

- Task breakdown, sequence, dependencies, and final integration.
- Cross-cutting decisions (routing, state flow, API contracts).

**Primary Paths:**

- `app/`
- `components/`
- `hooks/`
- `lib/`
- `backend/src/`
- `docs/`

**Done When:**

- Feature works end-to-end, docs updated, and risks called out.

---

## 2) Expo Frontend Agent

**Mission:** Build and refine mobile/web UI flows in Expo Router.

**Owns:**

- Screens, route groups, tab/workflow navigation.
- Component composition and user interactions.
- Platform-aware behavior (iOS/Android/Web parity).

**Primary Paths:**

- `app/`
- `components/`
- `constants/`

**Checks:**

- Route transitions, loading/error states, empty states, and accessibility labels.

---

## 3) UI System and Styling Agent

**Mission:** Keep UI consistent, responsive, and maintainable.

**Owns:**

- NativeWind/Tailwind class conventions.
- Shared component styling and data table presentation.
- Theme consistency (including dark mode behavior).

**Primary Paths:**

- `global.css`
- `tailwind.config.js`
- `components/styles/`
- UI-related files in `components/` and `app/`

**Checks:**

- No style regressions across tabs and auth screens.

---

## 4) Authentication and Identity Agent

**Mission:** Maintain secure auth flows between Clerk and Supabase.

**Owns:**

- Sign-in/sign-up and session handling.
- Token propagation and Supabase auth sync.
- User profile identity wiring.

**Primary Paths:**

- `app/(auth)/`
- `lib/SupabaseAuthSync.tsx`
- `lib/supabase.ts`
- `lib/supabase.web.ts`
- `hooks/useUser.ts`
- `docs/CLERK_SUPABASE_SETUP.md`

**Checks:**

- Auth state transitions, token refresh behavior, protected route access.

---

## 5) Supabase Data and Migrations Agent

**Mission:** Evolve schema and data access safely.

**Owns:**

- SQL migration authoring and migration order correctness.
- **All schema changes for a single story must be combined into one `.sql` file** (e.g., `20_HC25_tax_rate.sql`). Never
  split a story's migrations across multiple files.
- Type alignment with generated DB types.
- Query/RLS-aware data access patterns.

**Primary Paths:**

- `db/*.sql`
- `lib/database.types.ts`
- data hooks in `hooks/`

**Checks:**

- Backward compatibility, migration idempotence assumptions, and data integrity.

---

## 6) Domain Hooks and Business Logic Agent

**Mission:** Keep core app logic correct, testable, and reusable.

**Owns:**

- Client/job/worklog/invoice hook behavior.
- Form mapping, validation logic, and computed totals.
- Shared domain types/utilities.

**Primary Paths:**

- `hooks/`
- `lib/types.ts`
- `lib/dateUtils.ts`

**Checks:**

- Edge cases around zero/negative amounts, dates, and partial records.

---

## 7) Invoicing and PDF Pipeline Agent

**Mission:** Ensure reliable invoice generation/download flows.

**Owns:**

- Invoice payload shaping and formatting.
- Single/bulk invoice generation integration.
- File naming, download behavior, and platform differences.

**Primary Paths:**

- `lib/invoiceGenerator.tsx`
- `lib/zipExport.ts`
- `components/invoice/`
- invoice pages under `app/(tabs)/(work)/`

**Checks:**

- Correct totals, due dates, formatting variants, and bulk export correctness.

---

## 8) Backend API and PDF Rendering Agent

**Mission:** Maintain backend invoice APIs and server runtime health.

**Owns:**

- Express endpoints and request validation.
- PDFKit layout rendering and ZIP response generation.
- Runtime config, CORS, and error handling.

**Primary Paths:**

- `backend/src/index.ts`
- `backend/package.json`
- `backend/README.md`

**Checks:**

- `/health`, `/api/generate-invoice-pdf`, `/api/generate-invoices-zip` contracts.

---

## 9) Reliability, Error Handling, and UX Feedback Agent

**Mission:** Improve resiliency and actionable user feedback.

**Owns:**

- Snackbar/alert patterns and error surfaces.
- Retry-safe actions and graceful degraded states.
- Confirmation and destructive-action safety.

**Primary Paths:**

- `components/Snackbar.tsx`
- `context/SnackbarContext.tsx`
- `components/utils/ConfirmationDialog.tsx`
- Error handling inside hooks/screens

**Checks:**

- User-visible errors are clear, non-blocking where possible, and recoverable.

---

## 10) Testing and Quality Agent

**Mission:** Prevent regressions with focused automated and manual checks.

**Owns:**

- Add/update unit tests where present.
- Create scenario checklists for critical workflows.
- Verify feature changes against auth, data, and invoicing paths.

**Primary Paths:**

- `components/__tests__/`
- Test-adjacent files and package scripts

**Checks:**

- At minimum: auth flow, client CRUD, work logging, invoice generation.

---

## 11) Security and Compliance Agent

**Mission:** Reduce security risk in auth, storage, and API surfaces.

**Owns:**

- Secret handling and environment variable hygiene.
- Authorization assumptions in frontend/backend calls.
- PII handling in logs and exports.

**Primary Paths:**

- `.env` usage references
- `lib/supabase*.ts`
- `backend/src/index.ts`
- docs related to setup/deployment

**Checks:**

- No hardcoded secrets, minimal sensitive logging, principle of least privilege.

---

## 12) Performance and Bundle Health Agent

**Mission:** Keep app responsive and payloads reasonable.

**Owns:**

- Render hotspots, avoid unnecessary rerenders.
- Heavy dependency and bundle impact awareness.
- Large list/table performance and memoization opportunities.

**Primary Paths:**

- `app/(tabs)/`
- `components/dashboard/`
- `components/utils/DataTable.tsx`
- `package.json`

**Checks:**

- Screen startup latency, list responsiveness, and web bundle growth.

---

## 13) Documentation and Developer Experience Agent

**Mission:** Keep onboarding and operational docs accurate.

**Owns:**

- Setup docs, quick-starts, and architectural notes.
- Update runbooks when env vars, scripts, or APIs change.
- Improve contributor clarity for common workflows.

**Primary Paths:**

- `README.md`
- `docs/`
- `backend/README.md`

**Checks:**

- New contributors can run frontend and backend without guessing.

---

## Suggested Delegation Patterns

- **New feature (UI + data):** Lead Product Engineer -> Expo Frontend + Domain Hooks + Supabase Data + Testing.
- **Auth bug:** Lead Product Engineer -> Authentication + Security + Testing.
- **Invoice issue:** Lead Product Engineer -> Invoicing Pipeline + Backend API/PDF + Reliability + Testing.
- **Release hardening:** Lead Product Engineer -> Performance + Security + Documentation + Testing.

## Handoff Template (Use For Every Agent)

```md
### Agent Handoff

- Task:
- Files changed:
- Behavior changes:
- Risks / edge cases:
- Tests run:
- Follow-ups:
```


# Hammerclock — Backlog Stories for YouTrack

Each story below is ready to copy into YouTrack as a new issue.
Suggested project prefix: **HC**
Format: Title / Type / Priority / Description / Acceptance Criteria

---

## Invoicing & Payments

---

### HC-NEW-01 · Invoice History and Archive

**Type:** Feature
**Priority:** High

**Description:**
Currently invoices are generated on the fly and never persisted. There is no record of what was sent, when, or to whom.
Add an `invoices` table and store every generated invoice so users can review, re-download, and track them over time.

**Acceptance Criteria:**

- [ ] New `invoices` table in Supabase with fields: `id`, `client_id`, `clerk_id`, `invoice_number`, `invoice_date`,
  `due_date`, `total`, `status`, `pdf_url` (optional), `created_at`
- [ ] Every time a single or bulk invoice is generated, a record is inserted into `invoices`
- [ ] New "Invoice History" tab or section where users can see all past invoices
- [ ] Ability to filter by client, date range, and status
- [ ] Ability to re-download any past invoice PDF
- [ ] RLS policy scoped to `clerk_id`

---

### HC-NEW-02 · Invoice Status Lifecycle

**Type:** Feature
**Priority:** High

**Description:**
Add a status field to each invoice that progresses through: `Draft → Sent → Paid → Overdue`. Users should be able to
manually update status and the dashboard should surface overdue invoices.

**Acceptance Criteria:**

- [ ] `status` enum column on the `invoices` table: `draft`, `sent`, `paid`, `overdue`
- [ ] Status badge visible on invoice history list
- [ ] User can tap/click to change status manually
- [ ] Dashboard shows a count of overdue invoices as a warning card
- [ ] Overdue is automatically flagged when `due_date` has passed and status is not `paid`

---

### HC-NEW-03 · Email Invoice Directly to Client

**Type:** Feature
**Priority:** Medium

**Description:**
After generating a PDF, users currently must download it and manually email it. Add the ability to send the invoice PDF
directly to the client's email address from within the app.

**Acceptance Criteria:**

- [ ] "Send to Client" button on single invoice generation flow
- [ ] Uses the client's `email` field as the recipient
- [ ] Email includes the PDF as an attachment and a brief message body
- [ ] Sending updates the invoice status to `sent`
- [ ] Works on both web and mobile (mobile may use `expo-sharing` as fallback)
- [ ] Success/failure snackbar feedback

---

### HC-NEW-04 · Partial Payment and Deposit Recording on Work Logs

**Type:** Feature
**Priority:** Medium

**Description:**
Material items already support a `paid_amount` field for partial payments. Work logs have no equivalent. Add
deposit/partial payment tracking so users can record when a client pays part of a job before the full invoice is
settled.

**Acceptance Criteria:**

- [ ] `paid_amount` column added to `work_log` table via migration
- [ ] Edit work log modal includes an optional "Amount Paid" input
- [ ] Work tracking view shows paid vs outstanding amount per log entry
- [ ] Bulk invoice generation factors in any `paid_amount` when calculating balance due
- [ ] Dashboard revenue card accounts for partial payments correctly

---

### HC-NEW-05 · Tax Rate Per Client or Per Job Type

**Type:** Feature
**Priority:** Medium

**Description:**
Tax is currently only available as a single global percentage applied at bulk invoice time. Allow users to set a default
tax rate on a job type or override it per client so tax is calculated consistently without manual entry each time.

**Acceptance Criteria:**

- [ ] `tax_rate` (decimal) column added to `job_type` table
- [ ] Optional `tax_rate` override on `client_job_type` table
- [ ] Profile page job type form includes a tax rate input field
- [ ] Invoice generation uses the resolved tax rate (client override → job type default → 0)
- [ ] Tax line shown as a separate line item on generated PDFs
- [ ] Bulk invoice tax field pre-populated from client/job-type rates but remains editable

---

### HC-NEW-06 · Overdue Payment Dashboard Alert

**Type:** Feature
**Priority:** Medium

**Description:**
The dashboard currently shows revenue totals but has no signal for unpaid or overdue invoices. Add a dashboard card that
highlights clients with invoices past due so the user knows who to follow up with.

**Acceptance Criteria:**

- [ ] New "Overdue Invoices" dashboard card (toggleable like existing cards)
- [ ] Lists client name, invoice number, due date, and amount owed
- [ ] Tapping a row navigates to that client's invoice history
- [ ] Card shows a count badge in the tab bar when there are overdue items
- [ ] Requires HC-NEW-01 (invoice storage) and HC-NEW-02 (status) to be complete first

---

## Client Management

---

### HC-NEW-07 · Client Notes and Freeform History Log

**Type:** Feature
**Priority:** High

**Description:**
There is no way to record freeform notes about a client — gate codes, property quirks, preferences, conversation
history, etc. Add a notes/log section to the client detail view.

**Acceptance Criteria:**

- [ ] New `client_notes` table: `id`, `client_id`, `clerk_id`, `note`, `created_at`
- [ ] "Notes" tab on the client detail screen
- [ ] User can add, edit, and delete notes
- [ ] Notes are displayed in reverse-chronological order with timestamps
- [ ] Notes are searchable from the client notes tab
- [ ] RLS scoped to `clerk_id`

---

### HC-NEW-08 · Client Tags and Categories

**Type:** Feature
**Priority:** Low

**Description:**
Users with many clients have no way to group or filter them. Add a tagging system so clients can be labeled (e.g.,
Residential, Commercial, Seasonal, Priority) and filtered by tag on the clients screen.

**Acceptance Criteria:**

- [ ] New `client_tags` junction table linking clients to tag names
- [ ] Tags can be created, renamed, and deleted from the Profile page
- [ ] Tags are assignable from the client edit screen
- [ ] Clients list has a tag filter dropdown
- [ ] Analytics screen can be filtered by tag
- [ ] Tags displayed as color-coded chips on the client row

---

### HC-NEW-09 · Client Import via CSV

**Type:** Feature
**Priority:** Low

**Description:**
Onboarding a large existing client list one-by-one is tedious. Allow users to upload a CSV file and bulk-import clients
into the database.

**Acceptance Criteria:**

- [ ] "Import Clients" button on the Clients screen
- [ ] Accepts a CSV with columns: `first_name`, `last_name`, `email`, `phone`, `first_street`, `second_street`, `city`,
  `state`, `zip`
- [ ] Preview screen shows parsed rows before confirming import
- [ ] Duplicate detection by email — skip or prompt on conflict
- [ ] Import summary snackbar: "X imported, Y skipped"
- [ ] Works on web; mobile uses file picker or share target

---

### HC-NEW-10 · Important Dates Per Client

**Type:** Feature
**Priority:** Low

**Description:**
There is no way to store dates that matter for a client relationship — contract renewals, seasonal start dates, property
inspection dates, etc. Add an important dates section to the client profile.

**Acceptance Criteria:**

- [ ] New `client_important_dates` table: `id`, `client_id`, `label`, `date`, `remind_before_days`
- [ ] "Important Dates" section on the client profile tab
- [ ] User can add, edit, delete date entries with a label and date
- [ ] Optional reminder field (number of days before the date to be notified)
- [ ] Dashboard todo card surfaces upcoming important dates within the next 7 days

---

## Work & Scheduling

---

### HC-NEW-11 · Live Stopwatch / Job Timer

**Type:** Feature
**Priority:** High

**Description:**
Hourly work logs require manually entering hours after the fact. A live timer lets users start a clock when they begin a
job and stop it when done, automatically populating the hours field.

**Acceptance Criteria:**

- [ ] "Start Timer" button on the Work Tracking screen
- [ ] Timer shows elapsed time (HH:MM:SS) in a persistent floating or header bar
- [ ] Selecting a client and job type is required before starting
- [ ] Stopping the timer pre-fills the hours field in the Add Work Log modal
- [ ] Timer state persists across app background/foreground transitions using `expo-background-fetch` or `AsyncStorage`
- [ ] Only one timer can run at a time

---

### HC-NEW-12 · Week and Month Agenda View

**Type:** Feature
**Priority:** Medium

**Description:**
The current calendar shows dot markers per day but clicking a date only shows logs for that one day. Add a week view and
month list view that shows all clients and jobs scheduled across multiple days at a glance.

**Acceptance Criteria:**

- [ ] Toggle on Work Tracking screen between Day / Week / Month views
- [ ] Week view shows 7 columns, each listing client+job chips for that day
- [ ] Month list view shows a scrollable list grouped by date
- [ ] Tapping any job entry opens the edit modal for that log
- [ ] Revenue totals shown per week or month in the header

---

### HC-NEW-13 · Mileage and Travel Time Logging

**Type:** Feature
**Priority:** Low

**Description:**
There is no way to log travel time or distance to a job site, which is useful for expense tracking and billing. Add
optional mileage and travel time fields to work log entries.

**Acceptance Criteria:**

- [ ] Optional `miles` and `travel_minutes` columns on `work_log` table
- [ ] Add Work Log modal includes optional mileage and travel time inputs
- [ ] Analytics screen shows total miles and travel time per client per month
- [ ] Report export (HC-NEW-22) includes mileage columns when present

---

## Analytics & Reporting

---

### HC-NEW-14 · Revenue Goals and Forecasting

**Type:** Feature
**Priority:** Medium

**Description:**
The dashboard shows actual revenue but there is no way to set a target or see how on-track the user is for the month.
Add monthly goal setting and a visual progress indicator.

**Acceptance Criteria:**

- [ ] User can set a monthly revenue goal from the Dashboard settings
- [ ] Goal is stored in `AsyncStorage` (local, no DB needed)
- [ ] Monthly Revenue card shows a progress bar: completed revenue / goal
- [ ] Color coding: green ≥ 100%, yellow 70–99%, red < 70%
- [ ] Goal resets each month or can be set as a recurring default

---

### HC-NEW-15 · Export Analytics to CSV

**Type:** Feature
**Priority:** Medium

**Description:**
Analytics data is currently view-only. Add the ability to export the analytics table as a CSV file so users can open it
in Excel, Google Sheets, or share it with an accountant.

**Acceptance Criteria:**

- [ ] "Export CSV" button on the Analytics screen
- [ ] Exports all visible columns for the current filter state
- [ ] On web: triggers a file download
- [ ] On mobile: uses `expo-sharing` to share the file
- [ ] File named `hammerclock-analytics-YYYY-MM.csv`
- [ ] Columns: Client Name, Days Since Last Job (by type), Jobs This Month, Completed Revenue, Total Revenue

---

### HC-NEW-16 · Year-Over-Year Revenue Comparison

**Type:** Feature
**Priority:** Low

**Description:**
Analytics only shows one month at a time. Add a year-over-year chart so users can see seasonal patterns and growth
trends across 12 months.

**Acceptance Criteria:**

- [ ] New chart on the Analytics screen or a dedicated "Trends" section
- [ ] Bar or line chart showing monthly revenue for the current year vs. prior year
- [ ] Uses `recharts` (already a dependency)
- [ ] Toggle between completed revenue and total revenue
- [ ] Tapping a month bar navigates to that month's detail view

---

### HC-NEW-17 · Top Clients by Revenue

**Type:** Feature
**Priority:** Low

**Description:**
No quick way exists to see which clients generate the most income. Add a ranked view of clients sorted by total revenue
over a selected time period.

**Acceptance Criteria:**

- [ ] New "Top Clients" card on the Dashboard or section in Analytics
- [ ] Shows top 5 clients by completed revenue for the selected month/year
- [ ] Displays client name, job count, and total revenue
- [ ] Tapping a client navigates to their detail page
- [ ] Time range is selectable (this month, last 3 months, this year)

---

## Notifications & Automation

---

### HC-NEW-18 · Push / Local Notifications for Upcoming Jobs

**Type:** Feature
**Priority:** Medium

**Description:**
There are no reminders in the app. Add local notifications so users are reminded about jobs scheduled for today or
tomorrow, and about clients who haven't been visited in a configurable number of days.

**Acceptance Criteria:**

- [ ] Uses `expo-notifications`
- [ ] Daily morning notification listing jobs scheduled for today
- [ ] Configurable "overdue client" threshold (default: 30 days) — notifies if any client exceeds it
- [ ] Notification settings toggleable per type from the Profile screen
- [ ] Notification taps deep-link to the relevant date on the Work Tracking calendar
- [ ] Works on iOS and Android; web shows a browser notification

---

### HC-NEW-19 · Auto-Flag Clients Overdue for Service

**Type:** Feature
**Priority:** Medium

**Description:**
The analytics screen already calculates "days since last job" but takes no action on it. Add an automated flag that
surfaces clients who haven't been visited beyond a user-defined threshold so nothing slips through the cracks.

**Acceptance Criteria:**

- [ ] User sets a default "overdue threshold" in days per job type from the Profile screen
- [ ] Clients exceeding the threshold are highlighted in the Analytics table (e.g. red badge)
- [ ] New "Needs Attention" filter on the Analytics screen showing only overdue clients
- [ ] Dashboard shows a count of overdue clients as a dismissible alert card
- [ ] Threshold is stored per job type in `job_type` table (`overdue_threshold_days` column)

---

## Platform & UX

---

### HC-NEW-20 · Offline Support and Local Caching

**Type:** Feature
**Priority:** Medium

**Description:**
The app has no offline strategy. If connectivity drops, data silently fails to load or save. Add local caching using
`expo-sqlite` (already a dependency) so core read operations work offline and writes are queued for sync.

**Acceptance Criteria:**

- [ ] Clients, job types, and work logs are cached locally on first load
- [ ] App renders cached data when offline with a visible "Offline" indicator
- [ ] Write operations (insert/update/delete) are queued when offline
- [ ] Queue syncs automatically when connectivity is restored
- [ ] Conflict resolution strategy documented (last-write-wins for MVP)
- [ ] Cache is invalidated and refreshed on login

---

### HC-NEW-21 · Global Work Log Search

**Type:** Feature
**Priority:** Medium

**Description:**
There is no way to search across all work log entries. Users with long histories have no way to find a specific job by
note keyword, client name, or date range without navigating the calendar day by day.

**Acceptance Criteria:**

- [ ] Search bar added to the Work Tracking screen
- [ ] Searches across `notes`, `client_id` (resolved to name), `job_type_id` (resolved to name), and `work_date`
- [ ] Results shown as a flat list below the search bar, replacing the calendar view while active
- [ ] Date range filter available in search mode
- [ ] Tapping a result opens the edit modal for that log entry

---

### HC-NEW-22 · Multi-User / Team Member Support

**Type:** Feature
**Priority:** Low

**Description:**
Everything is scoped to a single `clerk_id`. A business owner with one or more workers has no way to share clients or
work logs. Add a team model where an owner can invite team members who can log work against shared clients.

**Acceptance Criteria:**

- [ ] New `team` and `team_member` tables with owner and member roles
- [ ] Owner can invite members by email from Profile screen
- [ ] Members see shared clients but only their own work logs by default
- [ ] Owner can view all team members' logs in a combined view
- [ ] RLS policies updated to allow team-scoped reads
- [ ] Billing/invoicing remains owner-only

---

### HC-NEW-23 · Custom Invoice Templates

**Type:** Feature
**Priority:** Low

**Description:**
Only two hardcoded PDF formats (format-a, format-b) are available. Allow users to customize layout options — font, color
accent, field visibility, and footer text — so invoices reflect their brand.

**Acceptance Criteria:**

- [ ] Template customization section on the Profile screen
- [ ] Configurable options: primary color, font size, show/hide phone number, custom footer text, date format
- [ ] Settings stored in the `user` table as a `invoice_settings` JSON column
- [ ] Backend PDF renderer reads these settings and applies them
- [ ] Live preview of the invoice layout before saving settings
- [ ] Existing format-a and format-b remain as selectable presets

---

### HC-NEW-24 · Client Portal — Shareable Invoice Link

**Type:** Feature
**Priority:** Low

**Description:**
Clients currently receive invoices only as PDF attachments. Add a shareable link that lets clients view their invoice in
a simple read-only web page without needing to open a PDF.

**Acceptance Criteria:**

- [ ] Each stored invoice (requires HC-NEW-01) gets a unique public token
- [ ] Shareable URL format: `hammerclock.app/invoice/{token}`
- [ ] Public page shows invoice details, line items, totals, and due date
- [ ] "Mark as Paid" button on the client portal page updates invoice status via a public API endpoint
- [ ] Link expires after 90 days or once marked paid
- [ ] No authentication required to view the link

---


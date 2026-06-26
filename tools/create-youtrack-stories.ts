/*
 * Hammer & Clock – Proprietary Software
 * Copyright © 2026 Joe Schlosser. All rights reserved.
 *
 * This source code is the private, confidential property of Joe Schlosser.
 * Unauthorized copying, modification, distribution, use, or disclosure
 * of this file or any part of it, by any medium whatsoever, is strictly
 * prohibited except with express prior written permission.
 *
 * See the LICENSE file in the root directory for full terms.
 */

/**
 * create-youtrack-stories.ts
 *
 * Creates all backlog stories from docs/YOUTRACK_STORIES.md
 * directly in YouTrack via the REST API.
 *
 * Usage: npx tsx tools/create-youtrack-stories.ts
 */

import {readFileSync} from "fs";
import path from "path";

// Inline dotenv loader
function loadEnv() {
    try {
        const lines = readFileSync(path.resolve(process.cwd(), ".env"), "utf-8").split("\n");
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const eqIdx = trimmed.indexOf("=");
            if (eqIdx === -1) continue;
            const key = trimmed.slice(0, eqIdx).trim();
            const value = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
            if (!process.env[key]) process.env[key] = value;
        }
    } catch {
    }
}

loadEnv();

const BASE = process.env.YOUTRACK_BASE_URL!.replace(/\/$/, "");
const TOKEN = process.env.YOUTRACK_TOKEN!;
const PROJECT_SHORT = "HC";

const headers = {
    Authorization: `Bearer ${TOKEN}`,
    Accept: "application/json",
    "Content-Type": "application/json",
};

interface Story {
    summary: string;
    description: string;
    type: string;
    priority: string;
}

const STORIES: Story[] = [
    // ── Invoicing & Payments ──────────────────────────────────────────────────
    {
        summary: "Invoice History and Archive",
        type: "Feature",
        priority: "High",
        description: `## Overview
Currently invoices are generated on the fly and never persisted. There is no record of what was sent, when, or to whom. Add an \`invoices\` table and store every generated invoice so users can review, re-download, and track them over time.

## Acceptance Criteria
- [ ] New \`invoices\` table in Supabase with fields: \`id\`, \`client_id\`, \`clerk_id\`, \`invoice_number\`, \`invoice_date\`, \`due_date\`, \`total\`, \`status\`, \`pdf_url\` (optional), \`created_at\`
- [ ] Every time a single or bulk invoice is generated, a record is inserted into \`invoices\`
- [ ] New "Invoice History" tab or section where users can see all past invoices
- [ ] Ability to filter by client, date range, and status
- [ ] Ability to re-download any past invoice PDF
- [ ] RLS policy scoped to \`clerk_id\``,
    },
    {
        summary: "Invoice Status Lifecycle (Draft → Sent → Paid → Overdue)",
        type: "Feature",
        priority: "High",
        description: `## Overview
Add a status field to each invoice that progresses through: Draft → Sent → Paid → Overdue. Users should be able to manually update status and the dashboard should surface overdue invoices.

## Acceptance Criteria
- [ ] \`status\` enum column on the \`invoices\` table: \`draft\`, \`sent\`, \`paid\`, \`overdue\`
- [ ] Status badge visible on invoice history list
- [ ] User can tap/click to change status manually
- [ ] Dashboard shows a count of overdue invoices as a warning card
- [ ] Overdue is automatically flagged when \`due_date\` has passed and status is not \`paid\`
- [ ] Depends on: Invoice History and Archive story`,
    },
    {
        summary: "Email Invoice Directly to Client",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
After generating a PDF, users currently must download it and manually email it. Add the ability to send the invoice PDF directly to the client's email address from within the app.

## Acceptance Criteria
- [ ] "Send to Client" button on single invoice generation flow
- [ ] Uses the client's \`email\` field as the recipient
- [ ] Email includes the PDF as an attachment and a brief message body
- [ ] Sending updates the invoice status to \`sent\`
- [ ] Works on both web and mobile (mobile may use \`expo-sharing\` as fallback)
- [ ] Success/failure snackbar feedback`,
    },
    {
        summary: "Partial Payment and Deposit Recording on Work Logs",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
Material items already support a \`paid_amount\` field for partial payments. Work logs have no equivalent. Add deposit/partial payment tracking so users can record when a client pays part of a job before the full invoice is settled.

## Acceptance Criteria
- [ ] \`paid_amount\` column added to \`work_log\` table via migration
- [ ] Edit work log modal includes an optional "Amount Paid" input
- [ ] Work tracking view shows paid vs outstanding amount per log entry
- [ ] Bulk invoice generation factors in any \`paid_amount\` when calculating balance due
- [ ] Dashboard revenue card accounts for partial payments correctly`,
    },
    {
        summary: "Tax Rate Per Client or Per Job Type",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
Tax is currently only available as a single global percentage applied at bulk invoice time. Allow users to set a default tax rate on a job type or override it per client so tax is calculated consistently without manual entry each time.

## Acceptance Criteria
- [ ] \`tax_rate\` (decimal) column added to \`job_type\` table
- [ ] Optional \`tax_rate\` override on \`client_job_type\` table
- [ ] Profile page job type form includes a tax rate input field
- [ ] Invoice generation uses the resolved tax rate (client override → job type default → 0)
- [ ] Tax line shown as a separate line item on generated PDFs
- [ ] Bulk invoice tax field pre-populated from client/job-type rates but remains editable`,
    },
    {
        summary: "Overdue Payment Dashboard Alert Card",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
The dashboard currently shows revenue totals but has no signal for unpaid or overdue invoices. Add a dashboard card that highlights clients with invoices past due so the user knows who to follow up with.

## Acceptance Criteria
- [ ] New "Overdue Invoices" dashboard card (toggleable like existing cards)
- [ ] Lists client name, invoice number, due date, and amount owed
- [ ] Tapping a row navigates to that client's invoice history
- [ ] Card shows a count badge in the tab bar when there are overdue items
- [ ] Depends on: Invoice History and Archive + Invoice Status Lifecycle stories`,
    },

    // ── Client Management ─────────────────────────────────────────────────────
    {
        summary: "Client Notes and Freeform History Log",
        type: "Feature",
        priority: "High",
        description: `## Overview
There is no way to record freeform notes about a client — gate codes, property quirks, preferences, conversation history, etc. Add a notes/log section to the client detail view.

## Acceptance Criteria
- [ ] New \`client_notes\` table: \`id\`, \`client_id\`, \`clerk_id\`, \`note\`, \`created_at\`
- [ ] "Notes" tab on the client detail screen
- [ ] User can add, edit, and delete notes
- [ ] Notes displayed in reverse-chronological order with timestamps
- [ ] Notes are searchable from the client notes tab
- [ ] RLS scoped to \`clerk_id\``,
    },
    {
        summary: "Client Tags and Categories",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Users with many clients have no way to group or filter them. Add a tagging system so clients can be labeled (e.g., Residential, Commercial, Seasonal, Priority) and filtered by tag on the clients screen.

## Acceptance Criteria
- [ ] New \`client_tags\` junction table linking clients to tag names
- [ ] Tags can be created, renamed, and deleted from the Profile page
- [ ] Tags are assignable from the client edit screen
- [ ] Clients list has a tag filter dropdown
- [ ] Analytics screen can be filtered by tag
- [ ] Tags displayed as color-coded chips on the client row`,
    },
    {
        summary: "Client Import via CSV",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Onboarding a large existing client list one-by-one is tedious. Allow users to upload a CSV file and bulk-import clients into the database.

## Acceptance Criteria
- [ ] "Import Clients" button on the Clients screen
- [ ] Accepts a CSV with columns: \`first_name\`, \`last_name\`, \`email\`, \`phone\`, \`first_street\`, \`second_street\`, \`city\`, \`state\`, \`zip\`
- [ ] Preview screen shows parsed rows before confirming import
- [ ] Duplicate detection by email — skip or prompt on conflict
- [ ] Import summary snackbar: "X imported, Y skipped"
- [ ] Works on web; mobile uses file picker or share target`,
    },
    {
        summary: "Important Dates Per Client",
        type: "Feature",
        priority: "Low",
        description: `## Overview
There is no way to store dates that matter for a client relationship — contract renewals, seasonal start dates, property inspection dates, etc. Add an important dates section to the client profile.

## Acceptance Criteria
- [ ] New \`client_important_dates\` table: \`id\`, \`client_id\`, \`label\`, \`date\`, \`remind_before_days\`
- [ ] "Important Dates" section on the client profile tab
- [ ] User can add, edit, delete date entries with a label and date
- [ ] Optional reminder field (number of days before the date to be notified)
- [ ] Dashboard todo card surfaces upcoming important dates within the next 7 days`,
    },

    // ── Work & Scheduling ─────────────────────────────────────────────────────
    {
        summary: "Live Stopwatch and Job Timer",
        type: "Feature",
        priority: "High",
        description: `## Overview
Hourly work logs require manually entering hours after the fact. A live timer lets users start a clock when they begin a job and stop it when done, automatically populating the hours field.

## Acceptance Criteria
- [ ] "Start Timer" button on the Work Tracking screen
- [ ] Timer shows elapsed time (HH:MM:SS) in a persistent floating or header bar
- [ ] Selecting a client and job type is required before starting
- [ ] Stopping the timer pre-fills the hours field in the Add Work Log modal
- [ ] Timer state persists across app background/foreground transitions using AsyncStorage
- [ ] Only one timer can run at a time`,
    },
    {
        summary: "Week and Month Agenda View for Work Tracking",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
The current calendar shows dot markers per day but clicking a date only shows logs for that one day. Add a week view and month list view that shows all clients and jobs across multiple days at a glance.

## Acceptance Criteria
- [ ] Toggle on Work Tracking screen between Day / Week / Month views
- [ ] Week view shows 7 columns, each listing client+job chips for that day
- [ ] Month list view shows a scrollable list grouped by date
- [ ] Tapping any job entry opens the edit modal for that log
- [ ] Revenue totals shown per week or month in the header`,
    },
    {
        summary: "Mileage and Travel Time Logging on Work Logs",
        type: "Feature",
        priority: "Low",
        description: `## Overview
There is no way to log travel time or distance to a job site, which is useful for expense tracking and billing. Add optional mileage and travel time fields to work log entries.

## Acceptance Criteria
- [ ] Optional \`miles\` and \`travel_minutes\` columns on \`work_log\` table via migration
- [ ] Add Work Log modal includes optional mileage and travel time inputs
- [ ] Analytics screen shows total miles and travel time per client per month
- [ ] CSV export includes mileage columns when present`,
    },

    // ── Analytics & Reporting ─────────────────────────────────────────────────
    {
        summary: "Monthly Revenue Goals and Progress Tracking",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
The dashboard shows actual revenue but there is no way to set a target or see how on-track the user is for the month. Add monthly goal setting and a visual progress indicator.

## Acceptance Criteria
- [ ] User can set a monthly revenue goal from the Dashboard settings panel
- [ ] Goal stored in AsyncStorage (no DB needed for MVP)
- [ ] Monthly Revenue card shows a progress bar: completed revenue / goal
- [ ] Color coding: green ≥ 100%, yellow 70–99%, red < 70%
- [ ] Goal can be set as a recurring monthly default or one-off`,
    },
    {
        summary: "Export Analytics Data to CSV",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
Analytics data is currently view-only. Add the ability to export the analytics table as a CSV file so users can open it in Excel, Google Sheets, or share it with an accountant.

## Acceptance Criteria
- [ ] "Export CSV" button on the Analytics screen
- [ ] Exports all visible columns for the current filter state
- [ ] On web: triggers a file download
- [ ] On mobile: uses \`expo-sharing\` to share the file
- [ ] File named \`hammerclock-analytics-YYYY-MM.csv\`
- [ ] Columns: Client Name, Days Since Last Job (by type), Jobs This Month, Completed Revenue, Total Revenue`,
    },
    {
        summary: "Year-Over-Year Revenue Comparison Chart",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Analytics only shows one month at a time. Add a year-over-year chart so users can see seasonal patterns and growth trends across 12 months.

## Acceptance Criteria
- [ ] New chart in the Analytics screen or a dedicated "Trends" section
- [ ] Bar or line chart showing monthly revenue for current year vs prior year
- [ ] Uses \`recharts\` (already a dependency)
- [ ] Toggle between completed revenue and total revenue
- [ ] Tapping a month bar navigates to that month's analytics detail`,
    },
    {
        summary: "Top Clients by Revenue Ranking",
        type: "Feature",
        priority: "Low",
        description: `## Overview
No quick way exists to see which clients generate the most income. Add a ranked view of clients sorted by total revenue over a selected time period.

## Acceptance Criteria
- [ ] New "Top Clients" card on Dashboard or section in Analytics
- [ ] Shows top 5 clients by completed revenue for selected period
- [ ] Displays client name, job count, and total revenue
- [ ] Tapping a client navigates to their detail page
- [ ] Time range is selectable: this month, last 3 months, this year`,
    },

    // ── Notifications & Automation ────────────────────────────────────────────
    {
        summary: "Push and Local Notifications for Upcoming Jobs",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
There are no reminders in the app. Add local notifications so users are reminded about jobs scheduled for today or tomorrow, and about clients who haven't been visited in a configurable number of days.

## Acceptance Criteria
- [ ] Uses \`expo-notifications\`
- [ ] Daily morning notification listing jobs scheduled for today
- [ ] Configurable "overdue client" threshold (default: 30 days) notifies if any client exceeds it
- [ ] Notification settings toggleable per type from the Profile screen
- [ ] Notification taps deep-link to the relevant date on the Work Tracking calendar
- [ ] Works on iOS and Android; web shows a browser notification`,
    },
    {
        summary: "Auto-Flag Clients Overdue for Service",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
The analytics screen already calculates "days since last job" but takes no action on it. Add an automated flag that surfaces clients who haven't been visited beyond a user-defined threshold.

## Acceptance Criteria
- [ ] User sets a "overdue threshold" in days per job type from the Profile screen
- [ ] \`overdue_threshold_days\` column added to \`job_type\` table
- [ ] Clients exceeding the threshold are highlighted in the Analytics table with a red badge
- [ ] New "Needs Attention" filter on the Analytics screen showing only overdue clients
- [ ] Dashboard shows a count of overdue clients as a dismissible alert card`,
    },

    // ── Platform & UX ─────────────────────────────────────────────────────────
    {
        summary: "Offline Support and Local Data Caching",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
The app has no offline strategy. If connectivity drops, data silently fails to load or save. Add local caching using \`expo-sqlite\` (already a dependency) so core read operations work offline and writes are queued for sync.

## Acceptance Criteria
- [ ] Clients, job types, and work logs are cached locally on first load
- [ ] App renders cached data when offline with a visible "Offline" banner
- [ ] Write operations (insert/update/delete) are queued when offline
- [ ] Queue syncs automatically when connectivity is restored
- [ ] Cache is invalidated and refreshed on login
- [ ] Conflict resolution: last-write-wins for MVP`,
    },
    {
        summary: "Global Work Log Search Across All Clients and Dates",
        type: "Feature",
        priority: "Normal",
        description: `## Overview
There is no way to search across all work log entries. Users with long histories have no way to find a specific job by note keyword, client name, or date range without navigating the calendar day by day.

## Acceptance Criteria
- [ ] Search bar added to the Work Tracking screen
- [ ] Searches across \`notes\`, client name, job type name, and \`work_date\`
- [ ] Results shown as a flat list below the search bar, replacing the calendar view while active
- [ ] Date range filter available in search mode
- [ ] Tapping a result opens the edit modal for that log entry`,
    },
    {
        summary: "Multi-User and Team Member Support",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Everything is scoped to a single \`clerk_id\`. A business owner with one or more workers has no way to share clients or work logs. Add a team model where an owner can invite members who can log work against shared clients.

## Acceptance Criteria
- [ ] New \`team\` and \`team_member\` tables with owner and member roles
- [ ] Owner can invite members by email from Profile screen
- [ ] Members see shared clients but only their own work logs by default
- [ ] Owner can view all team members' logs in a combined view
- [ ] RLS policies updated to allow team-scoped reads
- [ ] Billing/invoicing remains owner-only`,
    },
    {
        summary: "Custom Invoice Templates with Brand Options",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Only two hardcoded PDF formats (format-a, format-b) are available. Allow users to customize layout options — color accent, font size, field visibility, and footer text — so invoices reflect their brand.

## Acceptance Criteria
- [ ] Template customization section on the Profile screen
- [ ] Configurable options: primary color, font size, show/hide phone number, custom footer text, date format
- [ ] Settings stored in the \`user\` table as an \`invoice_settings\` JSON column
- [ ] Backend PDF renderer reads these settings and applies them
- [ ] Live preview of invoice layout before saving settings
- [ ] Existing format-a and format-b remain as selectable presets`,
    },
    {
        summary: "Client Portal — Shareable Invoice Link",
        type: "Feature",
        priority: "Low",
        description: `## Overview
Clients currently receive invoices only as PDF attachments. Add a shareable link that lets clients view their invoice in a simple read-only web page without needing to open a PDF.

## Acceptance Criteria
- [ ] Each stored invoice gets a unique public token (requires Invoice History story)
- [ ] Shareable URL format: \`/invoice/{token}\`
- [ ] Public page shows invoice details, line items, totals, and due date — no auth required
- [ ] "Mark as Paid" button on the client portal page updates invoice status via a public API endpoint
- [ ] Link expires after 90 days or once marked paid`,
    },
];

async function getProjectId(): Promise<string> {
    const res = await fetch(
        `${BASE}/api/admin/projects?fields=id,shortName&$top=50`,
        {headers}
    );
    if (!res.ok) throw new Error(`Failed to fetch projects: ${res.status} ${await res.text()}`);
    const projects = (await res.json()) as { id: string; shortName: string }[];
    const project = projects.find((p) => p.shortName === PROJECT_SHORT);
    if (!project) throw new Error(`Project "${PROJECT_SHORT}" not found. Available: ${projects.map((p) => p.shortName).join(", ")}`);
    return project.id;
}

async function createIssue(projectId: string, story: Story): Promise<string> {
    const res = await fetch(`${BASE}/api/issues?fields=id,idReadable`, {
        method: "POST",
        headers,
        body: JSON.stringify({
            project: {id: projectId},
            summary: story.summary,
            description: story.description,
        }),
    });
    if (!res.ok) throw new Error(`Failed to create issue "${story.summary}": ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { id: string; idReadable: string };
    return data.idReadable;
}

async function main() {
    console.log(`\n🔨 Hammerclock — Creating ${STORIES.length} YouTrack stories\n`);

    const projectId = await getProjectId();
    console.log(`✅ Project "${PROJECT_SHORT}" found (id: ${projectId})\n`);

    let created = 0;
    let failed = 0;

    for (const story of STORIES) {
        try {
            const id = await createIssue(projectId, story);
            console.log(`  ✅ ${id} — ${story.summary}`);
            created++;
        } catch (err) {
            console.error(`  ❌ FAILED — ${story.summary}: ${err instanceof Error ? err.message : err}`);
            failed++;
        }
        // Small delay to avoid rate limiting
        await new Promise((r) => setTimeout(r, 200));
    }

    console.log(`\n${"─".repeat(60)}`);
    console.log(`  Created : ${created}`);
    if (failed > 0) console.log(`  Failed  : ${failed}`);
    console.log(`  View at : ${BASE}/issues/${PROJECT_SHORT}\n`);
}

main().catch((err) => {
    console.error("\n❌ Fatal error:", err instanceof Error ? err.message : err);
    process.exit(1);
});


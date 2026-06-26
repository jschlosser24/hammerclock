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
 * Deletes all YouTrack issues in the HC project with number >= START_FROM.
 * Usage: npx tsx tools/delete-stories.ts
 */

// Minimal .env loader (no external deps)
function loadEnv() {
    try {
        const raw = require("fs").readFileSync(".env", "utf-8") as string;
        for (const line of raw.split("\n")) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const eqIdx = trimmed.indexOf("=");
            if (eqIdx === -1) continue;
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
            if (!process.env[key]) process.env[key] = val;
        }
    } catch {
        // .env not found — rely on environment variables already set
    }
}

loadEnv();

const BASE_URL = (process.env.YOUTRACK_BASE_URL ?? "").replace(/\/$/, "");
const TOKEN = process.env.YOUTRACK_TOKEN ?? "";
const PROJECT = "HC";
const START_FROM = 45;

if (!BASE_URL) {
    console.error("❌  YOUTRACK_BASE_URL is not set.");
    process.exit(1);
}
if (!TOKEN) {
    console.error("❌  YOUTRACK_TOKEN is not set.");
    process.exit(1);
}

async function getIssuesFrom(startNumber: number): Promise<{ id: string; idReadable: string; summary: string }[]> {
    // Use the search API to find all issues in HC project with number >= startNumber
    const query = encodeURIComponent(`project: ${PROJECT} #{issue id} >= ${PROJECT}-${startNumber}`);
    const fields = "id,idReadable,summary";
    const url = `${BASE_URL}/api/issues?query=${query}&fields=${fields}&$top=500`;

    const res = await fetch(url, {
        headers: {Authorization: `Bearer ${TOKEN}`, Accept: "application/json"},
    });

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`Failed to list issues: ${res.status} ${body}`);
    }

    return (await res.json()) as { id: string; idReadable: string; summary: string }[];
}

async function deleteIssue(internalId: string, readable: string): Promise<void> {
    const url = `${BASE_URL}/api/issues/${internalId}`;
    const res = await fetch(url, {
        method: "DELETE",
        headers: {Authorization: `Bearer ${TOKEN}`},
    });

    if (res.status === 200 || res.status === 204) {
        console.log(`  ✅  Deleted ${readable}`);
    } else {
        const body = await res.text();
        console.warn(`  ⚠️  Could not delete ${readable}: ${res.status} ${body}`);
    }
}

async function main() {
    console.log(`\n🔍  Fetching issues ${PROJECT}-${START_FROM} and higher…\n`);

    let issues: { id: string; idReadable: string; summary: string }[];
    try {
        issues = await getIssuesFrom(START_FROM);
    } catch (err) {
        console.error("❌  Error fetching issues:", err);
        process.exit(1);
    }

    // Filter to only those whose number is actually >= START_FROM (safety check)
    const targets = issues.filter((i) => {
        const match = i.idReadable.match(/^HC-(\d+)$/);
        return match && parseInt(match[1], 10) >= START_FROM;
    });

    if (targets.length === 0) {
        console.log(`✅  No issues found with number >= ${START_FROM}. Nothing to delete.`);
        return;
    }

    console.log(`Found ${targets.length} issue(s) to delete:\n`);
    for (const t of targets) {
        console.log(`  • ${t.idReadable} — ${t.summary}`);
    }

    console.log("\n🗑️  Deleting…\n");
    for (const t of targets) {
        await deleteIssue(t.id, t.idReadable);
    }

    console.log(`\n🎉  Done. ${targets.length} issue(s) deleted.\n`);
}

main();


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
 * preview-story.ts
 *
 * Usage:  npm run story:preview HC-15
 *
 * Fetches a YouTrack story and prints its details + agent routing
 * WITHOUT creating a branch or modifying anything.
 */

import {readFileSync} from "fs";
import {resolve} from "path";
import {fetchStory} from "./youtrack.js";
import {routeStoryToAgents} from "./agent-router.js";

function loadEnv() {
    const envPath = resolve(process.cwd(), ".env");
    try {
        const lines = readFileSync(envPath, "utf-8").split("\n");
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
        // Ignore
    }
}

loadEnv();

async function main() {
    const issueId = process.argv[2];
    if (!issueId) {
        console.error("Usage: npm run story:preview HC-15");
        process.exit(1);
    }

    console.log(`\n⏳ Fetching ${issueId} from YouTrack…`);
    const story = await fetchStory(issueId);
    const assignment = routeStoryToAgents(story);

    const divider = "─".repeat(72);
    console.log(`\n${divider}`);
    console.log(`  📋 STORY PREVIEW — ${story.id}`);
    console.log(divider);
    console.log(`  Title    : ${story.title}`);
    console.log(`  URL      : ${story.url}`);
    console.log(`  Type     : ${story.type ?? "—"}`);
    console.log(`  Priority : ${story.priority ?? "—"}`);
    console.log(`  State    : ${story.state ?? "—"}`);
    console.log(`  Assignee : ${story.assignee ?? "—"}`);
    console.log(`  Sprint   : ${story.sprint ?? "—"}`);
    if (story.tags.length) console.log(`  Tags     : ${story.tags.join(", ")}`);
    console.log(`\n  Description:\n`);
    console.log(
        story.description
            .split("\n")
            .map((l) => `  ${l}`)
            .join("\n")
    );
    console.log(`\n${divider}`);
    console.log(`\n  🤖 Agent Routing`);
    console.log(`  Lead       : ${assignment.lead}`);
    console.log(`  Specialists:`);
    assignment.specialists.forEach((s) => console.log(`               • ${s}`));
    console.log(`  Rationale  : ${assignment.rationale}`);
    console.log(`\n${divider}`);
    console.log(
        `\n  To start work:  npm run story:start ${story.id}\n`
    );
}

main().catch((err) => {
    console.error("\n❌ Error:", err instanceof Error ? err.message : err);
    process.exit(1);
});


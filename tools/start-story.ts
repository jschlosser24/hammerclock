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
 * start-story.ts
 *
 * Usage:  npx tsx tools/start-story.ts HC-15
 *
 * 1. Loads .env
 * 2. Fetches the YouTrack story
 * 3. Routes it to the correct agents
 * 4. Creates a feature branch
 * 5. Moves the story to In Progress in YouTrack (with kickoff note)
 * 6. Prints a full task brief for the agent(s) to act on
 */

import {execSync} from "child_process";
import {readFileSync} from "fs";
import {resolve} from "path";
import {fetchStory, setStoryState} from "./youtrack.js";
import {routeStoryToAgents} from "./agent-router.js";

// Inline dotenv loading (no extra dependency)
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
        // .env may not exist; rely on real env vars
    }
}

loadEnv();

const REPO_ROOT = resolve(process.cwd());

function slugify(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .slice(0, 50)
        .replace(/-+$/, "");
}

function git(cmd: string): string {
    return execSync(`git ${cmd}`, {cwd: REPO_ROOT, encoding: "utf-8"}).trim();
}

function createBranch(issueId: string, title: string): string {
    const slug = slugify(title);
    const branchName = `feature/${issueId.toLowerCase()}-${slug}`;

    // Fetch latest from remote and branch from main
    try {
        git("fetch origin");
    } catch {
        console.warn("⚠️  Could not fetch from origin — working with local state.");
    }

    const defaultBranch = (() => {
        try {
            return git("symbolic-ref refs/remotes/origin/HEAD")
                .replace("refs/remotes/origin/", "")
                .trim();
        } catch {
            return "main";
        }
    })();

    try {
        git(`checkout ${defaultBranch}`);
        git(`pull origin ${defaultBranch} --ff-only`);
    } catch {
        console.warn(`⚠️  Could not pull ${defaultBranch} — proceeding anyway.`);
    }

    git(`checkout -b ${branchName}`);
    return branchName;
}

function printBrief(
    story: Awaited<ReturnType<typeof fetchStory>>,
    assignment: ReturnType<typeof routeStoryToAgents>,
    branch: string
) {
    const divider = "═".repeat(72);
    console.log(`\n${divider}`);
    console.log(`  🔨 HAMMERCLOCK STORY BRIEF`);
    console.log(divider);
    console.log(`  Story    : ${story.id} — ${story.title}`);
    console.log(`  URL      : ${story.url}`);
    console.log(`  Type     : ${story.type ?? "—"}`);
    console.log(`  Priority : ${story.priority ?? "—"}`);
    console.log(`  State    : ${story.state ?? "—"}`);
    console.log(`  Sprint   : ${story.sprint ?? "—"}`);
    console.log(`  Branch   : ${branch}`);
    console.log(divider);
    console.log(`\n📋 DESCRIPTION\n`);
    console.log(story.description);
    console.log(`\n${divider}`);
    console.log(`\n🤖 AGENT ASSIGNMENT\n`);
    console.log(`  Lead       : ${assignment.lead}`);
    console.log(`  Specialists:`);
    assignment.specialists.forEach((s) => console.log(`               • ${s}`));
    console.log(`  Rationale  : ${assignment.rationale}`);
    console.log(`\n${divider}`);
    console.log(`\n✅ NEXT STEPS FOR AGENTS\n`);
    console.log(`  1. Implement all changes described above on branch: ${branch}`);
    console.log(`  2. Keep TypeScript strict — no untyped \`any\`.`);
    console.log(`  3. Preserve existing behavior unless the story explicitly allows breaking changes.`);
    console.log(`  4. When done, run:  npm run story:pr ${story.id} "${branch}"`);
    console.log(`     to create the PR and get the review link.\n`);
    console.log(divider);
}

async function main() {
    const issueId = process.argv[2];
    if (!issueId) {
        console.error("Usage: npm run story:start HC-15");
        process.exit(1);
    }

    console.log(`\n⏳ Fetching ${issueId} from YouTrack…`);
    const story = await fetchStory(issueId);
    console.log(`✅ Fetched: "${story.title}"`);

    const assignment = routeStoryToAgents(story);

    console.log(`⏳ Creating branch…`);
    const branch = createBranch(story.id, story.title);
    console.log(`✅ Branch created: ${branch}`);

    console.log(`⏳ Moving ${story.id} to In Progress in YouTrack…`);
    await setStoryState(
        story.issueInternalId,
        "In Progress",
        [
            `Work started from local workflow.`,
            `Branch: ${branch}`,
            `Lead: ${assignment.lead}`,
            `Specialists: ${assignment.specialists.join(", ")}`,
        ].join("\n")
    );
    console.log(`✅ ${story.id} is now In Progress.`);

    printBrief(story, assignment, branch);
}

main().catch((err) => {
    console.error("\n❌ Error:", err instanceof Error ? err.message : err);
    process.exit(1);
});


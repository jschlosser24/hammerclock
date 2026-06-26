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
 * create-pr.ts
 *
 * Usage:  npx tsx tools/create-pr.ts HC-15 [feature/hc-15-branch-name] [optional completion note]
 *
 * 1. Pushes the current branch to origin
 * 2. Creates a GitHub Pull Request via the GitHub REST API
 * 3. Moves the YouTrack story to In Review and stores the PR link as a note
 * 4. Prints the PR URL for review
 */

import {execSync} from "child_process";
import {readFileSync} from "fs";
import {resolve} from "path";
import {fetchStory, setStoryState} from "./youtrack.js";
import {routeStoryToAgents} from "./agent-router.js";

// Inline dotenv loading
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
        // Ignore missing .env
    }
}

loadEnv();

const REPO_ROOT = resolve(process.cwd());

function git(cmd: string): string {
    return execSync(`git ${cmd}`, {cwd: REPO_ROOT, encoding: "utf-8"}).trim();
}

function getRepoInfo(): { owner: string; repo: string } {
    const remoteUrl = git("remote get-url origin");
    // Handles both HTTPS and SSH remote URLs
    const match =
        remoteUrl.match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?$/) ??
        remoteUrl.match(/github\.com\/([^/]+)\/([^/.]+)/);
    if (!match) {
        throw new Error(
            `Could not parse GitHub owner/repo from remote URL: ${remoteUrl}`
        );
    }
    return {owner: match[1], repo: match[2]};
}

function getDefaultBranch(): string {
    try {
        return git("symbolic-ref refs/remotes/origin/HEAD")
            .replace("refs/remotes/origin/", "")
            .trim();
    } catch {
        return "main";
    }
}

function buildPRBody(
    story: Awaited<ReturnType<typeof fetchStory>>,
    assignment: ReturnType<typeof routeStoryToAgents>
): string {
    return `## ${story.id}: ${story.title}

### YouTrack Story
[${story.id}](${story.url}) — ${story.type ?? "Task"} · Priority: ${story.priority ?? "—"} · Sprint: ${story.sprint ?? "—"}

### Description
${story.description}

---

### Agent Assignment
- **Lead:** ${assignment.lead}
- **Specialists:**
${assignment.specialists.map((s) => `  - ${s}`).join("\n")}

> Routing rationale: ${assignment.rationale}

---

### Checklist
- [ ] Changes match story acceptance criteria
- [ ] TypeScript strict mode — no untyped \`any\`
- [ ] No regressions in existing behaviour
- [ ] Tests added or updated where applicable
- [ ] Docs updated if behaviour/API contracts changed

---
*PR generated automatically by the Hammerclock agent workflow.*
`;
}

async function createGitHubPR(
    owner: string,
    repo: string,
    title: string,
    body: string,
    head: string,
    base: string
): Promise<{ number: number; html_url: string }> {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        throw new Error("GITHUB_TOKEN is not set in your .env file.");
    }

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "Content-Type": "application/json",
        },
        body: JSON.stringify({title, body, head, base}),
    });

    if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`GitHub API error ${res.status}: ${errBody}`);
    }

    return res.json() as Promise<{ number: number; html_url: string }>;
}

async function main() {
    const issueId = process.argv[2];
    const branch = process.argv[3] ?? git("rev-parse --abbrev-ref HEAD");
    const completionNote = process.argv.slice(4).join(" ").trim();

    if (!issueId) {
        console.error("Usage: npm run story:pr HC-15 [branch-name]");
        process.exit(1);
    }

    console.log(`\n⏳ Fetching ${issueId} from YouTrack…`);
    const story = await fetchStory(issueId);
    const assignment = routeStoryToAgents(story);

    console.log(`⏳ Pushing branch "${branch}" to origin…`);
    try {
        execSync(`git push origin ${branch} --set-upstream`, {
            cwd: REPO_ROOT,
            stdio: "inherit",
        });
    } catch (err) {
        console.warn("⚠️  Push failed — branch may already be up to date.");
    }

    const {owner, repo} = getRepoInfo();
    const base = getDefaultBranch();
    const prTitle = `${story.id}: ${story.title}`;
    const prBody = buildPRBody(story, assignment);

    console.log(`⏳ Creating Pull Request on ${owner}/${repo}…`);
    const pr = await createGitHubPR(owner, repo, prTitle, prBody, branch, base);

    const youTrackNote = [
        `PR opened: ${pr.html_url}`,
        completionNote ? `Notes: ${completionNote}` : null,
    ]
        .filter(Boolean)
        .join("\n");

    console.log(`⏳ Moving ${story.id} to In Review in YouTrack…`);
    await setStoryState(story.issueInternalId, "In Review", youTrackNote);
    console.log(`✅ ${story.id} is now In Review.`);

    const divider = "═".repeat(72);
    console.log(`\n${divider}`);
    console.log(`  ✅ PULL REQUEST CREATED`);
    console.log(divider);
    console.log(`  Story  : ${story.id} — ${story.title}`);
    console.log(`  Branch : ${branch} → ${base}`);
    console.log(`  PR #   : ${pr.number}`);
    console.log(`  PR URL : ${pr.html_url}`);
    console.log(`\n  👉 Review and merge when ready:`);
    console.log(`     ${pr.html_url}`);
    console.log(`${divider}\n`);
}

main().catch((err) => {
    console.error("\n❌ Error:", err instanceof Error ? err.message : err);
    process.exit(1);
});


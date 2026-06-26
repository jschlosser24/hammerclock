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
 * story-note.ts
 *
 * Usage: npm run story:note HC-15 "Blocked by backend schema mismatch"
 *
 * Adds a note/comment to a YouTrack story while implementation is in progress.
 */

import {readFileSync} from "fs";
import {resolve} from "path";
import {addStoryComment, fetchStory} from "./youtrack.js";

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
        // Ignore missing .env and rely on environment variables.
    }
}

loadEnv();

async function main() {
    const issueId = process.argv[2];
    const note = process.argv.slice(3).join(" ").trim();

    if (!issueId || !note) {
        console.error('Usage: npm run story:note HC-15 "note text"');
        process.exit(1);
    }

    console.log(`\n⏳ Fetching ${issueId} from YouTrack…`);
    const story = await fetchStory(issueId);

    console.log(`⏳ Adding note to ${story.id}…`);
    await addStoryComment(story.issueInternalId, note);

    console.log(`✅ Note added to ${story.id}`);
    console.log(`   ${story.url}`);
}

main().catch((err) => {
    console.error("\n❌ Error:", err instanceof Error ? err.message : err);
    process.exit(1);
});


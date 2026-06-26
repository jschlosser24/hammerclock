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
 * YouTrack REST API client
 * Fetches and normalises a single issue by ID (e.g. "HC-15")
 */

export interface YouTrackTag {
    name: string;
}

export interface YouTrackCustomField {
    name: string;
    value:
        | string
        | { name: string }
        | { presentation: string }
        | null;
}

export interface YouTrackIssue {
    id: string;
    idReadable: string;
    summary: string;
    description: string | null;
    tags: YouTrackTag[];
    customFields: YouTrackCustomField[];
}

export interface NormalisedStory {
    issueInternalId: string;
    id: string;           // "HC-15"
    title: string;
    description: string;
    tags: string[];
    type: string | null;   // Bug | Feature | Task | Story | etc.
    priority: string | null;
    state: string | null;
    assignee: string | null;
    sprint: string | null;
    url: string;
}

function getYouTrackConfig(): { base: string; token: string } {
    const base = process.env.YOUTRACK_BASE_URL;
    const token = process.env.YOUTRACK_TOKEN;

    if (!base) throw new Error("YOUTRACK_BASE_URL is not set in your .env file.");
    if (!token) throw new Error("YOUTRACK_TOKEN is not set in your .env file.");

    return {base: base.replace(/\/$/, ""), token};
}

async function youTrackRequest(
    path: string,
    init?: RequestInit
): Promise<Response> {
    const {base, token} = getYouTrackConfig();

    const res = await fetch(`${base}${path}`, {
        ...init,
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            ...(init?.headers ?? {}),
        },
    });

    return res;
}

function resolveFieldValue(field: YouTrackCustomField): string | null {
    if (field.value === null || field.value === undefined) return null;
    if (typeof field.value === "string") return field.value;
    if (typeof field.value === "object" && "name" in field.value) return field.value.name;
    if (typeof field.value === "object" && "presentation" in field.value) return field.value.presentation;
    return null;
}

export async function fetchStory(issueId: string): Promise<NormalisedStory> {
    const {base} = getYouTrackConfig();

    const fields = [
        "id",
        "idReadable",
        "summary",
        "description",
        "tags(name)",
        "customFields(name,value(name,presentation))",
    ].join(",");

    const res = await youTrackRequest(`/api/issues/${issueId}?fields=${fields}`);

    if (!res.ok) {
        const body = await res.text();
        throw new Error(
            `YouTrack API error ${res.status} for issue ${issueId}: ${body}`
        );
    }

    const data = (await res.json()) as YouTrackIssue;

    const cf = (name: string): string | null => {
        const field = data.customFields?.find(
            (f) => f.name.toLowerCase() === name.toLowerCase()
        );
        return field ? resolveFieldValue(field) : null;
    };

    return {
        issueInternalId: data.id,
        id: data.idReadable,
        title: data.summary,
        description: data.description ?? "(no description provided)",
        tags: (data.tags ?? []).map((t) => t.name),
        type: cf("Type"),
        priority: cf("Priority"),
        state: cf("State"),
        assignee: cf("Assignee"),
        sprint: cf("Sprint"),
        url: `${base.replace(/\/$/, "")}/issue/${data.idReadable}`,
    };
}

export async function setStoryState(
    issueInternalId: string,
    state: string,
    note?: string
): Promise<void> {
    const res = await youTrackRequest("/api/commands", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            query: `State ${state}`,
            issues: [{id: issueInternalId}],
            ...(note ? {comment: note} : {}),
        }),
    });

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`YouTrack state update failed (${res.status}): ${body}`);
    }
}

export async function addStoryComment(
    issueInternalId: string,
    note: string
): Promise<void> {
    const text = note.trim();
    if (!text) {
        throw new Error("Cannot post an empty YouTrack note.");
    }

    const res = await youTrackRequest(
        `/api/issues/${issueInternalId}/comments?fields=id`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({text}),
        }
    );

    if (!res.ok) {
        const body = await res.text();
        throw new Error(`YouTrack note creation failed (${res.status}): ${body}`);
    }
}


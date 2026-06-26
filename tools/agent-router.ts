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
 * Agent Router
 * Maps a YouTrack story's type, tags, and title keywords to specialist
 * agent roles defined in agents.md
 */

import type {NormalisedStory} from "./youtrack.js";

export interface AgentAssignment {
    lead: string;
    specialists: string[];
    rationale: string;
}

const AGENT_PROFILES = {
    lead: "Lead Product Engineer Agent",
    frontend: "Expo Frontend Agent",
    ui: "UI System and Styling Agent",
    auth: "Authentication and Identity Agent",
    data: "Supabase Data and Migrations Agent",
    hooks: "Domain Hooks and Business Logic Agent",
    invoicing: "Invoicing and PDF Pipeline Agent",
    backend: "Backend API and PDF Rendering Agent",
    reliability: "Reliability, Error Handling, and UX Feedback Agent",
    testing: "Testing and Quality Agent",
    security: "Security and Compliance Agent",
    performance: "Performance and Bundle Health Agent",
    docs: "Documentation and Developer Experience Agent",
} as const;

type AgentKey = keyof typeof AGENT_PROFILES;

interface RoutingRule {
    keywords: string[];
    agents: AgentKey[];
}

const ROUTING_RULES: RoutingRule[] = [
    // Auth & identity
    {
        keywords: ["auth", "sign in", "sign up", "login", "logout", "clerk", "session", "token"],
        agents: ["auth", "security"],
    },
    // Database / schema
    {
        keywords: ["migration", "schema", "table", "column", "rls", "supabase", "sql", "query", "database"],
        agents: ["data", "hooks"],
    },
    // Invoicing
    {
        keywords: ["invoice", "pdf", "bulk", "zip", "download", "export", "billing", "generate"],
        agents: ["invoicing", "backend"],
    },
    // Backend
    {
        keywords: ["backend", "api", "endpoint", "express", "server", "pdfkit"],
        agents: ["backend"],
    },
    // UI / Styling
    {
        keywords: ["style", "tailwind", "nativewind", "dark mode", "theme", "css", "design", "layout"],
        agents: ["ui"],
    },
    // Performance
    {
        keywords: ["performance", "slow", "lag", "bundle", "rerender", "memo", "optimize", "lazy"],
        agents: ["performance"],
    },
    // Testing
    {
        keywords: ["test", "spec", "jest", "unit test", "regression", "coverage"],
        agents: ["testing"],
    },
    // Docs
    {
        keywords: ["docs", "readme", "documentation", "runbook", "setup guide", "onboarding"],
        agents: ["docs"],
    },
    // Security
    {
        keywords: ["security", "secret", "env var", "vulnerability", "pii", "permissions"],
        agents: ["security"],
    },
    // Error handling / UX
    {
        keywords: ["error", "snackbar", "alert", "feedback", "toast", "confirmation", "retry"],
        agents: ["reliability"],
    },
    // Screens / navigation
    {
        keywords: ["screen", "navigation", "tab", "route", "page", "modal", "component", "ui"],
        agents: ["frontend"],
    },
    // Business logic
    {
        keywords: ["hook", "logic", "calculation", "total", "date", "worklog", "job type", "client"],
        agents: ["hooks"],
    },
];

export function routeStoryToAgents(story: NormalisedStory): AgentAssignment {
    const searchText = [
        story.title,
        story.description,
        story.type ?? "",
        ...story.tags,
    ]
        .join(" ")
        .toLowerCase();

    const matchedAgents = new Set<AgentKey>();
    const matchedReasons: string[] = [];

    for (const rule of ROUTING_RULES) {
        for (const keyword of rule.keywords) {
            if (searchText.includes(keyword)) {
                rule.agents.forEach((a) => matchedAgents.add(a));
                matchedReasons.push(`"${keyword}"`);
                break; // one keyword match per rule is enough
            }
        }
    }

    // Always include testing for non-trivial work
    if (matchedAgents.size > 0 && !matchedAgents.has("testing")) {
        const nonDocOnly =
            matchedAgents.size > 1 ||
            (matchedAgents.size === 1 && !matchedAgents.has("docs"));
        if (nonDocOnly) matchedAgents.add("testing");
    }

    // Default fallback
    if (matchedAgents.size === 0) {
        matchedAgents.add("frontend");
        matchedAgents.add("hooks");
        matchedAgents.add("testing");
        matchedReasons.push("(default — no specific keywords matched)");
    }

    const specialistKeys = Array.from(matchedAgents);
    const specialists = specialistKeys.map((k) => AGENT_PROFILES[k]);

    return {
        lead: AGENT_PROFILES.lead,
        specialists,
        rationale: `Matched on: ${[...new Set(matchedReasons)].join(", ")}`,
    };
}


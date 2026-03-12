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

/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./app/**/*.{js,jsx,ts,tsx}",
        "./components/**/*.{js,jsx,ts,tsx}",
        "./App.tsx",
    ],
    presets: [require("nativewind/preset")],
    darkMode: 'class', // enables dark: prefix support
    theme: {
        extend: {
            colors: {
                // Core brand colors (already good)
                primary: {
                    DEFAULT: '#10b981',    // emerald-500
                    dark: '#059669',       // emerald-600
                    hover: '#047857',      // emerald-700
                },

                // Semantic palette – light/dark variants
                background: {
                    DEFAULT: '#ffffff',
                    dark: '#0f172a',       // slate-900
                },
                foreground: {
                    DEFAULT: '#0f172a',    // slate-900
                    dark: '#f1f5f9',       // slate-100
                },
                card: {
                    DEFAULT: '#ffffff',
                    dark: '#1e293b',       // slate-800
                },
                "card-dark": '#1e293b',  // optional alias if you prefer explicit

                muted: {
                    DEFAULT: '#64748b',    // slate-500
                    foreground: '#475569', // slate-700
                    dark: '#94a3b8',       // slate-400
                },
                "muted-foreground": {
                    DEFAULT: '#64748b',
                    dark: '#94a3b8',
                },

                input: {
                    DEFAULT: '#f1f5f9',    // slate-100
                    dark: '#334155',       // slate-700
                },
                border: {
                    DEFAULT: '#e2e8f0',    // slate-200
                    dark: '#334155',       // slate-700
                },

                // Optional extras you might use later
                accent: '#10b981',
                destructive: '#ef4444',  // red-500
                warning: '#f59e0b',      // amber-500
                success: '#10b981',
            },
        },
    },
    plugins: [],
}
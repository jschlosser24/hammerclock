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

import resolveConfig from 'tailwindcss/resolveConfig';
import tailwindConfig from '../tailwind.config.js';

const fullConfig = resolveConfig(tailwindConfig);

export const colors = fullConfig.theme?.colors as Record<string, any>;

/**
 * Get a Tailwind color value for use in non-className contexts
 * Usage: getTailwindColor('primary') or getTailwindColor('background.dark')
 */
export function getTailwindColor(path: string): string {
    const parts = path.split('.');
    let current: any = colors;

    for (const part of parts) {
        if (current && typeof current === 'object') {
            current = current[part] || current.DEFAULT;
        } else {
            return current || '#000';
        }
    }

    return typeof current === 'string' ? current : current?.DEFAULT || '#000';
}


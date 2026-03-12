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
 * Utility functions for date formatting and manipulation
 */

/**
 * Format date string from YYYY-MM-DD to MM/dd/YYYY for display
 * @param dateString Date string in YYYY-MM-DD format
 * @returns Formatted date string in MM/dd/YYYY format
 */
export const formatDateDisplay = (dateString: string): string => {
    const [year, month, day] = dateString.split('-');
    return `${month}/${day}/${year}`;
};

/**
 * Format date string from YYYY-MM-DD to a readable format
 * @param dateString Date string in YYYY-MM-DD format
 * @returns Formatted date string like "March 11, 2026"
 */
export const formatDateReadable = (dateString: string): string => {
    const date = new Date(dateString + 'T00:00:00');
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
};

/**
 * Get the start of the current month in YYYY-MM-DD format
 * @returns Date string in YYYY-MM-DD format for the first day of the current month
 */
export const getStartOfCurrentMonth = (): string => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
};

/**
 * Get today's date in YYYY-MM-DD format
 * @returns Date string in YYYY-MM-DD format for today
 */
export const getTodayDate = (): string => {
    return new Date().toISOString().split('T')[0];
};


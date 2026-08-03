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

type NumericLike = number | string | null | undefined;

export interface TaxableInvoiceItem {
    total: number;
    tax_rate?: NumericLike;
}

export function parseNumericValue(value: NumericLike): number | null {
    if (value == null || value === '') {
        return null;
    }

    const parsed = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function clampTaxRate(value: number): number {
    return Math.min(100, Math.max(0, value));
}

export function roundCurrency(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatTaxPercent(value: number): string {
    return clampTaxRate(value).toFixed(2);
}

export function sanitizeTaxRateInput(text: string): string {
    let cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');

    if (parts.length > 2) {
        cleaned = `${parts[0]}.${parts.slice(1).join('')}`;
    }

    const normalizedParts = cleaned.split('.');
    if (normalizedParts.length === 2) {
        cleaned = `${normalizedParts[0]}.${normalizedParts[1].substring(0, 2)}`;
    }

    if (cleaned.length > 1 && cleaned[0] === '0' && cleaned[1] !== '.') {
        cleaned = cleaned.substring(1);
    }

    const parsed = parseNumericValue(cleaned);
    if (parsed != null && parsed > 100) {
        return '100';
    }

    return cleaned;
}

export function calculateTaxAmount(subtotal: number, taxPercent: number): number {
    return roundCurrency(subtotal * (clampTaxRate(taxPercent) / 100));
}

export function resolveTaxRate(jobTypeTaxRate: NumericLike, clientOverrideTaxRate: NumericLike): number {
    return clampTaxRate(parseNumericValue(clientOverrideTaxRate) ?? parseNumericValue(jobTypeTaxRate) ?? 0);
}

export function calculateResolvedTaxSummary(items: TaxableInvoiceItem[]): { taxAmount: number; effectiveTaxPercent: number } {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    const taxAmount = roundCurrency(
        items.reduce((sum, item) => {
            const itemTaxRate = clampTaxRate(parseNumericValue(item.tax_rate) ?? 0);
            return sum + (item.total * itemTaxRate) / 100;
        }, 0)
    );

    return {
        taxAmount,
        effectiveTaxPercent: subtotal > 0 ? (taxAmount / subtotal) * 100 : 0,
    };
}

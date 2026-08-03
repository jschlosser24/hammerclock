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

import {Platform} from 'react-native';
import * as Sharing from 'expo-sharing';
import {InvoiceItem} from '@/hooks/useInvoice';
import {Client, User} from '@/lib/types';

export type InvoiceFormat = 'format-a' | 'format-b';

export interface InvoiceGenerationOptions {
    client: Client;
    user: User;
    items: InvoiceItem[];
    subtotal: number;
    taxPercent: number;
    taxAmount?: number;
    total: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    format: InvoiceFormat;
    paymentLink?: string;
    customerPortalUrl?: string;
    includeQrCode?: boolean;
    materialPartialPayments?: { [key: string]: number }; // Maps material item ID to paid amount
    workLogPartialPayments?: { [key: string]: number }; // Maps work log ID to paid_amount
}

// Backend API configuration
const PDF_API_BASE_URL = process.env.EXPO_PUBLIC_PDF_API_URL || 'http://localhost:3001';

// ============================================================================
// PDF GENERATION
// ============================================================================

/**
 * Generate a PDF document for a single invoice via backend API
 */
export async function generateInvoicePDF(options: InvoiceGenerationOptions): Promise<Blob> {
    try {
        const response = await fetch(`${PDF_API_BASE_URL}/api/generate-invoice-pdf`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(options),
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.statusText}`);
        }

        return await response.blob();
    } catch (error) {
        throw new Error(`Failed to generate PDF: ${(error as Error).message}`);
    }
}

/**
 * Generate multiple PDFs as a zip file via backend API
 */
export async function generateInvoiceZip(invoices: InvoiceGenerationOptions[]): Promise<Blob> {
    try {
        const response = await fetch(`${PDF_API_BASE_URL}/api/generate-invoices-zip`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({invoices}),
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.statusText}`);
        }

        return await response.blob();
    } catch (error) {
        throw new Error(`Failed to generate invoices zip: ${(error as Error).message}`);
    }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Convert blob to base64 string
 */
async function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}


// ============================================================================
// EXPORT FUNCTIONS
// ============================================================================

/**
 * Download invoice PDF
 */
export async function downloadInvoicePDF(pdfBlob: Blob, invoiceNumber: string): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, download directly
            const blobUrl = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = `invoice-${invoiceNumber}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 100);
        } else {
            // On native platforms, use share dialog
            const base64Data = await blobToBase64(pdfBlob);
            const base64WithoutPrefix = base64Data.split(',')[1];

            await Sharing.shareAsync(`data:application/pdf;base64,${base64WithoutPrefix}`, {
                mimeType: 'application/pdf',
                dialogTitle: 'Save Invoice',
                UTI: 'com.adobe.pdf',
            });
        }
    } catch (error) {
        throw new Error(`Failed to download invoice: ${(error as Error).message}`);
    }
}

/**
 * Download multiple invoices as a zip file
 */
export async function downloadInvoicesZip(zipBlob: Blob, fileName: string = 'invoices.zip'): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, download directly
            const blobUrl = URL.createObjectURL(zipBlob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 100);
        } else {
            // On native platforms, use share dialog
            const base64Data = await blobToBase64(zipBlob);
            const base64WithoutPrefix = base64Data.split(',')[1];

            await Sharing.shareAsync(`data:application/zip;base64,${base64WithoutPrefix}`, {
                mimeType: 'application/zip',
                dialogTitle: 'Save Invoices',
            });
        }
    } catch (error) {
        throw new Error(`Failed to download invoices: ${(error as Error).message}`);
    }
}

/**
 * Print invoice directly using native print dialog
 */
export async function printInvoice(pdfBlob: Blob): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, open PDF in new window and trigger print
            const blobUrl = URL.createObjectURL(pdfBlob);
            const printWindow = window.open(blobUrl);

            if (printWindow) {

                // Revoke object URL when window is closed by user
                printWindow.onbeforeunload = () => {
                    URL.revokeObjectURL(blobUrl);
                };
            } else {
                URL.revokeObjectURL(blobUrl);
                throw new Error('Could not open print window');
            }
        } else {
            // On native, share for printing
            const base64Data = await blobToBase64(pdfBlob);
            const base64WithoutPrefix = base64Data.split(',')[1];

            await Sharing.shareAsync(`data:application/pdf;base64,${base64WithoutPrefix}`, {
                mimeType: 'application/pdf',
                dialogTitle: 'Print Invoice',
                UTI: 'com.adobe.pdf',
            });
        }
    } catch (error) {
        throw new Error(`Failed to print invoice: ${(error as Error).message}`);
    }
}

/**
 * Share invoice PDF
 */
export async function shareInvoicePDF(pdfBlob: Blob): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, download the PDF
            const blobUrl = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = 'invoice.pdf';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 100);
        } else {
            // On native, use share dialog
            const base64Data = await blobToBase64(pdfBlob);
            const base64WithoutPrefix = base64Data.split(',')[1];

            await Sharing.shareAsync(`data:application/pdf;base64,${base64WithoutPrefix}`, {
                mimeType: 'application/pdf',
                dialogTitle: 'Share Invoice',
                UTI: 'com.adobe.pdf',
            });
        }
    } catch (error) {
        throw new Error(`Failed to share invoice: ${(error as Error).message}`);
    }
}

export interface SendInvoiceEmailOptions {
    invoiceOptions: InvoiceGenerationOptions;
    recipientEmail: string;
    invoiceNumber: string;
    senderName: string;
}

/**
 * Send invoice PDF directly to client email via backend.
 * On mobile, falls back to expo-sharing if the backend call fails or email is not configured.
 */
export async function sendInvoiceEmail(options: SendInvoiceEmailOptions): Promise<'sent' | 'shared'> {
    try {
        const response = await fetch(`${PDF_API_BASE_URL}/api/send-invoice-email`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(options),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({})) as { error?: string };
            throw new Error(errorData.error || `API error: ${response.statusText}`);
        }

        return 'sent';
    } catch (error) {
        if (Platform.OS !== 'web') {
            const pdfBlob = await generateInvoicePDF(options.invoiceOptions);
            const base64Data = await blobToBase64(pdfBlob);
            const base64WithoutPrefix = base64Data.split(',')[1];

            await Sharing.shareAsync(`data:application/pdf;base64,${base64WithoutPrefix}`, {
                mimeType: 'application/pdf',
                dialogTitle: `Send invoice to ${options.recipientEmail}`,
                UTI: 'com.adobe.pdf',
            });
            return 'shared';
        }
        throw error;
    }
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Generate unique invoice number based on date and client
 */
export function generateInvoiceNumber(clientName: string, invoiceDate: string): string {
    const date = new Date(invoiceDate);
    const year = date.getFullYear().toString();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `INV-${year}${month}${day}-${clientName}`;
}

/**
 * Generate due date (default: 30 days from invoice date)
 */
export function generateDueDate(invoiceDate: string, days: number = 30): string {
    const date = new Date(invoiceDate);
    date.setDate(date.getDate() + days);
    return date.toISOString().split('T')[0];
}

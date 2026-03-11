import {Platform} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {InvoiceItem} from '@/hooks/useInvoice';
import {Database} from '@/lib/database.types';

type Client = Database['public']['Tables']['client']['Row'];
type User = Database['public']['Tables']['user']['Row'];

export type InvoiceFormat = 'format-a' | 'format-b';

export interface InvoiceGenerationOptions {
    client: Client;
    user: User;
    items: InvoiceItem[];
    total: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    format: InvoiceFormat;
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

/**
 * Convert blob to text string
 */
async function blobToText(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsText(blob);
    });
}

/**
 * Format currency values consistently across all platforms
 */
function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
}

/**
 * Format dates consistently across all platforms
 */
function formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

// ============================================================================
// HTML GENERATION
// ============================================================================

/**
 * Generate consistent HTML for invoices that works on all platforms
 */
function generateInvoiceHTML(options: InvoiceGenerationOptions): string {
    const {client, user, items, total, invoiceNumber, invoiceDate, dueDate, format} = options;

    // Call the appropriate format generator
    if (format === 'format-a') {
        return generateClassicInvoiceHTML(options);
    } else {
        return generateProfessionalInvoiceHTML(options);
    }
}

/**
 * Generate Classic Invoice HTML (format-a)
 * Simple and clean layout
 */
function generateClassicInvoiceHTML(options: InvoiceGenerationOptions): string {
    const {client, user, items, total, invoiceNumber, invoiceDate, dueDate} = options;

    const logoImg = user.company_logo_url
        ? `<img src="${user.company_logo_url}" style="max-width: 150px; height: auto; margin-bottom: 15px;" alt="Logo" />`
        : '';

    // Split items into work and material
    const workItems = items.filter(item => item.type === 'work');
    const materialItems = items.filter(item => item.type === 'material');

    const allItems = [...workItems, ...materialItems];

    const itemsHTML = allItems
        .map(
            (item) => `
        <tr>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: left; font-size: 10pt;">${item.description}</td>
            <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right; font-size: 10pt;">${formatCurrency(item.total)}</td>
        </tr>
    `
        )
        .join('');

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${invoiceNumber}</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 11pt;
                line-height: 1.6;
                color: #333;
            }
            
            .container {
                max-width: 8.5in;
                margin: 0 auto;
                padding: 0.5in;
                background: white;
            }
            
            .header {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                margin-bottom: 1.5rem;
                border-bottom: 2px solid #047857;
                padding-bottom: 0.5rem;
            }
            
            .company-section {
                flex: 1;
            }
            
            .company-name {
                font-size: 16pt;
                font-weight: bold;
                margin-top: 0.5rem;
            }
            
            .invoice-header-right {
                text-align: right;
            }
            
            .invoice-number {
                font-size: 14pt;
                font-weight: bold;
                margin-bottom: 0.5rem;
            }
            
            .invoice-date {
                font-size: 10pt;
                color: #666;
            }
            
            .billing-info {
                margin-bottom: 1.5rem;
            }
            
            .billing-label {
                font-weight: bold;
                font-size: 10pt;
                margin-bottom: 0.25rem;
                text-transform: uppercase;
            }
            
            .billing-details {
                font-size: 10pt;
                line-height: 1.6;
            }
            
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 1.5rem 0;
            }
            
            th {
                background-color: #047857;
                padding: 10px;
                text-align: left;
                font-weight: bold;
                color: #fff;
                font-size: 10pt;
            }
            
            .totals-section {
                margin-top: 1.5rem;
                display: flex;
                justify-content: flex-end;
            }
            
            .totals-box {
                width: 250px;
            }
            
            .total-row {
                display: flex;
                justify-content: space-between;
                padding: 8px 0;
                border-bottom: 1px solid #ddd;
                font-size: 10pt;
            }
            
            .final-total {
                display: flex;
                justify-content: space-between;
                padding: 10px 0;
                margin-top: 8px;
                border-top: 2px solid #047857;
                font-weight: bold;
                font-size: 12pt;
            }
            
            @media print {
                body {
                    margin: 0;
                    padding: 0;
                }
                .container {
                    margin: 0;
                    padding: 0.5in;
                    max-width: 100%;
                }
            }
            
            @page {
                size: letter;
                margin: 0.5in;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="company-section">
                    ${logoImg}
                    <div class="company-name">${user.first_name} ${user.last_name}</div>
                </div>
                <div class="invoice-header-right">
                    <div class="invoice-number">INVOICE #${invoiceNumber}</div>
                    <div class="invoice-date">Date: ${formatDate(invoiceDate)}</div>
                    <div class="invoice-date">Due: ${formatDate(dueDate)}</div>
                </div>
            </div>

            <div class="billing-info">
                <div class="billing-label">Bill To</div>
                <div class="billing-details">
                    <div>${client.first_name} ${client.last_name}</div>
                    ${client.email ? `<div>${client.email}</div>` : ''}
                    ${client.phone ? `<div>${client.phone}</div>` : ''}
                </div>
            </div>

            <table>
                <thead>
                    <tr>
                        <th style="text-align: left;">Description</th>
                        <th style="text-align: right;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsHTML}
                </tbody>
            </table>

            <div class="totals-section">
                <div class="totals-box">
                    <div class="final-total">
                        <span>Total:</span>
                        <span>${formatCurrency(total)}</span>
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>
    `;
}

/**
 * Generate Professional Invoice HTML (format-b)
 * Detailed layout with client info
 */
function generateProfessionalInvoiceHTML(options: InvoiceGenerationOptions): string {
    const {client, user, items, total, invoiceNumber, invoiceDate, dueDate} = options;

    const logoImg = user.company_logo_url
        ? `<img src="${user.company_logo_url}" style="max-width: 200px; height: auto; margin-bottom: 20px;" alt="Logo" />`
        : '';

    // Split items into work and material
    const workItems = items.filter(item => item.type === 'work');
    const materialItems = items.filter(item => item.type === 'material');

    const workTotal = workItems.reduce((sum, item) => sum + item.total, 0);
    const materialTotal = materialItems.reduce((sum, item) => sum + item.total, 0);

    // Generate HTML for work items
    const workItemsHTML = workItems
        .map(
            (item) => `
        <tr>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: left;">${item.description}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${item.quantity.toFixed(2)}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.unit_price)}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.total)}</td>
        </tr>
    `
        )
        .join('');

    // Generate HTML for material items
    const materialItemsHTML = materialItems
        .map(
            (item) => `
        <tr>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: left;">${item.description}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${item.quantity.toFixed(2)}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.unit_price)}</td>
            <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.total)}</td>
        </tr>
    `
        )
        .join('');

    return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${invoiceNumber}</title>
        <style>
            * {
                margin: 0;
                padding: 0;
                box-sizing: border-box;
            }
            
            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
                font-size: 11pt;
                line-height: 1.6;
                color: #333;
            }
            
            .container {
                max-width: 8.5in;
                margin: 0 auto;
                padding: 0.5in;
                background: white;
            }
            
            .header {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                margin-bottom: 2rem;
                padding-bottom: 1rem;
                border-bottom: 2px solid #000;
            }
            
            .company-section {
                flex: 1;
            }
            
            .company-logo {
                max-width: 2in;
                height: auto;
                margin-bottom: 0.5rem;
            }
            
            .company-name {
                font-size: 16pt;
                font-weight: bold;
                color: #000;
            }
            
            .invoice-title {
                font-size: 32pt;
                font-weight: bold;
                text-align: right;
                flex: 1;
                color: #000;
            }
            
            .invoice-meta {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 2rem;
                margin-bottom: 2rem;
            }
            
            .meta-item {
                display: flex;
                justify-content: space-between;
                margin-bottom: 0.5rem;
            }
            
            .meta-label {
                font-weight: bold;
                color: #000;
            }
            
            .section-title {
                font-size: 11pt;
                font-weight: bold;
                margin-top: 1.5rem;
                margin-bottom: 0.5rem;
                text-transform: uppercase;
                border-bottom: 1px solid #000;
                padding-bottom: 0.25rem;
                color: #000;
            }
            
            .billing-info {
                margin-bottom: 2rem;
                font-size: 10pt;
                line-height: 1.8;
            }
            
            .billing-info div {
                margin-bottom: 0.25rem;
            }
            
            table {
                width: 100%;
                border-collapse: collapse;
                margin: 1.5rem 0;
                font-size: 10pt;
            }
            
            th {
                background-color: #047857;
                padding: 12px;
                text-align: left;
                font-weight: bold;
                border-bottom: 2px solid #000;
                color: #fff;
            }
            
            td {
                padding: 12px;
                border-bottom: 1px solid #eee;
            }
            
            .section-subtotal {
                display: flex;
                justify-content: flex-end;
                margin-top: 1rem;
                margin-bottom: 2rem;
                padding-top: 0.5rem;
                border-top: 1px solid #000;
            }
            
            .subtotal-content {
                width: 300px;
            }
            
            .subtotal-row {
                display: flex;
                justify-content: space-between;
                font-weight: bold;
                font-size: 11pt;
                color: #000;
            }
            
            .totals-section {
                margin-top: 2rem;
                padding-top: 1rem;
                border-top: 2px solid #000;
                display: flex;
                justify-content: flex-end;
            }
            
            .totals {
                width: 300px;
            }
            
            .total-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 0.5rem;
                font-size: 11pt;
            }
            
            .total-label {
                font-weight: bold;
                color: #000;
            }
            
            .final-total {
                display: flex;
                justify-content: space-between;
                margin-top: 1rem;
                padding-top: 1rem;
                border-top: 2px solid #000;
                font-size: 14pt;
                font-weight: bold;
                color: #000;
            }
            
            .footer {
                margin-top: 2rem;
                padding-top: 1rem;
                border-top: 1px solid #ccc;
                text-align: center;
                color: #666;
                font-size: 9pt;
            }
            
            @media print {
                body {
                    margin: 0;
                    padding: 0;
                }
                .container {
                    margin: 0;
                    padding: 0.5in;
                    max-width: 100%;
                }
                a {
                    color: inherit;
                    text-decoration: none;
                }
            }
            
            @page {
                size: letter;
                margin: 0.5in;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <div class="company-section">
                    ${logoImg}
                    <div class="company-name">${user.first_name} ${user.last_name}</div>
                </div>
                <div class="invoice-title">INVOICE</div>
            </div>

            <div class="invoice-meta">
                <div>
                    <div class="meta-item">
                        <span class="meta-label">Invoice #:</span>
                        <span>${invoiceNumber}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Date:</span>
                        <span>${formatDate(invoiceDate)}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Due Date:</span>
                        <span>${formatDate(dueDate)}</span>
                    </div>
                </div>
            </div>

            <div class="section-title">Bill To</div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                <div class="billing-info" style="flex: 1;">
                    <div>${client.first_name} ${client.last_name}</div>
                    ${client.first_street ? `<div>${client.first_street}</div>` : ''}
                    ${client.second_street ? `<div>${client.second_street}</div>` : ''}
                    ${client.city || client.state || client.zip ? `<div>${client.city}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}</div>` : ''}
                </div>
                <div class="billing-info" style="flex: 1; text-align: right;">
                    ${client.email ? `<div>${client.email}</div>` : ''}
                    ${client.phone ? `<div>${client.phone}</div>` : ''}
                </div>
            </div>

            ${workItems.length > 0 ? `
            <div class="section-title">Labor</div>
            <table>
                <thead>
                    <tr>
                        <th>Description</th>
                        <th style="text-align: right;">Quantity</th>
                        <th style="text-align: right;">Unit Price</th>
                        <th style="text-align: right;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${workItemsHTML}
                </tbody>
            </table>
            <div class="section-subtotal">
                <div class="subtotal-content">
                    <div class="subtotal-row">
                        <span>Labor Total:</span>
                        <span>${formatCurrency(workTotal)}</span>
                    </div>
                </div>
            </div>
            ` : ''}

            ${materialItems.length > 0 ? `
            <div class="section-title">Materials</div>
            <table>
                <thead>
                    <tr>
                        <th>Description</th>
                        <th style="text-align: right;">Quantity</th>
                        <th style="text-align: right;">Unit Price</th>
                        <th style="text-align: right;">Amount</th>
                    </tr>
                </thead>
                <tbody>
                    ${materialItemsHTML}
                </tbody>
            </table>
            <div class="section-subtotal">
                <div class="subtotal-content">
                    <div class="subtotal-row">
                        <span>Materials Total:</span>
                        <span>${formatCurrency(materialTotal)}</span>
                    </div>
                </div>
            </div>
            ` : ''}

            <div class="totals-section">
                <div class="totals">
                    ${workItems.length > 0 && materialItems.length > 0 ? `
                    <div class="total-row">
                        <span class="total-label">Labor:</span>
                        <span>${formatCurrency(workTotal)}</span>
                    </div>
                    <div class="total-row">
                        <span class="total-label">Materials:</span>
                        <span>${formatCurrency(materialTotal)}</span>
                    </div>
                    ` : ''}
                    <div class="total-row">
                        <span class="total-label">Tax:</span>
                        <span>$0.00</span>
                    </div>
                    <div class="total-row">
                        <span class="total-label">Discount:</span>
                        <span>$0.00</span>
                    </div>
                    <div class="final-total">
                        <span>TOTAL DUE:</span>
                        <span>${formatCurrency(total)}</span>
                    </div>
                </div>
            </div>

            <div class="footer">
                <p>Thank you for your business!</p>
                <p>© ${new Date().getFullYear()} ${user.first_name} ${user.last_name}. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
    `;
}

// ============================================================================
// PDF GENERATION
// ============================================================================

/**
 * Generate a PDF document for the invoice that works on all platforms
 */
export async function generateInvoicePDF(options: InvoiceGenerationOptions): Promise<Blob> {
    const html = generateInvoiceHTML(options);

    if (Platform.OS === 'web') {
        // On web, use html2pdf to generate a proper PDF
        return await generatePdfOnWeb(html, options.invoiceNumber);
    } else {
        // On native (iOS/Android), use expo-print with HTML
        return await generatePdfOnNative(html);
    }
}

/**
 * Generate PDF on web by opening invoice in print window
 * User can save as PDF using browser's print-to-PDF functionality
 */
async function generatePdfOnWeb(html: string, invoiceNumber: string): Promise<Blob> {
    try {
        // Create an HTML blob that can be opened in the browser
        const htmlBlob = new Blob([html], {type: 'text/html;charset=utf-8'});
        return htmlBlob;
    } catch (error) {
        throw new Error(`Failed to generate PDF: ${(error as Error).message}`);
    }
}


/**
 * Generate PDF on native platforms using expo-print
 */
async function generatePdfOnNative(html: string): Promise<Blob> {
    try {
        const printResult = await Print.printToFileAsync({html});
        const response = await fetch(printResult.uri);
        return await response.blob();
    } catch (error) {
        throw new Error(`Failed to generate PDF: ${(error as Error).message}`);
    }
}

// ============================================================================
// EXPORT FUNCTIONS
// ============================================================================

/**
 * Download invoice PDF by opening in browser window
 * User can save as PDF using browser's print-to-PDF functionality
 */
export async function downloadInvoicePDF(
    pdfBlob: Blob,
    invoiceNumber: string
): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, open the HTML invoice in a new window
            const blobUrl = URL.createObjectURL(pdfBlob);
            const downloadWindow = window.open(blobUrl);

            if (!downloadWindow) {
                URL.revokeObjectURL(blobUrl);
                throw new Error('Could not open download window');
            }

            // Clean up after a delay
            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 5000);
        } else {
            // On native platforms, use share dialog for file save
            const base64Data = await blobToBase64(pdfBlob);
            await Sharing.shareAsync(base64Data, {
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
 * Print invoice directly using native print dialog
 */
export async function printInvoice(pdfBlob: Blob): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, open the HTML in a new window and trigger print
            const blobUrl = URL.createObjectURL(pdfBlob);
            const printWindow = window.open(blobUrl);

            if (printWindow) {
                // Wait for the content to load then print
                printWindow.onload = () => {
                    printWindow.print();
                    // Close after printing
                    setTimeout(() => {
                        printWindow.close();
                        URL.revokeObjectURL(blobUrl);
                    }, 500);
                };
            } else {
                URL.revokeObjectURL(blobUrl);
                throw new Error('Could not open print window');
            }
        } else {
            // On native platforms, use expo-print
            const htmlText = await blobToText(pdfBlob);
            await Print.printAsync({html: htmlText});
        }
    } catch (error) {
        throw new Error(`Failed to print invoice: ${(error as Error).message}`);
    }
}

/**
 * Save invoice PDF to device and open share dialog
 */
export async function shareInvoicePDF(
    pdfBlob: Blob
): Promise<void> {
    try {
        if (Platform.OS === 'web') {
            // On web, download the HTML as file
            const blobUrl = URL.createObjectURL(pdfBlob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = 'invoice.html';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            setTimeout(() => {
                URL.revokeObjectURL(blobUrl);
            }, 100);
        } else {
            // On native, use share dialog
            const htmlText = await blobToText(pdfBlob);
            const base64Data = await blobToBase64(pdfBlob);

            await Sharing.shareAsync(base64Data, {
                mimeType: 'text/html',
                dialogTitle: 'Share Invoice',
            });
        }
    } catch (error) {
        throw new Error(`Failed to share invoice: ${(error as Error).message}`);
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




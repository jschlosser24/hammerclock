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

import express, {Request, Response} from 'express';
import cors from 'cors';
import PDFDocument from 'pdfkit';
import JSZip from 'jszip';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({limit: '50mb'}));

interface InvoiceItem {
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
    type: 'work' | 'material';
}

interface InvoiceGenerationRequest {
    client: {
        first_name: string;
        last_name: string;
        email?: string;
        phone?: string;
        first_street?: string;
        second_street?: string;
        city?: string;
        state?: string;
        zip?: string;
    };
    user: {
        first_name: string;
        last_name: string;
        company_logo_url?: string;
    };
    items: InvoiceItem[];
    subtotal: number;
    taxPercent: number;
    total: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    format: 'format-a' | 'format-b';
}

interface BulkInvoiceRequest {
    invoices: InvoiceGenerationRequest[];
}

// Simple in-memory cache for logos
const logoCache = new Map<string, Buffer | null>();

// Helper function to fetch remote image as buffer with caching
async function fetchImageAsBuffer(imageUrl: string): Promise<Buffer | null> {
    // Check cache first
    if (logoCache.has(imageUrl)) {
        return logoCache.get(imageUrl) || null;
    }

    try {
        const response = await fetch(imageUrl);
        if (!response.ok) {
            console.warn(`Failed to fetch image: ${response.statusText}`);
            logoCache.set(imageUrl, null);
            return null;
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        logoCache.set(imageUrl, buffer);
        return buffer;
    } catch (error) {
        console.warn('Could not fetch image:', error);
        logoCache.set(imageUrl, null);
        return null;
    }
}

// Helper functions
function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
}

function formatDate(dateString: string): string {
    // Parse the date string (YYYY-MM-DD format) as local date, not UTC
    const [year, month, day] = dateString.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

// PDF Generation using PDFKit
async function generateInvoicePDF(options: InvoiceGenerationRequest): Promise<Buffer> {
    // Fetch logo image if URL is provided
    let logoBuffer: Buffer | null = null;
    if (options.user.company_logo_url) {
        logoBuffer = await fetchImageAsBuffer(options.user.company_logo_url);
    }

    return new Promise((resolve, reject) => {
        const buffers: Buffer[] = [];
        const doc = new PDFDocument({
            size: 'letter',
            margin: 36,
        });

        doc.on('data', (chunk: Buffer) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        if (options.format === 'format-a') {
            generateClassicInvoice(doc, options, logoBuffer);
        } else {
            generateProfessionalInvoice(doc, options, logoBuffer);
        }

        doc.end();
    });
}

// Classic Invoice Format (format-a)
function generateClassicInvoice(doc: any, options: InvoiceGenerationRequest, logoBuffer: Buffer | null) {
    const {client, user, items, total, invoiceNumber, invoiceDate, dueDate} = options;

    // Header with logo and company name side by side
    let logoBottomY = 50;
    if (logoBuffer) {
        try {
            doc.image(logoBuffer, 50, 50, {width: 100});
            logoBottomY = 160;
        } catch (err) {
            console.warn('Could not render logo:', err);
        }
    }

    // Company name positioned to the right of logo
    doc.fontSize(18).font('Helvetica-Bold').text(`${user.first_name} ${user.last_name}`, 160, 60);

    // Invoice title and details on the right
    const pageRight = 550;
    const pageLeft = 50;
    const pageWidth = 500;
    doc.fontSize(24).font('Helvetica-Bold').text('INVOICE', pageLeft, 60, {width: pageWidth, align: 'right'});

    // Invoice details - all right aligned on same column (single spaced)
    doc.fontSize(10).font('Helvetica');
    doc.text(`Invoice #: ${invoiceNumber}`, pageLeft, 100, {width: pageWidth, align: 'right'});
    doc.text(`Date: ${formatDate(invoiceDate)}`, pageLeft, 112, {width: pageWidth, align: 'right'});
    doc.text(`Due: ${formatDate(dueDate)}`, pageLeft, 124, {width: pageWidth, align: 'right'});

    // Divider line
    doc.moveTo(pageLeft, 160).lineTo(pageRight, 160).stroke();

    // Bill To section - LEFT SIDE with name and address
    const billToY = 180;
    const leftColumnX = pageLeft;
    const rightColumnX = pageLeft + pageWidth / 2 + 30;

    doc.fontSize(10).font('Helvetica-Bold').fillColor('black');
    doc.text('BILL TO:', leftColumnX, billToY);

    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`${client.first_name} ${client.last_name}`, leftColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.first_street) doc.text(client.first_street, leftColumnX, billToY + 30, {width: pageWidth / 2 - 30});
    if (client.second_street) doc.text(client.second_street, leftColumnX, billToY + 42, {width: pageWidth / 2 - 30});
    if (client.city || client.state || client.zip) {
        const location = `${client.city || ''}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}`;
        doc.text(location, leftColumnX, billToY + (client.second_street ? 54 : 42), {width: pageWidth / 2 - 30});
    }

    // Contact info - RIGHT SIDE (email and phone)
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('CONTACT:', rightColumnX, billToY);

    doc.fontSize(10).font('Helvetica');
    if (client.email) doc.text(client.email, rightColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.phone) doc.text(client.phone, rightColumnX, billToY + 33, {width: pageWidth / 2 - 30});

    // Items table
    const tableTop = 270;
    const tableLeft = pageLeft;
    const tableWidth = pageWidth;
    const rowHeight = 25;

    // Table header with background - text color black
    doc.rect(tableLeft, tableTop, tableWidth, rowHeight).fill('#10b981');
    doc.fontSize(10).font('Helvetica-Bold').fillColor('black');
    doc.text('Description', tableLeft + 10, tableTop + 7, {width: tableWidth - 120});
    doc.text('Amount', tableLeft, tableTop + 7, {width: tableWidth, align: 'right'});

    // Table rows
    doc.fillColor('black').font('Helvetica').fontSize(10);

    const workItems = items.filter((item) => item.type === 'work');
    const materialItems = items.filter((item) => item.type === 'material');
    const allItems = [...workItems, ...materialItems];

    let currentY = tableTop + rowHeight;
    allItems.forEach((item) => {
        doc.text(item.description, tableLeft + 10, currentY + 10, {width: tableWidth - 120});
        doc.text(formatCurrency(item.total), tableLeft, currentY + 10, {width: tableWidth, align: 'right'});
        doc.moveTo(tableLeft, currentY + rowHeight).lineTo(tableLeft + tableWidth, currentY + rowHeight).stroke('#ddd');
        currentY += rowHeight;
    });

    // Totals section - fixed positioning with proper right margin
    currentY += 15;
    doc.fontSize(11).font('Helvetica-Bold');
    doc.moveTo(tableLeft + 250, currentY).lineTo(tableLeft + tableWidth, currentY).stroke();
    currentY += 10;

    // Subtotal
    doc.fontSize(11);
    doc.text('Subtotal:', tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.subtotal), tableLeft + tableWidth / 2, currentY, {
        width: tableWidth / 2,
        align: 'right'
    });
    currentY += 15;

    // Tax (if applicable)
    if (options.taxPercent > 0) {
        const taxAmount = options.subtotal * (options.taxPercent / 100);
        doc.fontSize(11);
        doc.text(`Tax (${options.taxPercent}%):`, tableLeft + tableWidth / 2, currentY, {
            width: tableWidth / 2,
            align: 'left'
        });
        doc.text(formatCurrency(taxAmount), tableLeft + tableWidth / 2, currentY, {
            width: tableWidth / 2,
            align: 'right'
        });
        currentY += 15;
    }

    // Total
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text('TOTAL:', tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.total), tableLeft + tableWidth / 2, currentY, {
        width: tableWidth / 2,
        align: 'right'
    });
    doc.moveTo(tableLeft + 250, currentY + 20).lineTo(tableLeft + tableWidth, currentY + 20).stroke();

    // Footer
    doc.fontSize(8).font('Helvetica').fillColor('#999');
    doc.text('Thank you for your business!', pageLeft, doc.page.height - 70, {align: 'center'});
    doc.text(`© ${new Date().getFullYear()} ${user.first_name} ${user.last_name}. All rights reserved.`, pageLeft, doc.page.height - 60, {
        align: 'center',
    });
}

// Professional Invoice Format (format-b)
function generateProfessionalInvoice(doc: any, options: InvoiceGenerationRequest, logoBuffer: Buffer | null) {
    const {client, user, items, total, invoiceNumber, invoiceDate, dueDate} = options;

    let logoBottomY = 50;
    if (logoBuffer) {
        try {
            doc.image(logoBuffer, 50, 50, {width: 100});
            logoBottomY = 160;
        } catch (err) {
            console.warn('Could not render logo:', err);
        }
    }

    // Company name positioned to the right of logo
    doc.fontSize(18).font('Helvetica-Bold').text(`${user.first_name} ${user.last_name}`, 160, 60);

    // Invoice title and details on the right
    const pageRight = 550;
    const pageLeft = 50;
    const pageWidth = 500;
    doc.fontSize(24).font('Helvetica-Bold').text('INVOICE', pageLeft, 60, {width: pageWidth, align: 'right'});

    // Invoice details - all right aligned on same column (single spaced)
    doc.fontSize(10).font('Helvetica');
    doc.text(`Invoice #: ${invoiceNumber}`, pageLeft, 100, {width: pageWidth, align: 'right'});
    doc.text(`Date: ${formatDate(invoiceDate)}`, pageLeft, 112, {width: pageWidth, align: 'right'});
    doc.text(`Due: ${formatDate(dueDate)}`, pageLeft, 124, {width: pageWidth, align: 'right'});

    // Divider line
    doc.moveTo(pageLeft, 160).lineTo(pageRight, 160).stroke();

    // Bill To section - LEFT SIDE with name and address
    const billToY = 180;
    const leftColumnX = pageLeft;
    const rightColumnX = pageLeft + pageWidth / 2 + 30;

    doc.fontSize(10).font('Helvetica-Bold').fillColor('black');
    doc.text('BILL TO:', leftColumnX, billToY);

    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`${client.first_name} ${client.last_name}`, leftColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.first_street) doc.text(client.first_street, leftColumnX, billToY + 30, {width: pageWidth / 2 - 30});
    if (client.second_street) doc.text(client.second_street, leftColumnX, billToY + 42, {width: pageWidth / 2 - 30});
    if (client.city || client.state || client.zip) {
        const location = `${client.city || ''}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}`;
        doc.text(location, leftColumnX, billToY + (client.second_street ? 54 : 42), {width: pageWidth / 2 - 30});
    }

    // Contact info - RIGHT SIDE (email and phone)
    doc.fontSize(10).font('Helvetica-Bold');
    doc.text('CONTACT:', rightColumnX, billToY);

    doc.fontSize(10).font('Helvetica');
    if (client.email) doc.text(client.email, rightColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.phone) doc.text(client.phone, rightColumnX, billToY + 33, {width: pageWidth / 2 - 30});

    // Separate work and materials
    const workItems = items.filter((item) => item.type === 'work');
    const materialItems = items.filter((item) => item.type === 'material');

    let tableY = 270;
    const tableLeft = pageLeft;
    const tableWidth = pageWidth;

    // Work items section
    if (workItems.length > 0) {
        doc.fontSize(10).font('Helvetica-Bold').text('LABOR', tableLeft, tableY);
        tableY += 20;

        // Table header with matching style
        doc.rect(tableLeft, tableY, tableWidth, 20).fill('#10b981');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('black');
        doc.text('Description', 60, tableY + 6);
        doc.text('Qty', 300, tableY + 6);
        doc.text('Unit Price', 370, tableY + 6);
        doc.text('Total', tableLeft, tableY + 6, {width: tableWidth - 5, align: 'right'});

        tableY += 20;
        doc.fillColor('black').font('Helvetica').fontSize(9);

        const workTotal = workItems.reduce((sum, item) => sum + item.total, 0);
        workItems.forEach((item) => {
            doc.text(item.description, 60, tableY + 6);
            doc.text(item.quantity.toFixed(2), 300, tableY + 6);
            doc.text(formatCurrency(item.unit_price), 370, tableY + 6);
            doc.text(formatCurrency(item.total), tableLeft, tableY + 6, {width: tableWidth, align: 'right'});
            doc.moveTo(tableLeft, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke('#ddd');
            tableY += 20;
        });

        tableY += 10;
        doc.font('Helvetica-Bold').fontSize(11);
        doc.text('Labor Subtotal:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(workTotal), tableLeft + tableWidth / 2, tableY, {
            width: tableWidth / 2,
            align: 'right'
        });
        doc.moveTo(tableLeft + 250, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke();

        tableY += 20;
    }

    // Materials section
    if (materialItems.length > 0) {
        doc.fontSize(10).font('Helvetica-Bold').text('MATERIALS', tableLeft, tableY);
        tableY += 20;

        // Table header with matching style
        doc.rect(50, tableY, tableWidth, 20).fill('#10b981');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('black');
        doc.text('Description', 60, tableY + 6);
        doc.text('Qty', 300, tableY + 6);
        doc.text('Unit Price', 370, tableY + 6);
        doc.text('Total', tableLeft, tableY + 6, {width: tableWidth - 5, align: 'right'});

        tableY += 20;
        doc.fillColor('black').font('Helvetica').fontSize(9);

        const materialTotal = materialItems.reduce((sum, item) => sum + item.total, 0);
        materialItems.forEach((item) => {
            doc.text(item.description, 60, tableY + 6);
            doc.text(item.quantity.toFixed(2), 300, tableY + 6);
            doc.text(formatCurrency(item.unit_price), 370, tableY + 6);
            doc.text(formatCurrency(item.total), tableLeft, tableY + 6, {width: tableWidth, align: 'right'});
            doc.moveTo(tableLeft, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke('#ddd');
            tableY += 20;
        });

        tableY += 10;
        doc.font('Helvetica-Bold').fontSize(11);
        doc.text('Materials Subtotal:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(materialTotal), tableLeft + tableWidth / 2, tableY, {
            width: tableWidth / 2,
            align: 'right'
        });
        doc.moveTo(tableLeft + 250, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke();

        tableY += 20;
    }

    // Final totals
    tableY += 10;
    doc.fontSize(11).font('Helvetica');
    doc.moveTo(50 + 250, tableY).lineTo(550, tableY).stroke();
    tableY += 10;

    // Subtotal
    doc.text('Subtotal:', 50 + 250, tableY, {width: 500 / 2, align: 'left'});
    doc.text(formatCurrency(options.subtotal), 50 + 500 / 2, tableY, {width: 500 / 2, align: 'right'});
    tableY += 15;

    // Tax (if applicable)
    if (options.taxPercent > 0) {
        const taxAmount = options.subtotal * (options.taxPercent / 100);
        doc.text(`Tax (${options.taxPercent}%):`, 50 + 250, tableY, {width: 500 / 2, align: 'left'});
        doc.text(formatCurrency(taxAmount), 50 + 500 / 2, tableY, {width: 500 / 2, align: 'right'});
        tableY += 15;
    }

    // Total
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text('TOTAL:', 50 + 250, tableY, {width: 500 / 2, align: 'left'});
    doc.text(formatCurrency(options.total), 50 + 500 / 2, tableY, {width: 500 / 2, align: 'right'});
    tableY += 20;
    doc.moveTo(50 + 250, tableY).lineTo(550, tableY).stroke();

    // Footer
    doc.fontSize(8).font('Helvetica').fillColor('#999');
    doc.text('Thank you for your business!', pageLeft, doc.page.height - 70, {align: 'center'});
    doc.text(`© ${new Date().getFullYear()} ${user.first_name} ${user.last_name}. All rights reserved.`, pageLeft, doc.page.height - 60, {
        align: 'center',
    });
}

// Single invoice PDF endpoint
app.post('/api/generate-invoice-pdf', async (req: Request, res: Response) => {
    try {
        const invoiceData: InvoiceGenerationRequest = req.body;
        const pdfBuffer = await generateInvoicePDF(invoiceData);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoiceData.invoiceNumber}.pdf"`);
        res.send(pdfBuffer);
    } catch (error) {
        console.error('PDF generation error:', error);
        res.status(500).json({error: 'Failed to generate PDF'});
    }
});

// Bulk invoice generation endpoint
app.post('/api/generate-invoices-zip', async (req: Request, res: Response): Promise<void> => {
    try {
        const {invoices}: BulkInvoiceRequest = req.body;

        if (!invoices || !Array.isArray(invoices) || invoices.length === 0) {
            res.status(400).json({error: 'No invoices provided'});
            return;
        }

        const zip = new JSZip();

        // Generate all PDFs
        for (const invoiceData of invoices) {
            const pdfBuffer = await generateInvoicePDF(invoiceData);
            const fileName = `invoice-${invoiceData.invoiceNumber}.pdf`;
            zip.file(fileName, pdfBuffer);
        }

        const zipBuffer = await zip.generateAsync({type: 'nodebuffer'});

        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="invoices.zip"');
        res.send(zipBuffer);
    } catch (error) {
        console.error('Bulk PDF generation error:', error);
        res.status(500).json({error: 'Failed to generate invoices'});
    }
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({status: 'ok', timestamp: new Date().toISOString()});
});

app.listen(PORT, () => {
    console.log(`🚀 Invoice PDF API running on port ${PORT}`);
    console.log(`📄 Generate single PDF: POST http://localhost:${PORT}/api/generate-invoice-pdf`);
    console.log(`📦 Generate bulk ZIP: POST http://localhost:${PORT}/api/generate-invoices-zip`);
});


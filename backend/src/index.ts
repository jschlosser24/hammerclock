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
import dotenv from 'dotenv';
import PDFDocument from 'pdfkit';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import Stripe from 'stripe';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());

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
    paymentLink?: string;
    customerPortalUrl?: string;
    includeQrCode?: boolean;
}

interface BulkInvoiceRequest {
    invoices: InvoiceGenerationRequest[];
}

interface CreatePaymentLinkRequest {
    invoiceId: string;
    amount: number;
    invoiceNumber: string;
    clientEmail?: string;
    description?: string;
}

interface StripeCheckoutSessionMetadata {
    invoice_id?: string;
    invoice_number?: string;
}

interface InvoiceWebhookRecord {
    id: string;
    clerk_id: string;
}

interface PublicInvoiceClientRecord {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
}

interface PublicInvoiceRecord {
    invoice_number: string;
    invoice_date: string;
    due_date: string;
    total: number;
    status: string;
    payment_status: string;
    stripe_payment_link?: string | null;
    payload?: unknown;
    client?: PublicInvoiceClientRecord | PublicInvoiceClientRecord[] | null;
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

function getStripeClient(): Stripe | null {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    return secretKey ? new Stripe(secretKey) : null;
}

function getSupabaseConfig(): { url: string; serviceRoleKey: string } {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceRoleKey) {
        throw new Error('Supabase service role configuration is missing');
    }

    return {url, serviceRoleKey};
}

function hasSupabaseConfig(): boolean {
    return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function getCheckoutMetadata(metadata: Stripe.Metadata | null | undefined): StripeCheckoutSessionMetadata {
    return {
        invoice_id: typeof metadata?.invoice_id === 'string' ? metadata.invoice_id : undefined,
        invoice_number: typeof metadata?.invoice_number === 'string' ? metadata.invoice_number : undefined,
    };
}

function getStripeReferenceId(value: string | Stripe.PaymentIntent | null): string | null {
    if (typeof value === 'string') {
        return value;
    }

    if (value && typeof value === 'object' && 'id' in value && typeof value.id === 'string') {
        return value.id;
    }

    return null;
}

async function fetchInvoiceWebhookRecord(invoiceId: string): Promise<InvoiceWebhookRecord> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const response = await fetch(
        `${url}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}&select=id,clerk_id`,
        {
            headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
            },
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to load invoice ${invoiceId} from Supabase`);
    }

    const data = await response.json() as InvoiceWebhookRecord[];
    const invoice = data[0];

    if (!invoice) {
        throw new Error(`Invoice ${invoiceId} not found`);
    }

    return invoice;
}

async function updateInvoicePaymentState(invoiceId: string, paymentStatus: 'succeeded' | 'failed', status?: 'paid'): Promise<void> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const payload: { payment_status: 'succeeded' | 'failed'; status?: 'paid' } = {payment_status: paymentStatus};

    if (status) {
        payload.status = status;
    }

    const response = await fetch(
        `${url}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}`,
        {
            method: 'PATCH',
            headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
                'Content-Type': 'application/json',
                Prefer: 'return=minimal',
            },
            body: JSON.stringify(payload),
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to update invoice ${invoiceId} payment status`);
    }
}

function normalizePublicInvoiceClient(client: PublicInvoiceRecord['client']): PublicInvoiceClientRecord | null {
    if (!client) {
        return null;
    }

    if (Array.isArray(client)) {
        return client[0] || null;
    }

    return client;
}

function getPublicInvoiceStatus(status: string, dueDate: string, paymentStatus: string): 'sent' | 'paid' | 'overdue' {
    if (status === 'paid' || paymentStatus === 'succeeded') {
        return 'paid';
    }

    const dueDateValue = new Date(`${dueDate}T23:59:59`);

    if (!Number.isNaN(dueDateValue.getTime()) && dueDateValue.getTime() < Date.now()) {
        return 'overdue';
    }

    return 'sent';
}

function getInvoicePayloadValue(payload: unknown): Record<string, unknown> | null {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return null;
    }

    return payload as Record<string, unknown>;
}

function getPublicInvoiceItems(payload: Record<string, unknown> | null): InvoiceItem[] {
    if (!Array.isArray(payload?.items)) {
        return [];
    }

    return payload.items
        .map((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
                return null;
            }

            const candidate = item as Partial<InvoiceItem>;

            if (
                typeof candidate.description !== 'string' ||
                typeof candidate.quantity !== 'number' ||
                typeof candidate.total !== 'number' ||
                typeof candidate.unit_price !== 'number' ||
                (candidate.type !== 'work' && candidate.type !== 'material')
            ) {
                return null;
            }

            return {
                description: candidate.description,
                quantity: candidate.quantity,
                total: candidate.total,
                unit_price: candidate.unit_price,
                type: candidate.type,
            };
        })
        .filter((item): item is InvoiceItem => Boolean(item));
}

async function fetchPublicInvoiceRecord(invoiceId: string): Promise<PublicInvoiceRecord | null> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const select = encodeURIComponent(
        'invoice_number,invoice_date,due_date,total,status,payment_status,stripe_payment_link,payload,client:client_id(first_name,last_name,email)'
    );
    const response = await fetch(
        `${url}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}&select=${select}`,
        {
            headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
            },
        }
    );

    if (!response.ok) {
        throw new Error(`Failed to load invoice ${invoiceId} from Supabase`);
    }

    const data = await response.json() as PublicInvoiceRecord[];
    return data[0] || null;
}

async function insertPaymentRecord(payment: {
    invoiceId: string;
    clerkId: string;
    amount: number;
    currency: string;
    status: 'succeeded' | 'failed';
    stripePaymentIntentId?: string | null;
    stripePaymentLink?: string | null;
    paymentMethod?: string | null;
    paidAt?: string | null;
}): Promise<void> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const response = await fetch(`${url}/rest/v1/payments`, {
        method: 'POST',
        headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
        },
        body: JSON.stringify({
            invoice_id: payment.invoiceId,
            clerk_id: payment.clerkId,
            amount: payment.amount,
            currency: payment.currency,
            status: payment.status,
            stripe_payment_intent_id: payment.stripePaymentIntentId || null,
            stripe_payment_link: payment.stripePaymentLink || null,
            payment_method: payment.paymentMethod || null,
            paid_at: payment.paidAt || null,
        }),
    });

    if (!response.ok) {
        throw new Error(`Failed to insert payment record for invoice ${payment.invoiceId}`);
    }
}

app.post('/api/stripe/webhook', express.raw({type: 'application/json'}), async (req: Request, res: Response): Promise<void> => {
    const stripe = getStripeClient();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!stripe || !webhookSecret) {
        if (!webhookSecret) {
            console.warn('Stripe webhook secret is not configured.');
        }

        res.status(503).json({error: 'Stripe webhook is not configured'});
        return;
    }

    const signature = req.headers['stripe-signature'];

    if (typeof signature !== 'string') {
        res.status(400).json({error: 'Missing Stripe signature'});
        return;
    }

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
    } catch (error) {
        console.error('Stripe webhook verification failed:', error);
        res.status(400).json({error: 'Invalid Stripe signature'});
        return;
    }

    try {
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object as Stripe.Checkout.Session;
            const metadata = getCheckoutMetadata(session.metadata);
            const invoiceId = metadata.invoice_id;

            if (!invoiceId) {
                throw new Error('Stripe checkout session is missing invoice metadata');
            }

            const invoice = await fetchInvoiceWebhookRecord(invoiceId);
            await updateInvoicePaymentState(invoiceId, 'succeeded', 'paid');
            await insertPaymentRecord({
                invoiceId,
                clerkId: invoice.clerk_id,
                amount: (session.amount_total || 0) / 100,
                currency: session.currency || 'usd',
                status: 'succeeded',
                stripePaymentIntentId: getStripeReferenceId(session.payment_intent),
                stripePaymentLink: session.url || null,
                paymentMethod: session.payment_method_types?.join(', ') || null,
                paidAt: new Date().toISOString(),
            });
        } else if (event.type === 'checkout.session.expired') {
            const session = event.data.object as Stripe.Checkout.Session;
            const metadata = getCheckoutMetadata(session.metadata);

            if (metadata.invoice_id) {
                await updateInvoicePaymentState(metadata.invoice_id, 'failed');
            }
        } else if (event.type === 'payment_intent.payment_failed') {
            const paymentIntent = event.data.object as Stripe.PaymentIntent;
            const metadata = getCheckoutMetadata(paymentIntent.metadata);

            if (metadata.invoice_id) {
                await updateInvoicePaymentState(metadata.invoice_id, 'failed');
            }
        }

        res.json({received: true});
    } catch (error) {
        console.error('Stripe webhook handling failed:', error);
        res.status(500).json({error: 'Failed to process Stripe webhook'});
    }
});

app.use(express.json({limit: '50mb'}));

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

        void (async () => {
            try {
                if (options.format === 'format-a') {
                    await generateClassicInvoice(doc, options, logoBuffer);
                } else {
                    await generateProfessionalInvoice(doc, options, logoBuffer);
                }

                doc.end();
            } catch (error) {
                reject(error);
            }
        })();
    });
}

async function renderInvoiceFooter(doc: any, options: InvoiceGenerationRequest, user: InvoiceGenerationRequest['user'], pageLeft: number, pageWidth: number): Promise<void> {
    const paymentUrl = options.customerPortalUrl || options.paymentLink;
    const shouldRenderQrCode = Boolean(options.customerPortalUrl && options.includeQrCode !== false);
    const footerTextWidth = shouldRenderQrCode ? pageWidth - 110 : pageWidth;
    const footerAlignment = shouldRenderQrCode ? 'left' : 'center';

    doc.fontSize(8).font('Helvetica').fillColor('#999');

    if (paymentUrl) {
        doc.fontSize(9).font('Helvetica').fillColor('#1a56db');
        doc.text(`Pay online: ${paymentUrl}`, pageLeft, doc.page.height - 85, {
            width: footerTextWidth,
            align: footerAlignment,
        });
    }

    if (shouldRenderQrCode && options.customerPortalUrl) {
        const qrBuffer = await QRCode.toBuffer(options.customerPortalUrl, {
            width: 80,
            margin: 1,
            color: {
                dark: '#000000',
                light: '#ffffff',
            },
        });
        const qrX = doc.page.width - 36 - 80;
        const qrY = doc.page.height - 120;
        doc.image(qrBuffer, qrX, qrY, {width: 80});
        doc.fontSize(8).font('Helvetica').fillColor('#999');
        doc.text('Scan to pay', qrX, doc.page.height - 35, {
            width: 80,
            align: 'center',
        });
    }

    doc.fontSize(8).font('Helvetica').fillColor('#999');
    doc.text('Thank you for your business!', pageLeft, doc.page.height - 70, {
        width: footerTextWidth,
        align: footerAlignment,
    });
    doc.text(`© ${new Date().getFullYear()} ${user.first_name} ${user.last_name}. All rights reserved.`, pageLeft, doc.page.height - 60, {
        width: footerTextWidth,
        align: footerAlignment,
    });
}

// Classic Invoice Format (format-a)
async function generateClassicInvoice(doc: any, options: InvoiceGenerationRequest, logoBuffer: Buffer | null): Promise<void> {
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
    await renderInvoiceFooter(doc, options, user, pageLeft, pageWidth);
}

// Professional Invoice Format (format-b)
async function generateProfessionalInvoice(doc: any, options: InvoiceGenerationRequest, logoBuffer: Buffer | null): Promise<void> {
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
    await renderInvoiceFooter(doc, options, user, pageLeft, pageWidth);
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

app.post('/api/create-payment-link', async (req: Request, res: Response): Promise<void> => {
    const stripe = getStripeClient();

    if (!stripe) {
        res.status(503).json({error: 'Stripe payments are not configured'});
        return;
    }

    try {
        const {invoiceId, amount, invoiceNumber, clientEmail, description}: CreatePaymentLinkRequest = req.body;

        if (!invoiceId || !invoiceNumber || typeof amount !== 'number' || amount <= 0) {
            res.status(400).json({error: 'invoiceId, invoiceNumber, and a positive amount are required'});
            return;
        }

        const appUrl = process.env.APP_URL || 'https://hammerclock.app';
        const metadata = {
            invoice_id: invoiceId,
            invoice_number: invoiceNumber,
        };

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [
                {
                    price_data: {
                        currency: 'usd',
                        unit_amount: Math.round(amount * 100),
                        product_data: {
                            name: `Invoice ${invoiceNumber}`,
                            description: description || `Payment for invoice ${invoiceNumber}`,
                        },
                    },
                    quantity: 1,
                },
            ],
            mode: 'payment',
            success_url: `${appUrl}/payment-success`,
            cancel_url: `${appUrl}/payment-cancel`,
            customer_email: clientEmail,
            metadata,
            payment_intent_data: {
                metadata,
            },
        });

        if (!session.url) {
            throw new Error('Stripe checkout session did not return a URL');
        }

        res.json({url: session.url, sessionId: session.id});
    } catch (error) {
        console.error('Stripe checkout session creation failed:', error);
        res.status(500).json({error: 'Failed to create payment link'});
    }
});

app.get('/api/invoice/:invoiceId/public', async (req: Request, res: Response): Promise<void> => {
    if (!hasSupabaseConfig()) {
        res.status(503).json({error: 'Supabase service role configuration is missing'});
        return;
    }

    try {
        const invoice = await fetchPublicInvoiceRecord(req.params.invoiceId);

        if (!invoice) {
            res.status(404).json({error: 'Invoice not found'});
            return;
        }

        const payload = getInvoicePayloadValue(invoice.payload);
        const payloadItems = getPublicInvoiceItems(payload);
        const payloadSubtotal = typeof payload?.subtotal === 'number' ? payload.subtotal : invoice.total;
        const payloadTaxPercent = typeof payload?.taxPercent === 'number' ? payload.taxPercent : 0;
        const client = normalizePublicInvoiceClient(invoice.client);
        const clientName = `${client?.first_name || ''} ${client?.last_name || ''}`.trim() || 'Valued Customer';

        res.json({
            invoiceNumber: invoice.invoice_number,
            invoiceDate: invoice.invoice_date,
            dueDate: invoice.due_date,
            total: invoice.total,
            status: getPublicInvoiceStatus(invoice.status, invoice.due_date, invoice.payment_status),
            paymentStatus: invoice.payment_status || 'unpaid',
            stripePaymentLink: invoice.stripe_payment_link || null,
            clientName,
            clientEmail: client?.email || null,
            items: payloadItems,
            subtotal: payloadSubtotal,
            taxPercent: payloadTaxPercent,
        });
    } catch (error) {
        console.error('Public invoice lookup failed:', error);
        res.status(500).json({error: 'Failed to load invoice'});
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

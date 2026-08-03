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
import nodemailer from 'nodemailer';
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
    taxAmount?: number;
    total: number;
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    format: 'format-a' | 'format-b';
    paymentLink?: string;
    customerPortalUrl?: string;
    includeQrCode?: boolean;
    workLogPartialPayments?: { [key: string]: number };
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

interface RefundRequest {
    invoiceId: string;
    amount: number;
    reason?: string;
}

interface SendInvoiceEmailRequest {
    invoiceOptions: InvoiceGenerationRequest;
    recipientEmail: string;
    invoiceNumber: string;
    senderName: string;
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

function getInvoiceTaxAmount(options: Pick<InvoiceGenerationRequest, 'subtotal' | 'taxPercent' | 'taxAmount'>): number {
    if (typeof options.taxAmount === 'number') {
        return options.taxAmount;
    }

    return options.subtotal * (options.taxPercent / 100);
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

function getEmailTransporter() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        return null;
    }

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {user, pass},
    });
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

async function updateInvoicePaymentState(
    invoiceId: string,
    paymentStatus: 'succeeded' | 'failed' | 'refunded',
    status?: 'paid'
): Promise<void> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const payload: { payment_status: 'succeeded' | 'failed' | 'refunded'; status?: 'paid' } = {payment_status: paymentStatus};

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

async function fetchPaymentIntentIdForInvoice(invoiceId: string): Promise<string | null> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const response = await fetch(
        `${url}/rest/v1/payments?invoice_id=eq.${encodeURIComponent(invoiceId)}&status=eq.succeeded&select=stripe_payment_intent_id&order=created_at.desc&limit=1`,
        {
            headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
            },
        }
    );
    if (!response.ok) return null;
    const data = await response.json() as Array<{ stripe_payment_intent_id: string | null }>;
    return data[0]?.stripe_payment_intent_id ?? null;
}

async function insertRefundRecord(refund: {
    invoiceId: string;
    clerkId: string;
    amount: number;
    currency: string;
    stripeRefundId: string;
    reason?: string | null;
}): Promise<void> {
    const {url, serviceRoleKey} = getSupabaseConfig();
    const response = await fetch(`${url}/rest/v1/refunds`, {
        method: 'POST',
        headers: {
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
        },
        body: JSON.stringify({
            invoice_id: refund.invoiceId,
            clerk_id: refund.clerkId,
            amount: refund.amount,
            currency: refund.currency,
            stripe_refund_id: refund.stripeRefundId,
            reason: refund.reason || null,
        }),
    });
    if (!response.ok) {
        console.error('Failed to insert refund record');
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
    let logoBuffer: Buffer | null = null;
    if (options.user.company_logo_url) {
        logoBuffer = await fetchImageAsBuffer(options.user.company_logo_url);
    }

    // Pre-generate QR buffer (used on the payment page)
    const paymentUrl = options.customerPortalUrl || options.paymentLink;
    let qrBuffer: Buffer | null = null;
    if (paymentUrl && options.includeQrCode !== false) {
        try {
            qrBuffer = await QRCode.toBuffer(paymentUrl, {
                width: 160,
                margin: 2,
                color: {dark: '#000000', light: '#ffffff'},
            });
        } catch (err) {
            console.warn('Could not generate QR code:', err);
        }
    }

    return new Promise((resolve, reject) => {
        const buffers: Buffer[] = [];
        const doc = new PDFDocument({size: 'letter', margin: 36});
        doc.on('data', (chunk: Buffer) => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        void (async () => {
            try {
                if (options.format === 'format-a') {
                    generateClassicInvoice(doc, options, logoBuffer);
                } else {
                    generateProfessionalInvoice(doc, options, logoBuffer);
                }

                // Payment page: always a separate page after invoice content
                if (paymentUrl) {
                    doc.addPage();
                    renderPaymentPage(doc, options, paymentUrl, qrBuffer);
                }

                doc.end();
            } catch (error) {
                reject(error);
            }
        })();
    });
}

function renderContentPageFooter(doc: PDFKit.PDFDocument, user: InvoiceGenerationRequest['user']): void {
    const pageLeft = 50;
    const pageWidth = 500;
    doc.fontSize(8).font('Helvetica').fillColor('#999');
    doc.text('Thank you for your business!', pageLeft, doc.page.height - 55, {width: pageWidth, align: 'center'});
    doc.text(
        `© ${new Date().getFullYear()} ${user.first_name} ${user.last_name}. All rights reserved.`,
        pageLeft,
        doc.page.height - 43,
        {width: pageWidth, align: 'center'}
    );
}

function renderPaymentPage(
    doc: PDFKit.PDFDocument,
    options: InvoiceGenerationRequest,
    paymentUrl: string,
    qrBuffer: Buffer | null
): void {
    const pageLeft = 50;
    const pageWidth = 500;
    const pageCenter = doc.page.width / 2;

    // Green header bar
    doc.rect(0, 0, doc.page.width, 60).fill('#10b981');
    doc.fontSize(20).font('Helvetica-Bold').fillColor('#ffffff');
    doc.text('PAY YOUR INVOICE', pageLeft, 18, {width: pageWidth, align: 'center'});

    // Invoice summary
    doc.fontSize(12).font('Helvetica').fillColor('#1a1a1a');
    doc.text(`Invoice #${options.invoiceNumber}`, pageLeft, 85, {width: pageWidth, align: 'center'});

    doc.fontSize(22).font('Helvetica-Bold').fillColor('#1a1a1a');
    doc.text(formatCurrency(options.total), pageLeft, 108, {width: pageWidth, align: 'center'});

    doc.fontSize(11).font('Helvetica').fillColor('#555555');
    doc.text(`Due: ${formatDate(options.dueDate)}`, pageLeft, 138, {width: pageWidth, align: 'center'});

    // Divider
    doc.moveTo(pageLeft + 80, 162).lineTo(pageLeft + pageWidth - 80, 162).strokeColor('#e2e8f0').stroke();

    if (qrBuffer) {
        const qrSize = 160;
        const qrX = Math.round(pageCenter - qrSize / 2);
        const qrY = 185;

        // White card behind QR
        doc.roundedRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 56, 8).fill('#f8fafc');
        doc.image(qrBuffer, qrX, qrY, {width: qrSize});

        doc.fontSize(11).font('Helvetica-Bold').fillColor('#374151');
        doc.text('Scan to pay online', pageLeft, qrY + qrSize + 8, {width: pageWidth, align: 'center'});
    }

    // URL text — always shown
    doc.fontSize(9).font('Helvetica').fillColor('#1d4ed8');
    const urlY = qrBuffer ? 430 : 220;
    doc.text(paymentUrl, pageLeft, urlY, {width: pageWidth, align: 'center'});

    // Instructions
    doc.fontSize(9).font('Helvetica').fillColor('#9ca3af');
    doc.text(
        'Questions about this invoice? Contact the business that sent it.',
        pageLeft,
        urlY + 22,
        {width: pageWidth, align: 'center'}
    );

    // Footer
    doc.fontSize(8).font('Helvetica').fillColor('#d1d5db');
    doc.text(`Powered by Hammer & Clock`, pageLeft, doc.page.height - 50, {width: pageWidth, align: 'center'});
}

// Classic Invoice Format (format-a)
function generateClassicInvoice(doc: PDFKit.PDFDocument, options: InvoiceGenerationRequest, logoBuffer: Buffer | null): void {
    const {client, user, items, invoiceNumber, invoiceDate, dueDate} = options;
    const pageLeft = 50;
    const pageRight = 550;
    const pageWidth = 500;
    const rowHeight = 25;
    // Stop adding rows when we're this close to the bottom (leaves room for totals)
    const safeRowBottom = doc.page.height - 160;
    // Stop totals when this close (leaves room for footer text)
    const safeTotalsBottom = doc.page.height - 90;

    // ── Header ────────────────────────────────────────────────────────────────
    if (logoBuffer) {
        try {
            doc.image(logoBuffer, 50, 50, {width: 100});
        } catch (err) {
            console.warn('Could not render logo:', err);
        }
    }
    doc.fontSize(18).font('Helvetica-Bold').fillColor('black').text(`${user.first_name} ${user.last_name}`, 160, 60);
    doc.fontSize(24).font('Helvetica-Bold').text('INVOICE', pageLeft, 60, {width: pageWidth, align: 'right'});
    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`Invoice #: ${invoiceNumber}`, pageLeft, 100, {width: pageWidth, align: 'right'});
    doc.text(`Date: ${formatDate(invoiceDate)}`, pageLeft, 112, {width: pageWidth, align: 'right'});
    doc.text(`Due: ${formatDate(dueDate)}`, pageLeft, 124, {width: pageWidth, align: 'right'});
    doc.moveTo(pageLeft, 160).lineTo(pageRight, 160).stroke();

    // ── Bill To ───────────────────────────────────────────────────────────────
    const billToY = 180;
    const rightColumnX = pageLeft + pageWidth / 2 + 30;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('black').text('BILL TO:', pageLeft, billToY);
    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`${client.first_name} ${client.last_name}`, pageLeft, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.first_street) doc.text(client.first_street, pageLeft, billToY + 30, {width: pageWidth / 2 - 30});
    if (client.second_street) doc.text(client.second_street, pageLeft, billToY + 42, {width: pageWidth / 2 - 30});
    if (client.city || client.state || client.zip) {
        const location = `${client.city || ''}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}`;
        doc.text(location, pageLeft, billToY + (client.second_street ? 54 : 42), {width: pageWidth / 2 - 30});
    }
    doc.fontSize(10).font('Helvetica-Bold').text('CONTACT:', rightColumnX, billToY);
    doc.fontSize(10).font('Helvetica');
    if (client.email) doc.text(client.email, rightColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.phone) doc.text(client.phone, rightColumnX, billToY + 33, {width: pageWidth / 2 - 30});

    // ── Items table ───────────────────────────────────────────────────────────
    const tableTop = 270;
    const tableLeft = pageLeft;
    const tableWidth = pageWidth;

    const drawClassicTableHeader = (y: number): void => {
        doc.rect(tableLeft, y, tableWidth, rowHeight).fill('#10b981');
        doc.fontSize(10).font('Helvetica-Bold').fillColor('black');
        doc.text('Description', tableLeft + 10, y + 7, {width: tableWidth - 120});
        doc.text('Amount', tableLeft, y + 7, {width: tableWidth, align: 'right'});
    };

    drawClassicTableHeader(tableTop);

    const workItems = items.filter((item) => item.type === 'work');
    const materialItems = items.filter((item) => item.type === 'material');
    const allItems = [...workItems, ...materialItems];

    let currentY = tableTop + rowHeight;

    for (const item of allItems) {
        if (currentY + rowHeight > safeRowBottom) {
            doc.addPage();
            currentY = 50;
            drawClassicTableHeader(currentY);
            currentY += rowHeight;
        }
        doc.fillColor('black').font('Helvetica').fontSize(10);
        doc.text(item.description, tableLeft + 10, currentY + 7, {width: tableWidth - 120});
        doc.text(formatCurrency(item.total), tableLeft, currentY + 7, {width: tableWidth, align: 'right'});
        doc.moveTo(tableLeft, currentY + rowHeight).lineTo(tableLeft + tableWidth, currentY + rowHeight).stroke('#ddd');
        currentY += rowHeight;
    }

    // ── Totals ────────────────────────────────────────────────────────────────
    const totalDeposits = Object.values(options.workLogPartialPayments || {}).reduce((s, v) => s + v, 0);
    const taxAmount = getInvoiceTaxAmount(options);
    const totalsHeight = 75 + (options.taxPercent > 0 ? 15 : 0) + (totalDeposits > 0 ? 15 : 0);
    if (currentY + totalsHeight > safeTotalsBottom) {
        doc.addPage();
        currentY = 50;
    }

    currentY += 15;
    doc.moveTo(tableLeft + 250, currentY).lineTo(tableLeft + tableWidth, currentY).stroke();
    currentY += 10;

    doc.fontSize(11).font('Helvetica').fillColor('black');
    doc.text('Subtotal:', tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.subtotal), tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'right'});
    currentY += 15;

    if (options.taxPercent > 0) {
        doc.text(`Tax (${options.taxPercent}%):`, tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(taxAmount), tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'right'});
        currentY += 15;
    }

    if (totalDeposits > 0) {
        doc.fillColor('#059669');
        doc.text('Deposits Received:', tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
        doc.text(`-${formatCurrency(totalDeposits)}`, tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'right'});
        doc.fillColor('black');
        currentY += 15;
    }

    doc.fontSize(12).font('Helvetica-Bold');
    doc.text('TOTAL DUE:', tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.total), tableLeft + tableWidth / 2, currentY, {width: tableWidth / 2, align: 'right'});
    doc.moveTo(tableLeft + 250, currentY + 20).lineTo(tableLeft + tableWidth, currentY + 20).stroke();

    renderContentPageFooter(doc, user);
}

// Professional Invoice Format (format-b)
function generateProfessionalInvoice(doc: PDFKit.PDFDocument, options: InvoiceGenerationRequest, logoBuffer: Buffer | null): void {
    const {client, user, items, invoiceNumber, invoiceDate, dueDate} = options;
    const pageLeft = 50;
    const pageRight = 550;
    const pageWidth = 500;
    const rowHeight = 20;
    const safeRowBottom = doc.page.height - 150;
    const safeTotalsBottom = doc.page.height - 90;

    // ── Header ────────────────────────────────────────────────────────────────
    if (logoBuffer) {
        try {
            doc.image(logoBuffer, 50, 50, {width: 100});
        } catch (err) {
            console.warn('Could not render logo:', err);
        }
    }
    doc.fontSize(18).font('Helvetica-Bold').fillColor('black').text(`${user.first_name} ${user.last_name}`, 160, 60);
    doc.fontSize(24).font('Helvetica-Bold').text('INVOICE', pageLeft, 60, {width: pageWidth, align: 'right'});
    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`Invoice #: ${invoiceNumber}`, pageLeft, 100, {width: pageWidth, align: 'right'});
    doc.text(`Date: ${formatDate(invoiceDate)}`, pageLeft, 112, {width: pageWidth, align: 'right'});
    doc.text(`Due: ${formatDate(dueDate)}`, pageLeft, 124, {width: pageWidth, align: 'right'});
    doc.moveTo(pageLeft, 160).lineTo(pageRight, 160).stroke();

    // ── Bill To ───────────────────────────────────────────────────────────────
    const billToY = 180;
    const rightColumnX = pageLeft + pageWidth / 2 + 30;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('black').text('BILL TO:', pageLeft, billToY);
    doc.fontSize(10).font('Helvetica').fillColor('black');
    doc.text(`${client.first_name} ${client.last_name}`, pageLeft, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.first_street) doc.text(client.first_street, pageLeft, billToY + 30, {width: pageWidth / 2 - 30});
    if (client.second_street) doc.text(client.second_street, pageLeft, billToY + 42, {width: pageWidth / 2 - 30});
    if (client.city || client.state || client.zip) {
        const location = `${client.city || ''}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}`;
        doc.text(location, pageLeft, billToY + (client.second_street ? 54 : 42), {width: pageWidth / 2 - 30});
    }
    doc.fontSize(10).font('Helvetica-Bold').text('CONTACT:', rightColumnX, billToY);
    doc.fontSize(10).font('Helvetica');
    if (client.email) doc.text(client.email, rightColumnX, billToY + 18, {width: pageWidth / 2 - 30});
    if (client.phone) doc.text(client.phone, rightColumnX, billToY + 33, {width: pageWidth / 2 - 30});

    // ── Shared helpers ────────────────────────────────────────────────────────
    const workItems = items.filter((item) => item.type === 'work');
    const materialItems = items.filter((item) => item.type === 'material');
    let tableY = 270;
    const tableLeft = pageLeft;
    const tableWidth = pageWidth;

    const drawProTableHeader = (y: number): void => {
        doc.rect(tableLeft, y, tableWidth, rowHeight).fill('#10b981');
        doc.fontSize(9).font('Helvetica-Bold').fillColor('black');
        doc.text('Description', 60, y + 6);
        doc.text('Qty', 300, y + 6);
        doc.text('Unit Price', 370, y + 6);
        doc.text('Total', tableLeft, y + 6, {width: tableWidth - 5, align: 'right'});
    };

    // ── Labor section ─────────────────────────────────────────────────────────
    if (workItems.length > 0) {
        // Need room for section label + table header + at least one row before checking row-level breaks
        if (tableY + rowHeight * 3 > safeRowBottom) {
            doc.addPage();
            tableY = 50;
        }
        doc.fontSize(10).font('Helvetica-Bold').text('LABOR', tableLeft, tableY);
        tableY += 20;
        drawProTableHeader(tableY);
        tableY += rowHeight;

        const workTotal = workItems.reduce((sum, item) => sum + item.total, 0);

        for (const item of workItems) {
            if (tableY + rowHeight > safeRowBottom) {
                doc.addPage();
                tableY = 50;
                doc.fontSize(10).font('Helvetica-Bold').fillColor('black').text('LABOR (continued)', tableLeft, tableY);
                tableY += 20;
                drawProTableHeader(tableY);
                tableY += rowHeight;
            }
            doc.fillColor('black').font('Helvetica').fontSize(9);
            doc.text(item.description, 60, tableY + 6);
            doc.text(item.quantity.toFixed(2), 300, tableY + 6);
            doc.text(formatCurrency(item.unit_price), 370, tableY + 6);
            doc.text(formatCurrency(item.total), tableLeft, tableY + 6, {width: tableWidth, align: 'right'});
            doc.moveTo(tableLeft, tableY + rowHeight).lineTo(tableLeft + tableWidth, tableY + rowHeight).stroke('#ddd');
            tableY += rowHeight;
        }

        if (tableY + 35 > safeTotalsBottom) {
            doc.addPage();
            tableY = 50;
        }
        tableY += 10;
        doc.font('Helvetica-Bold').fontSize(11).fillColor('black');
        doc.text('Labor Subtotal:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(workTotal), tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
        doc.moveTo(tableLeft + 250, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke();
        tableY += 30;
    }

    // ── Materials section ─────────────────────────────────────────────────────
    if (materialItems.length > 0) {
        if (tableY + rowHeight * 3 > safeRowBottom) {
            doc.addPage();
            tableY = 50;
        }
        doc.fontSize(10).font('Helvetica-Bold').text('MATERIALS', tableLeft, tableY);
        tableY += 20;
        drawProTableHeader(tableY);
        tableY += rowHeight;

        const materialTotal = materialItems.reduce((sum, item) => sum + item.total, 0);

        for (const item of materialItems) {
            if (tableY + rowHeight > safeRowBottom) {
                doc.addPage();
                tableY = 50;
                doc.fontSize(10).font('Helvetica-Bold').fillColor('black').text('MATERIALS (continued)', tableLeft, tableY);
                tableY += 20;
                drawProTableHeader(tableY);
                tableY += rowHeight;
            }
            doc.fillColor('black').font('Helvetica').fontSize(9);
            doc.text(item.description, 60, tableY + 6);
            doc.text(item.quantity.toFixed(2), 300, tableY + 6);
            doc.text(formatCurrency(item.unit_price), 370, tableY + 6);
            doc.text(formatCurrency(item.total), tableLeft, tableY + 6, {width: tableWidth, align: 'right'});
            doc.moveTo(tableLeft, tableY + rowHeight).lineTo(tableLeft + tableWidth, tableY + rowHeight).stroke('#ddd');
            tableY += rowHeight;
        }

        if (tableY + 35 > safeTotalsBottom) {
            doc.addPage();
            tableY = 50;
        }
        tableY += 10;
        doc.font('Helvetica-Bold').fontSize(11).fillColor('black');
        doc.text('Materials Subtotal:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(materialTotal), tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
        doc.moveTo(tableLeft + 250, tableY + 20).lineTo(tableLeft + tableWidth, tableY + 20).stroke();
        tableY += 30;
    }

    // ── Final totals ──────────────────────────────────────────────────────────
    const totalDeposits = Object.values(options.workLogPartialPayments || {}).reduce((s, v) => s + v, 0);
    const taxAmount = getInvoiceTaxAmount(options);
    const totalsHeight = 70 + (options.taxPercent > 0 ? 15 : 0) + (totalDeposits > 0 ? 15 : 0);
    if (tableY + totalsHeight > safeTotalsBottom) {
        doc.addPage();
        tableY = 50;
    }

    tableY += 10;
    doc.fontSize(11).font('Helvetica').fillColor('black');
    doc.moveTo(tableLeft + 250, tableY).lineTo(tableLeft + tableWidth, tableY).stroke();
    tableY += 10;

    doc.text('Subtotal:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.subtotal), tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
    tableY += 15;

    if (options.taxPercent > 0) {
        doc.text(`Tax (${options.taxPercent}%):`, tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(formatCurrency(taxAmount), tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
        tableY += 15;
    }

    if (totalDeposits > 0) {
        doc.fillColor('#059669');
        doc.text('Deposits Received:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
        doc.text(`-${formatCurrency(totalDeposits)}`, tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
        doc.fillColor('black');
        tableY += 15;
    }

    doc.fontSize(12).font('Helvetica-Bold');
    doc.text('TOTAL DUE:', tableLeft + 250, tableY, {width: tableWidth / 2, align: 'left'});
    doc.text(formatCurrency(options.total), tableLeft + tableWidth / 2, tableY, {width: tableWidth / 2, align: 'right'});
    tableY += 20;
    doc.moveTo(tableLeft + 250, tableY).lineTo(tableLeft + tableWidth, tableY).stroke();

    renderContentPageFooter(doc, user);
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
            success_url: `${appUrl}/payment-success?sessionId={CHECKOUT_SESSION_ID}&invoiceId=${encodeURIComponent(invoiceId)}`,
            cancel_url: `${appUrl}/payment-cancel?invoiceId=${encodeURIComponent(invoiceId)}`,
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
        const payloadTaxAmount = typeof payload?.taxAmount === 'number'
            ? payload.taxAmount
            : payloadSubtotal * (payloadTaxPercent / 100);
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
            taxAmount: payloadTaxAmount,
        });
    } catch (error) {
        console.error('Public invoice lookup failed:', error);
        res.status(500).json({error: 'Failed to load invoice'});
    }
});

app.post('/api/refund', async (req: Request, res: Response): Promise<void> => {
    const stripe = getStripeClient();
    if (!stripe) {
        res.status(503).json({error: 'Stripe payments are not configured'});
        return;
    }
    if (!hasSupabaseConfig()) {
        res.status(503).json({error: 'Supabase service role configuration is missing'});
        return;
    }

    try {
        const {invoiceId, amount, reason}: RefundRequest = req.body;

        if (!invoiceId || typeof amount !== 'number' || amount <= 0) {
            res.status(400).json({error: 'invoiceId and a positive amount are required'});
            return;
        }

        const paymentIntentId = await fetchPaymentIntentIdForInvoice(invoiceId);
        if (!paymentIntentId) {
            res.status(404).json({error: 'No succeeded payment found for this invoice. Ensure the payment was completed before attempting a refund.'});
            return;
        }

        const invoice = await fetchInvoiceWebhookRecord(invoiceId);

        const normalizedStripeReason = reason === 'duplicate' || reason === 'fraudulent' || reason === 'requested_by_customer'
            ? reason
            : undefined;

        // Issue the refund via Stripe
        const refund = await stripe.refunds.create({
            payment_intent: paymentIntentId,
            amount: Math.round(amount * 100),
            ...(normalizedStripeReason ? {reason: normalizedStripeReason} : {}),
        });

        // Persist refund record — non-blocking; Stripe already processed the refund
        try {
            await insertRefundRecord({
                invoiceId,
                clerkId: invoice.clerk_id,
                amount,
                currency: refund.currency,
                stripeRefundId: refund.id,
                reason: reason || null,
            });
        } catch (recordError) {
            console.warn('Could not save refund record (run migration 16):', recordError);
        }

        // Determine if full refund
        const {url, serviceRoleKey} = getSupabaseConfig();
        const invResponse = await fetch(
            `${url}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}&select=total,total_refunded`,
            {headers: {apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}`}}
        );
        let invoiceTotal: number | null = null;
        let currentTotalRefunded = 0;
        if (invResponse.ok) {
            const invData = await invResponse.json() as Array<{total: number; total_refunded: number}>;
            invoiceTotal = invData[0]?.total ?? null;
            currentTotalRefunded = invData[0]?.total_refunded ?? 0;
        }

        const newTotalRefunded = currentTotalRefunded + amount;
        const isFullRefund = invoiceTotal !== null && Math.round(newTotalRefunded * 100) >= Math.round(invoiceTotal * 100);

        // Update total_refunded; mark fully-refunded invoices back to sent
        await fetch(`${url}/rest/v1/invoices?id=eq.${encodeURIComponent(invoiceId)}`, {
            method: 'PATCH',
            headers: {
                apikey: serviceRoleKey,
                Authorization: `Bearer ${serviceRoleKey}`,
                'Content-Type': 'application/json',
                Prefer: 'return=minimal',
            },
            body: JSON.stringify({
                total_refunded: newTotalRefunded,
                ...(isFullRefund ? {status: 'sent', payment_status: 'succeeded'} : {}),
            }),
        });

        res.json({
            refundId: refund.id,
            amount,
            currency: refund.currency,
            isFullRefund,
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('Refund failed:', message);
        res.status(500).json({error: `Failed to process refund: ${message}`});
    }
});

app.post('/api/send-invoice-email', async (req: Request, res: Response): Promise<void> => {
    const transporter = getEmailTransporter();

    if (!transporter) {
        res.status(503).json({error: 'Email is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS environment variables.'});
        return;
    }

    try {
        const {invoiceOptions, recipientEmail, invoiceNumber, senderName}: SendInvoiceEmailRequest = req.body;

        if (!invoiceOptions || !recipientEmail || !invoiceNumber || !senderName) {
            res.status(400).json({error: 'invoiceOptions, recipientEmail, invoiceNumber, and senderName are required'});
            return;
        }

        const pdfBuffer = await generateInvoicePDF(invoiceOptions);

        const from = process.env.SMTP_FROM || process.env.SMTP_USER;
        const subject = `Invoice ${invoiceNumber} from ${senderName}`;
        const paymentUrl = invoiceOptions.customerPortalUrl || invoiceOptions.paymentLink;
        const paymentLine = paymentUrl ? `\nPay online: ${paymentUrl}\n` : '';
        const body = `Hi ${invoiceOptions.client.first_name},\n\nPlease find your invoice ${invoiceNumber} attached.\n\nTotal Due: $${invoiceOptions.total.toFixed(2)}\nDue Date: ${invoiceOptions.dueDate}\n${paymentLine}\nThank you for your business!\n\n${senderName}`;

        await transporter.sendMail({
            from,
            to: recipientEmail,
            subject,
            text: body,
            attachments: [
                {
                    filename: `invoice-${invoiceNumber}.pdf`,
                    content: pdfBuffer,
                    contentType: 'application/pdf',
                },
            ],
        });

        res.json({success: true});
    } catch (error) {
        console.error('Failed to send invoice email:', error);
        res.status(500).json({error: `Failed to send email: ${(error as Error).message}`});
    }
});

// Health check
app.get('/health', (req: Request, res: Response) => {
    res.json({status: 'ok', timestamp: new Date().toISOString()});
});

// Verify a Stripe checkout session and sync invoice status immediately.
// Called by the payment-success page after Stripe redirects back, so
// status updates even if the webhook hasn't fired yet (e.g. local dev).
app.post('/api/verify-payment', async (req: Request, res: Response): Promise<void> => {
    const stripe = getStripeClient();
    if (!stripe) {
        res.status(503).json({error: 'Stripe payments are not configured'});
        return;
    }
    if (!hasSupabaseConfig()) {
        res.status(503).json({error: 'Supabase service role configuration is missing'});
        return;
    }

    try {
        const {sessionId} = req.body as {sessionId?: string};
        if (!sessionId || typeof sessionId !== 'string') {
            res.status(400).json({error: 'sessionId is required'});
            return;
        }

        const session = await stripe.checkout.sessions.retrieve(sessionId);
        const metadata = getCheckoutMetadata(session.metadata);
        const invoiceId = metadata.invoice_id;

        if (!invoiceId) {
            res.status(400).json({error: 'Session is missing invoice metadata'});
            return;
        }

        if (session.payment_status === 'paid') {
            const invoice = await fetchInvoiceWebhookRecord(invoiceId);
            await updateInvoicePaymentState(invoiceId, 'succeeded', 'paid');
            // Insert payment record if not already present (idempotent-safe via unique Stripe session)
            try {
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
            } catch {
                // Ignore duplicate insert errors — webhook may have already recorded it
            }
            res.json({verified: true, invoiceId, status: 'paid'});
        } else {
            res.json({verified: false, invoiceId, status: session.payment_status});
        }
    } catch (error) {
        console.error('Payment verification failed:', error);
        res.status(500).json({error: 'Failed to verify payment'});
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Invoice PDF API running on port ${PORT}`);
    console.log(`📄 Generate single PDF: POST http://localhost:${PORT}/api/generate-invoice-pdf`);
    console.log(`📦 Generate bulk ZIP: POST http://localhost:${PORT}/api/generate-invoices-zip`);
});

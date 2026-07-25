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

import {useCallback, useEffect, useRef, useState} from 'react';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {Client, Invoice, InvoiceInsert, Refund} from '@/lib/types';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface InvoiceHistoryFilters {
    clientId?: string;
    startDate?: string;
    endDate?: string;
    status?: InvoiceStatus;
}

export interface InvoiceHistoryRecord extends Invoice {
    client: Client | null;
    refunds: Refund[];
}

interface InvoiceHistoryQueryRow extends Invoice {
    client: Client | Client[] | null;
    refunds: Refund[] | null;
}

interface UseInvoiceHistoryReturn {
    invoices: InvoiceHistoryRecord[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchInvoices: (filters?: InvoiceHistoryFilters) => Promise<void>;
    saveInvoice: (data: InvoiceInsert) => Promise<Invoice | null>;
    deleteInvoice: (id: string) => Promise<void>;
    updatePaymentLink: (invoiceId: string, stripePaymentLink: string) => Promise<void>;
    updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'An unexpected error occurred';
}

function normalizeClient(client: Client | Client[] | null): Client | null {
    if (Array.isArray(client)) {
        return client[0] || null;
    }

    return client;
}

export function useInvoiceHistory(): UseInvoiceHistoryReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [invoices, setInvoices] = useState<InvoiceHistoryRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchInvoices = useCallback(async (filters: InvoiceHistoryFilters = {}) => {
        try {
            setLoading(true);
            setError(null);

            let query = supabaseRef.current
                .from('invoices')
                .select('*, client(*), refunds(*)')
                .order('invoice_date', {ascending: false})
                .order('created_at', {ascending: false});

            if (filters.clientId) {
                query = query.eq('client_id', filters.clientId);
            }

            if (filters.startDate) {
                query = query.gte('invoice_date', filters.startDate);
            }

            if (filters.endDate) {
                query = query.lte('invoice_date', filters.endDate);
            }

            if (filters.status) {
                query = query.eq('status', filters.status);
            }

            const {data, error: fetchError} = await query;

            if (fetchError) {
                throw fetchError;
            }

            const today = new Date().toISOString().split('T')[0];
            const normalizedInvoices = ((data || []) as unknown as InvoiceHistoryQueryRow[]).map((invoice) => ({
                ...invoice,
                client: normalizeClient(invoice.client),
                refunds: invoice.refunds ?? [],
            }));

            // Auto-flag overdue: any non-paid invoice whose due_date has passed
            const overdueIds = normalizedInvoices
                .filter((inv) => inv.status !== 'paid' && inv.status !== 'overdue' && inv.due_date < today)
                .map((inv) => inv.id);

            if (overdueIds.length > 0) {
                await supabaseRef.current
                    .from('invoices')
                    .update({status: 'overdue'})
                    .in('id', overdueIds);

                for (const inv of normalizedInvoices) {
                    if (overdueIds.includes(inv.id)) {
                        inv.status = 'overdue';
                    }
                }
            }

            setInvoices(normalizedInvoices);
        } catch (err: unknown) {
            setError(getErrorMessage(err));
            setInvoices([]);
        } finally {
            setLoading(false);
        }
    }, []);

    const saveInvoice = useCallback(async (data: InvoiceInsert): Promise<Invoice | null> => {
        try {
            setError(null);

            const {data: savedInvoice, error: insertError} = await supabaseRef.current
                .from('invoices')
                .insert([data])
                .select()
                .single();

            if (insertError) {
                throw insertError;
            }

            return savedInvoice;
        } catch (err: unknown) {
            setError(getErrorMessage(err));
            throw err;
        }
    }, []);

    const deleteInvoice = useCallback(async (id: string) => {
        try {
            setError(null);

            const {error: deleteError} = await supabaseRef.current
                .from('invoices')
                .delete()
                .eq('id', id);

            if (deleteError) {
                throw deleteError;
            }

            setInvoices((currentInvoices) => currentInvoices.filter((invoice) => invoice.id !== id));
        } catch (err: unknown) {
            setError(getErrorMessage(err));
            throw err;
        }
    }, []);

    const updatePaymentLink = useCallback(async (invoiceId: string, stripePaymentLink: string) => {
        try {
            setError(null);

            const {error: updateError} = await supabaseRef.current
                .from('invoices')
                .update({stripe_payment_link: stripePaymentLink})
                .eq('id', invoiceId);

            if (updateError) {
                throw updateError;
            }

            setInvoices((currentInvoices) => currentInvoices.map((invoice) => (
                invoice.id === invoiceId
                    ? {...invoice, stripe_payment_link: stripePaymentLink}
                    : invoice
            )));
        } catch (err: unknown) {
            setError(getErrorMessage(err));
            throw err;
        }
    }, []);

    const updateInvoiceStatus = useCallback(async (invoiceId: string, status: InvoiceStatus) => {
        try {
            setError(null);

            const {error: updateError} = await supabaseRef.current
                .from('invoices')
                .update({status})
                .eq('id', invoiceId);

            if (updateError) {
                throw updateError;
            }

            // When marking as paid, mark all associated work logs and material items as paid
            if (status === 'paid') {
                const invoice = invoices.find((inv) => inv.id === invoiceId);
                const payload = invoice?.payload;

                if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
                    const items = (payload as {items?: Array<{type: string; id: string}>}).items ?? [];
                    const workIds = items.filter((i) => i.type === 'work').map((i) => i.id);
                    const materialIds = items.filter((i) => i.type === 'material').map((i) => i.id);

                    if (workIds.length > 0) {
                        await supabaseRef.current
                            .from('work_log')
                            .update({is_paid: true})
                            .in('id', workIds);
                    }

                    if (materialIds.length > 0) {
                        await supabaseRef.current
                            .from('material_items')
                            .update({is_paid: true})
                            .in('id', materialIds);
                    }
                }
            }

            setInvoices((currentInvoices) => currentInvoices.map((invoice) => (
                invoice.id === invoiceId ? {...invoice, status} : invoice
            )));
        } catch (err: unknown) {
            setError(getErrorMessage(err));
            throw err;
        }
    }, [invoices]);

    return {
        invoices,
        loading,
        error,
        isReady,
        fetchInvoices,
        saveInvoice,
        deleteInvoice,
        updatePaymentLink,
        updateInvoiceStatus,
    };
}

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

export type InvoiceStatus = 'sent' | 'paid' | 'overdue';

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

            const normalizedInvoices = ((data || []) as unknown as InvoiceHistoryQueryRow[]).map((invoice) => ({
                ...invoice,
                client: normalizeClient(invoice.client),
                refunds: invoice.refunds ?? [],
            }));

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

    return {
        invoices,
        loading,
        error,
        isReady,
        fetchInvoices,
        saveInvoice,
        deleteInvoice,
        updatePaymentLink,
    };
}

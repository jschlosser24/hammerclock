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
import {ClientJobType, JobType, MaterialItem, WorkLog} from '@/lib/types';
import {resolveTaxRate} from '@/lib/taxUtils';

export interface InvoiceWorkLog extends WorkLog {
    job_type?: JobType | null;
}

export interface InvoiceItem {
    type: 'work' | 'material';
    id: string;
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
    tax_rate: number;
}

interface UseInvoiceReturn {
    workLogs: InvoiceWorkLog[];
    materialItems: MaterialItem[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchInvoiceData: (clientId: string, startDate: string, endDate: string) => Promise<void>;
    calculateTotal: (items: InvoiceItem[]) => number;
    getInvoiceItems: (workLogs: InvoiceWorkLog[], materials: MaterialItem[], clientId?: string) => Promise<InvoiceItem[]>;
}

/**
 * Custom hook for fetching and managing invoice data
 * Aggregates work logs and material items for a date range
 */
export function useInvoice(): UseInvoiceReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [workLogs, setWorkLogs] = useState<InvoiceWorkLog[]>([]);
    const [materialItems, setMaterialItems] = useState<MaterialItem[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchInvoiceData = useCallback(
        async (clientId: string, startDate: string, endDate: string) => {
            try {
                setLoading(true);
                setError(null);

                // Fetch work logs for the date range
                const {data: logs, error: logsError} = await supabaseRef.current
                    .from('work_log')
                    .select('*, job_type(*)')
                    .eq('client_id', clientId)
                    .gte('work_date', startDate)
                    .lte('work_date', endDate)
                    .order('work_date', {ascending: true});

                if (logsError) throw logsError;

                // Fetch material items for the date range
                const {data: materials, error: materialsError} = await supabaseRef.current
                    .from('material_items')
                    .select('*')
                    .eq('client_id', clientId)
                    .gte('created_at', startDate)
                    .lte('created_at', endDate)
                    .order('created_at', {ascending: true});

                if (materialsError) throw materialsError;

                setWorkLogs(logs || []);
                setMaterialItems(materials || []);
            } catch (err: any) {
                setError(err.message);
                setWorkLogs([]);
                setMaterialItems([]);
            } finally {
                setLoading(false);
            }
        },
        []
    );

    const calculateTotal = useCallback((items: InvoiceItem[]): number => {
        return items.reduce((sum, item) => sum + item.total, 0);
    }, []);

    const getInvoiceItems = useCallback(
        async (logs: InvoiceWorkLog[], materials: MaterialItem[], clientId?: string): Promise<InvoiceItem[]> => {
            const items: InvoiceItem[] = [];

            // Fetch client-specific job type pricing if clientId is provided
            let clientJobTypes: ClientJobType[] = [];
            if (clientId) {
                try {
                    const {data: cjt, error: cjtError} = await supabaseRef.current
                        .from('client_job_type')
                        .select('*')
                        .eq('client_id', clientId);

                    if (!cjtError && cjt) {
                        clientJobTypes = cjt;
                    }
                } catch (err) {
                    console.warn('Failed to fetch client job types:', err);
                }
            }

            // Add work logs
            logs.forEach((log) => {
                if (log.job_type) {
                    // Check if there's a client-specific price
                    const clientJobType = clientJobTypes.find(
                        (cjt) => cjt.job_type_id === log.job_type_id
                    );

                    const price = clientJobType
                        ? parseFloat(clientJobType.price?.toString() || '0')
                        : parseFloat(log.job_type.default_price?.toString() || '0');

                    const paymentType = clientJobType?.payment_type || log.job_type.payment_type;

                    // Handle both hourly and one-time payments
                    let quantity = 1;
                    let unitPrice = price;

                    if (paymentType === 'hourly' && log.hours) {
                        quantity = log.hours;
                        unitPrice = price;
                    } else if (paymentType === 'one-time') {
                        quantity = 1;
                        unitPrice = price;
                    }

                    items.push({
                        type: 'work',
                        id: log.id,
                        description: `${log.job_type.name} - ${log.work_date}`,
                        quantity,
                        unit_price: unitPrice,
                        total: quantity * unitPrice,
                        tax_rate: resolveTaxRate(log.job_type.tax_rate, clientJobType?.tax_rate),
                    });
                }
            });

            // Add material items
            materials.forEach((material) => {
                items.push({
                    type: 'material',
                    id: material.id,
                    description: material.item_name,
                    quantity: material.quantity,
                    unit_price: material.unit_price,
                    total: material.quantity * material.unit_price,
                    tax_rate: 0,
                });
            });

            return items;
        },
        []
    );

    return {
        workLogs,
        materialItems,
        loading,
        error,
        isReady,
        fetchInvoiceData,
        calculateTotal,
        getInvoiceItems,
    };
}

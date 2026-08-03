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
import {Client, JobType, MaterialItem, WorkLog} from '@/lib/types';
import {InvoiceItem} from './useInvoice';
import {resolveTaxRate} from '@/lib/taxUtils';


// WorkLog with job_type relation included
export interface WorkLogWithJobType extends WorkLog {
    job_type: JobType | null;
}

export interface ClientInvoiceData {
    client: Client;
    workLogs: WorkLogWithJobType[];
    materialItems: MaterialItem[];
    invoiceItems: InvoiceItem[];
}

interface UseBulkInvoiceReturn {
    clientInvoiceData: Map<string, ClientInvoiceData>;
    clients: Client[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchAllClientsData: (startDate: string, endDate: string) => Promise<void>;
    getClientInvoiceData: (clientId: string) => ClientInvoiceData | undefined;
}

/**
 * Custom hook for fetching and managing bulk invoice data across multiple clients
 * Aggregates work logs and material items for multiple clients within a date range
 */
export function useBulkInvoice(): UseBulkInvoiceReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [clientInvoiceData, setClientInvoiceData] = useState<Map<string, ClientInvoiceData>>(new Map());
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchAllClientsData = useCallback(
        async (startDate: string, endDate: string) => {
            try {
                setLoading(true);
                setError(null);

                // Fetch all clients
                const {data: clientsData, error: clientsError} = await supabaseRef.current
                    .from('client')
                    .select('*')
                    .order('first_name', {ascending: true});

                if (clientsError) throw clientsError;

                setClients(clientsData || []);

                // Fetch data for each client
                const dataMap = new Map<string, ClientInvoiceData>();

                for (const client of clientsData || []) {
                    // Fetch work logs
                    const {data: logs, error: logsError} = await supabaseRef.current
                        .from('work_log')
                        .select('*, job_type(*)')
                        .eq('client_id', client.id)
                        .gte('work_date', startDate)
                        .lte('work_date', endDate)
                        .order('work_date', {ascending: true});

                    if (logsError) throw logsError;

                    // Fetch material items
                    const {data: materials, error: materialsError} = await supabaseRef.current
                        .from('material_items')
                        .select('*')
                        .eq('client_id', client.id)
                        .gte('created_at', startDate)
                        .lte('created_at', endDate)
                        .order('created_at', {ascending: true});

                    if (materialsError) throw materialsError;

                    // Compute invoice items with client-specific pricing
                    const invoiceItems = await getInvoiceItemsForClient(
                        logs || [],
                        materials || [],
                        client.id
                    );

                    dataMap.set(client.id, {
                        client,
                        workLogs: logs || [],
                        materialItems: materials || [],
                        invoiceItems,
                    });
                }

                setClientInvoiceData(dataMap);
            } catch (err: any) {
                setError(err.message);
                setClientInvoiceData(new Map());
                setClients([]);
            } finally {
                setLoading(false);
            }
        },
        []
    );

    const getInvoiceItemsForClient = useCallback(
        async (logs: WorkLogWithJobType[], materials: MaterialItem[], clientId: string): Promise<InvoiceItem[]> => {
            const items: InvoiceItem[] = [];

            // Fetch client-specific job type pricing
            const {data: clientJobTypes} = await supabaseRef.current
                .from('client_job_type')
                .select('*')
                .eq('client_id', clientId);

            const clientJobTypeMap = new Map(
                (clientJobTypes || []).map((cjt) => [cjt.job_type_id, cjt])
            );

            // Add work logs as invoice items
            logs.forEach((log) => {
                const jobType = log.job_type;
                const clientJobType = clientJobTypeMap.get(jobType?.id);

                // Use correct field names: price (client-specific) or default_price (job type default)
                const price = clientJobType
                    ? parseFloat(clientJobType.price)
                    : parseFloat(jobType?.default_price?.toString() || '0');
                const paymentType = clientJobType?.payment_type || jobType?.payment_type || 'one-time';

                let quantity = 1;
                let unitPrice = price;

                if (paymentType === 'hourly') {
                    quantity = log.hours || 1;
                    unitPrice = price;
                }

                items.push({
                    type: 'work',
                    id: log.id,
                    description: `${jobType?.name || 'Unknown Job'} - ${log.work_date}`,
                    quantity,
                    unit_price: unitPrice,
                    total: quantity * unitPrice,
                    tax_rate: resolveTaxRate(jobType?.tax_rate, clientJobType?.tax_rate),
                });
            });

            // Add material items
            materials.forEach((material) => {
                const total = material.quantity * material.unit_price;
                items.push({
                    type: 'material',
                    id: material.id,
                    description: material.item_name,
                    quantity: material.quantity,
                    unit_price: material.unit_price,
                    total,
                    tax_rate: 0,
                });
            });

            return items;
        },
        []
    );

    const getClientInvoiceData = useCallback(
        (clientId: string): ClientInvoiceData | undefined => {
            return clientInvoiceData.get(clientId);
        },
        [clientInvoiceData]
    );

    return {
        clientInvoiceData,
        clients,
        loading,
        error,
        isReady,
        fetchAllClientsData,
        getClientInvoiceData,
    };
}

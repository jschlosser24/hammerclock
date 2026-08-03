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

export interface WorkLog {
    id: string;
    client_id: string;
    job_type_id: string;
    recurring_job_id: string | null;
    work_date: string;
    hours: number | null;
    price: number | null;
    paid_amount: number | null;
    is_completed: boolean;
    is_paid: boolean;
    notes: string | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface WorkLogInsert {
    client_id: string;
    job_type_id: string;
    recurring_job_id?: string | null;
    work_date: string;
    hours?: number | null;
    price?: number | null;
    paid_amount?: number | null;
    is_completed?: boolean;
    notes?: string | null;
}

interface WorkLogUpdate {
    job_type_id?: string;
    recurring_job_id?: string | null;
    hours?: number | null;
    price?: number | null;
    paid_amount?: number | null;
    is_completed?: boolean;
    notes?: string | null;
    updated_at?: string;
}

interface UseWorkLogReturn {
    workLogs: WorkLog[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchWorkLogs: (clientId: string, startDate?: string, endDate?: string) => Promise<void>;
    insertWorkLog: (workLogData: WorkLogInsert) => Promise<void>;
    updateWorkLog: (id: string, workLogData: WorkLogUpdate) => Promise<void>;
    deleteWorkLog: (id: string) => Promise<void>;
    getWorkLogsByDate: (date: string) => WorkLog[];
}

/**
 * Custom hook for managing work log data
 * Handles fetching, creating, updating, and deleting work logs
 * @returns Object containing work log data, loading state, error, and action methods
 */
export function useWorkLog(): UseWorkLogReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [workLogs, setWorkLogs] = useState<WorkLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Keep ref up to date, but don't use it in dependencies
    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchWorkLogs = useCallback(
        async (clientId: string = '', startDate?: string, endDate?: string) => {
            try {
                setLoading(true);
                setError(null);

                let query = supabaseRef.current
                    .from('work_log')
                    .select('*');

                // Only filter by client if clientId is provided
                if (clientId) {
                    query = query.eq('client_id', clientId);
                }

                query = query.order('work_date', {ascending: false});

                if (startDate) {
                    query = query.gte('work_date', startDate);
                }
                if (endDate) {
                    query = query.lte('work_date', endDate);
                }

                const {data: fetchedData, error: fetchError} = await query;

                if (fetchError) throw fetchError;

                setWorkLogs(fetchedData || []);
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        },
        []
    );

    const insertWorkLog = useCallback(
        async (workLogData: WorkLogInsert) => {
            try {
                const {error: insertError} = await supabaseRef.current
                    .from('work_log')
                    .insert([workLogData]);

                if (insertError) throw insertError;

                // Refresh data after successful insert
                await fetchWorkLogs(workLogData.client_id);
            } catch (err: any) {
                throw err;
            }
        },
        [fetchWorkLogs]
    );

    const updateWorkLog = useCallback(
        async (id: string, workLogData: WorkLogUpdate) => {
            try {
                const {error: updateError} = await supabaseRef.current
                    .from('work_log')
                    .update(workLogData)
                    .eq('id', id);

                if (updateError) throw updateError;
            } catch (err: any) {
                throw err;
            }
        },
        []
    );

    const deleteWorkLog = useCallback(
        async (id: string) => {
            try {
                const {error: deleteError} = await supabaseRef.current
                    .from('work_log')
                    .delete()
                    .eq('id', id);

                if (deleteError) throw deleteError;

                setWorkLogs((prev) => prev.filter((log) => log.id !== id));
            } catch (err: any) {
                throw err;
            }
        },
        []
    );

    const getWorkLogsByDate = useCallback(
        (date: string) => {
            return workLogs.filter((log) => log.work_date === date);
        },
        [workLogs]
    );

    return {
        workLogs,
        loading,
        error,
        isReady,
        fetchWorkLogs,
        insertWorkLog,
        updateWorkLog,
        deleteWorkLog,
        getWorkLogsByDate,
    };
}

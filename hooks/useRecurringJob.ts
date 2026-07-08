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

export type RecurrencePattern = 'daily' | 'weekly' | 'bi-weekly' | 'monthly';

export interface RecurringJob {
    id: string;
    client_id: string;
    clerk_id: string;
    job_type_id: string;
    price: number | null;
    recurrence_pattern: RecurrencePattern;
    start_date: string;
    end_date: string | null;
    is_active: boolean;
    notes: string | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface RecurringJobInsert {
    client_id: string;
    clerk_id: string;
    job_type_id: string;
    price?: number | null;
    recurrence_pattern: RecurrencePattern;
    start_date: string;
    end_date?: string | null;
    is_active?: boolean;
    notes?: string | null;
}

interface UseRecurringJobReturn {
    recurringJobs: RecurringJob[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchRecurringJobs: (clientId: string) => Promise<void>;
    insertRecurringJob: (data: RecurringJobInsert) => Promise<void>;
    updateRecurringJob: (id: string, data: Partial<RecurringJobInsert>) => Promise<void>;
    deleteRecurringJob: (id: string) => Promise<void>;
    generateInstances: (clientId: string) => Promise<void>;
}

interface ExistingRecurringWorkLog {
    recurring_job_id: string | null;
    work_date: string;
}

function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function generateDates(startDate: string, endDate: string | null, pattern: RecurrencePattern): string[] {
    const dates: string[] = [];
    const start = new Date(`${startDate}T00:00:00`);
    const maxEnd = new Date();
    maxEnd.setDate(maxEnd.getDate() + 90);

    const requestedEnd = endDate ? new Date(`${endDate}T00:00:00`) : null;
    const end = requestedEnd && requestedEnd.getTime() < maxEnd.getTime() ? requestedEnd : maxEnd;

    const minDate = new Date();
    minDate.setDate(minDate.getDate() - 7);

    const iter = new Date(start);
    while (iter <= end) {
        if (iter >= minDate) {
            dates.push(formatDate(iter));
        }

        switch (pattern) {
            case 'daily':
                iter.setDate(iter.getDate() + 1);
                break;
            case 'weekly':
                iter.setDate(iter.getDate() + 7);
                break;
            case 'bi-weekly':
                iter.setDate(iter.getDate() + 14);
                break;
            case 'monthly':
                iter.setMonth(iter.getMonth() + 1);
                break;
        }
    }

    return dates;
}

export function useRecurringJob(): UseRecurringJobReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const lastClientIdRef = useRef<string | null>(null);
    const [recurringJobs, setRecurringJobs] = useState<RecurringJob[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchRecurringJobs = useCallback(async (clientId: string) => {
        try {
            setLoading(true);
            setError(null);
            lastClientIdRef.current = clientId;

            const {data: fetchedData, error: fetchError} = await supabaseRef.current
                .from('recurring_jobs')
                .select('*')
                .eq('client_id', clientId)
                .order('start_date', {ascending: true});

            if (fetchError) throw fetchError;

            setRecurringJobs(fetchedData || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const insertRecurringJob = useCallback(
        async (data: RecurringJobInsert) => {
            const {error: insertError} = await supabaseRef.current
                .from('recurring_jobs')
                .insert([data]);

            if (insertError) throw insertError;

            await fetchRecurringJobs(data.client_id);
        },
        [fetchRecurringJobs]
    );

    const updateRecurringJob = useCallback(
        async (id: string, data: Partial<RecurringJobInsert>) => {
            const updatePayload = {
                ...data,
                updated_at: new Date().toISOString(),
            };

            const {error: updateError} = await supabaseRef.current
                .from('recurring_jobs')
                .update(updatePayload)
                .eq('id', id);

            if (updateError) throw updateError;

            if (lastClientIdRef.current) {
                await fetchRecurringJobs(lastClientIdRef.current);
            }
        },
        [fetchRecurringJobs]
    );

    const deleteRecurringJob = useCallback(
        async (id: string) => {
            const {error: deleteError} = await supabaseRef.current
                .from('recurring_jobs')
                .delete()
                .eq('id', id);

            if (deleteError) throw deleteError;

            setRecurringJobs((prev) => prev.filter((job) => job.id !== id));
        },
        []
    );

    const generateInstances = useCallback(async (clientId: string) => {
        const {data: jobs, error: jobsError} = await supabaseRef.current
            .from('recurring_jobs')
            .select('*')
            .eq('client_id', clientId)
            .eq('is_active', true);

        if (jobsError) throw jobsError;

        if (!jobs || jobs.length === 0) {
            return;
        }

        const {data: existingRows, error: existingError} = await supabaseRef.current
            .from('work_log')
            .select('recurring_job_id, work_date')
            .eq('client_id', clientId)
            .not('recurring_job_id', 'is', null);

        if (existingError) throw existingError;

        const existingKeys = new Set(
            (existingRows as ExistingRecurringWorkLog[]).map((row) => `${row.recurring_job_id}:${row.work_date}`)
        );

        const inserts = jobs.flatMap((job) => {
            const generatedDates = generateDates(job.start_date, job.end_date, job.recurrence_pattern);

            return generatedDates
                .filter((date) => !existingKeys.has(`${job.id}:${date}`))
                .map((date) => ({
                    client_id: job.client_id,
                    job_type_id: job.job_type_id,
                    price: job.price ?? null,
                    recurring_job_id: job.id,
                    work_date: date,
                    is_completed: false,
                    notes: job.notes,
                }));
        });

        if (inserts.length === 0) {
            return;
        }

        const {error: insertError} = await supabaseRef.current
            .from('work_log')
            .insert(inserts);

        if (insertError) throw insertError;
    }, []);

    return {
        recurringJobs,
        loading,
        error,
        isReady,
        fetchRecurringJobs,
        insertRecurringJob,
        updateRecurringJob,
        deleteRecurringJob,
        generateInstances,
    };
}

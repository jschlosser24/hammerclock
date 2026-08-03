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

// Define JobType interface directly
export interface JobType {
    id: string;
    clerk_id: string;
    name: string;
    default_price: string;
    payment_type: string;
    tax_rate: number | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface JobTypeInsert {
    clerk_id: string;
    name: string;
    default_price: string;
    payment_type?: string;
    tax_rate?: number | null;
    created_at?: string;
    updated_at?: string;
}

interface JobTypeUpdate {
    name?: string;
    default_price?: string;
    payment_type?: string;
    tax_rate?: number | null;
    updated_at?: string;
}

interface UseJobTypeReturn {
    jobTypes: JobType[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchJobTypes: () => Promise<void>;
    insertJobType: (jobTypeData: JobTypeInsert) => Promise<void>;
    updateJobType: (id: string, jobTypeData: JobTypeUpdate) => Promise<void>;
    deleteJobType: (id: string) => Promise<void>;
}

/**
 * Custom hook for managing job type data
 * Handles fetching, creating, updating, and deleting job types
 * @returns Object containing job type data, loading state, error, and action methods
 */
export function useJobType(): UseJobTypeReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [jobTypes, setJobTypes] = useState<JobType[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Keep ref up to date, but don't use it in dependencies
    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchJobTypes = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const {data: fetchedData, error: fetchError} = await supabaseRef.current
                .from('job_type')
                .select('*')
                .order('name', {ascending: true});

            if (fetchError) throw fetchError;

            setJobTypes(fetchedData || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const insertJobType = useCallback(
        async (jobTypeData: JobTypeInsert) => {
            try {
                const {error: insertError} = await supabaseRef.current
                    .from('job_type')
                    .insert([jobTypeData]);

                if (insertError) throw insertError;

                // Refresh data after successful insert
                await fetchJobTypes();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchJobTypes]
    );

    const updateJobType = useCallback(
        async (id: string, jobTypeData: JobTypeUpdate) => {
            try {
                const {error: updateError} = await supabaseRef.current
                    .from('job_type')
                    .update(jobTypeData)
                    .eq('id', id);

                if (updateError) throw updateError;

                // Refresh data after successful update
                await fetchJobTypes();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchJobTypes]
    );

    const deleteJobType = useCallback(
        async (id: string) => {
            try {
                const {error: deleteError} = await supabaseRef.current
                    .from('job_type')
                    .delete()
                    .eq('id', id);

                if (deleteError) throw deleteError;

                // Refresh data after successful deletion
                await fetchJobTypes();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchJobTypes]
    );

    // Fetch data when Supabase client is ready
    useEffect(() => {
        if (isReady) {
            fetchJobTypes();
        }
    }, [isReady]);

    return {
        jobTypes,
        loading,
        error,
        isReady,
        fetchJobTypes,
        insertJobType,
        updateJobType,
        deleteJobType,
    };
}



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

import {useCallback, useState} from 'react';
import {useSupabaseClient} from '@/lib/useSupabaseClient';

export interface ClientJobType {
    id: string;
    client_id: string;
    job_type_id: string;
    price: string;
    payment_type: string | null;
    tax_rate: number | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface ClientJobTypeInsert {
    client_id: string;
    job_type_id: string;
    price: string;
    payment_type?: string | null;
    tax_rate?: number | null;
}

interface ClientJobTypeUpdate {
    price?: string;
    payment_type?: string | null;
    tax_rate?: number | null;
    updated_at?: string;
}

interface UseClientJobTypeReturn {
    overrides: ClientJobType[];
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchOverrides: (clientId: string) => Promise<void>;
    upsertOverride: (clientId: string, jobTypeId: string, price: string, taxRate?: number | null) => Promise<void>;
    deleteOverride: (overrideId: string) => Promise<void>;
}

/**
 * Custom hook for managing client-specific job type overrides
 * Handles fetching, upserting, and deleting client job type overrides
 * @returns Object containing override data, loading state, error, and action methods
 */
export function useClientJobType(): UseClientJobTypeReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const [overrides, setOverrides] = useState<ClientJobType[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchOverrides = useCallback(async (clientId: string) => {
        try {
            setLoading(true);
            setError(null);

            const {data: fetchedData, error: fetchError} = await supabase
                .from('client_job_type')
                .select('*')
                .eq('client_id', clientId)
                .order('id', {ascending: true});

            if (fetchError) throw fetchError;

            setOverrides(fetchedData || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [supabase]);

    const upsertOverride = useCallback(
        async (clientId: string, jobTypeId: string, price: string, taxRate?: number | null) => {
            try {
                // First check if an override exists for this combo
                const {data: existing, error: selectError} = await supabase
                    .from('client_job_type')
                    .select('id')
                    .eq('client_id', clientId)
                    .eq('job_type_id', jobTypeId)
                    .maybeSingle();

                if (selectError && selectError.code !== 'PGRST116') {
                    throw selectError;
                }

                if (existing) {
                    // Update existing override
                    const {error: updateError} = await supabase
                        .from('client_job_type')
                        .update({
                            price: price,
                            tax_rate: taxRate ?? null,
                            updated_at: new Date().toISOString(),
                        })
                        .eq('id', existing.id);

                    if (updateError) throw updateError;
                } else {
                    // Insert new override
                    const {error: insertError} = await supabase
                        .from('client_job_type')
                        .insert([
                            {
                                client_id: clientId,
                                job_type_id: jobTypeId,
                                price: price,
                                tax_rate: taxRate ?? null,
                                created_at: new Date().toISOString(),
                                updated_at: new Date().toISOString(),
                            },
                        ]);

                    if (insertError) throw insertError;
                }

                // Refresh data after successful operation
                await fetchOverrides(clientId);
            } catch (err: any) {
                throw err;
            }
        },
        [supabase, fetchOverrides]
    );

    const deleteOverride = useCallback(
        async (overrideId: string) => {
            try {
                const {error: deleteError} = await supabase
                    .from('client_job_type')
                    .delete()
                    .eq('id', overrideId);

                if (deleteError) throw deleteError;

                setOverrides((prev) => prev.filter((o) => o.id !== overrideId));
            } catch (err: any) {
                throw err;
            }
        },
        [supabase]
    );

    return {
        overrides,
        loading,
        error,
        isReady,
        fetchOverrides,
        upsertOverride,
        deleteOverride,
    };
}

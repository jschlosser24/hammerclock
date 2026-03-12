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
import {Client, ClientInsert, ClientUpdate} from '@/lib/types';

interface UseClientReturn {
    data: Client[];
    client: Client | null;
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchData: () => Promise<void>;
    fetchClientById: (id: string) => Promise<void>;
    insertClient: (clientData: ClientInsert) => Promise<void>;
    updateClient: (id: string, clientData: ClientUpdate) => Promise<void>;
    deleteClient: (id: string) => Promise<void>;
}

/**
 * Custom hook for managing client data
 * Handles fetching, creating, updating, and deleting client data
 * @returns Object containing client data, loading state, error, and action methods
 */
export function useClient(): UseClientReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const supabaseRef = useRef(supabase);
    const [data, setData] = useState<Client[]>([]);
    const [client, setClient] = useState<Client | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Keep ref up to date, but don't use it in dependencies
    useEffect(() => {
        supabaseRef.current = supabase;
    }, [supabase]);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const {data: fetchedData, error: fetchError} = await supabaseRef.current
                .from('client')
                .select('*');

            if (fetchError) throw fetchError;

            setData(fetchedData || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchClientById = useCallback(
        async (id: string) => {
            try {
                setLoading(true);
                setError(null);

                const {data: fetchedClient, error: fetchError} = await supabaseRef.current
                    .from('client')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (fetchError) throw fetchError;

                setClient(fetchedClient);
            } catch (err: any) {
                setError(err.message);
                setClient(null);
            } finally {
                setLoading(false);
            }
        },
        []
    );

    const insertClient = useCallback(
        async (clientData: ClientInsert) => {
            try {
                const {error: insertError} = await supabaseRef.current
                    .from('client')
                    .insert([clientData]);

                if (insertError) throw insertError;

                // Refresh data after successful insert
                await fetchData();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchData]
    );

    const updateClient = useCallback(
        async (id: string, clientData: ClientUpdate) => {
            try {
                const {error: updateError} = await supabaseRef.current
                    .from('client')
                    .update(clientData)
                    .eq('id', id);

                if (updateError) throw updateError;

                // Update the single client state
                if (client && client.id === id) {
                    setClient({...client, ...clientData});
                }

                // Refresh data after successful update
                await fetchData();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchData, client]
    );

    const deleteClient = useCallback(
        async (id: string) => {
            try {
                const {error: deleteError} = await supabaseRef.current
                    .from('client')
                    .delete()
                    .eq('id', id);

                if (deleteError) throw deleteError;

                // Clear single client state if it matches
                if (client && client.id === id) {
                    setClient(null);
                }

                // Refresh data after successful deletion
                await fetchData();
            } catch (err: any) {
                throw err;
            }
        },
        [fetchData, client]
    );

    // Fetch data when Supabase client is ready
    useEffect(() => {
        if (isReady) {
            fetchData();
        }
    }, [isReady]);

    return {
        data,
        client,
        loading,
        error,
        isReady,
        fetchData,
        fetchClientById,
        insertClient,
        updateClient,
        deleteClient,
    };
}


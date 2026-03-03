import {useState, useCallback, useEffect} from 'react';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {Database} from '@/lib/database.types';

type Client = Database['public']['Tables']['client']['Row'];
type ClientInsert = Database['public']['Tables']['client']['Insert'];
type ClientUpdate = Database['public']['Tables']['client']['Update'];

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
    const [data, setData] = useState<Client[]>([]);
    const [client, setClient] = useState<Client | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const {data: fetchedData, error: fetchError} = await supabase
                .from('client')
                .select('*');

            if (fetchError) throw fetchError;

            setData(fetchedData || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [supabase]);

    const fetchClientById = useCallback(
        async (id: string) => {
            try {
                setLoading(true);
                setError(null);

                const {data: fetchedClient, error: fetchError} = await supabase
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
        [supabase]
    );

    const insertClient = useCallback(
        async (clientData: ClientInsert) => {
            try {
                const {error: insertError} = await supabase
                    .from('client')
                    .insert([clientData]);

                if (insertError) throw insertError;

                // Refresh data after successful insert
                await fetchData();
            } catch (err: any) {
                throw err;
            }
        },
        [supabase, fetchData]
    );

    const updateClient = useCallback(
        async (id: string, clientData: ClientUpdate) => {
            try {
                const {error: updateError} = await supabase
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
        [supabase, fetchData, client]
    );

    const deleteClient = useCallback(
        async (id: string) => {
            try {
                const {error: deleteError} = await supabase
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
        [supabase, fetchData, client]
    );

    // Fetch data when Supabase client is ready
    useEffect(() => {
        if (isReady) {
            fetchData();
        }
    }, [isReady, fetchData]);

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


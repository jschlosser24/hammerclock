import { useAuth } from '@clerk/clerk-expo';
import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
}

/**
 * Custom hook that returns a Supabase client authenticated with Clerk's JWT
 * This allows Supabase RLS policies to use Clerk user information
 */
export function useSupabaseClient(): SupabaseClient {
    const { getToken, userId } = useAuth();
    const [accessToken, setAccessToken] = useState<string | null>(null);

    useEffect(() => {
        const updateToken = async () => {
            if (!userId) {
                setAccessToken(null);
                return;
            }

            try {
                const token = await getToken({ template: 'supabase' });
                setAccessToken(token ?? null);
            } catch (error) {
                console.error('Error getting Clerk token:', error);
                setAccessToken(null);
            }
        };

        updateToken();
    }, [userId, getToken]);

    const client = useMemo(() => {
        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
            global: {
                headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
            },
        });
    }, [accessToken]);

    return client;
}

/**
 * Helper function to get a Supabase client with Clerk auth in non-hook contexts
 */
export async function getAuthenticatedSupabaseClient(
    getToken: (options?: { template?: string }) => Promise<string | null>
) {
    try {
        const token = await getToken({ template: 'supabase' });

        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
            global: {
                headers: token ? { Authorization: `Bearer ${token}` } : {},
            },
        });
    } catch (error) {
        console.error('Error authenticating Supabase client:', error);
        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });
    }
}

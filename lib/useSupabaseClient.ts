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

import {useAuth} from '@clerk/clerk-expo';
import {useEffect, useMemo, useState} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createClient} from '@supabase/supabase-js';
import type {Database} from './database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
}

interface UseSupabaseClientReturn {
    client: SupabaseClient;
    isReady: boolean;
}

/**
 * Custom hook that returns a Supabase client authenticated with Clerk's JWT
 * This allows Supabase RLS policies to use Clerk user information
 * @returns Object with client and isReady flag (isReady is true when JWT token is loaded)
 */
export function useSupabaseClient(): UseSupabaseClientReturn {
    const {getToken, userId} = useAuth();
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const updateToken = async () => {
            if (!userId) {
                if (isMounted) {
                    setAccessToken(null);
                    setIsReady(false);
                }
                return;
            }

            try {
                const token = await getToken({template: 'supabase'});
                if (isMounted) {
                    setAccessToken(token ?? null);
                    setIsReady(true);
                }
            } catch (error) {
                // Token fetch failed, user will be logged out
                if (isMounted) {
                    setAccessToken(null);
                    setIsReady(false);
                }
            }
        };

        updateToken();

        return () => {
            isMounted = false;
        };
    }, [userId, getToken]);

    const client = useMemo(() => {
        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
            global: {
                headers: accessToken ? {Authorization: `Bearer ${accessToken}`} : {},
            },
        });
    }, [accessToken]);

    return {client, isReady};
}

/**
 * Helper function to get a Supabase client with Clerk auth in non-hook contexts
 */
export async function getAuthenticatedSupabaseClient(
    getToken: (options?: { template?: string }) => Promise<string | null>
) {
    try {
        const token = await getToken({template: 'supabase'});

        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
            global: {
                headers: token ? {Authorization: `Bearer ${token}`} : {},
            },
        });
    } catch (error) {
        return createClient<Database>(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false,
            },
        });
    }
}

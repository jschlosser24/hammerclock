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
import {User, UserInsert, UserUpdate} from '@/lib/types';

interface UseUserReturn {
    user: User | null;
    loading: boolean;
    error: string | null;
    isReady: boolean;
    fetchUser: (clerkId: string) => Promise<void>;
    insertUser: (userData: UserInsert) => Promise<User | null>;
    updateUser: (clerkId: string, userData: UserUpdate) => Promise<void>;
    updateUserLogo: (clerkId: string, logoUrl: string) => Promise<void>;
    deleteUser: (clerkId: string) => Promise<void>;
}

/**
 * Custom hook for managing user data
 * Handles fetching, creating, updating, and deleting user data
 * @returns Object containing user data, loading state, error, and action methods
 */
export function useUser(): UseUserReturn {
    const {client: supabase, isReady} = useSupabaseClient();
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchUser = useCallback(
        async (clerkId: string) => {
            try {
                setLoading(true);
                setError(null);

                const {data: userData, error: fetchError} = await supabase
                    .from('user')
                    .select('*')
                    .eq('clerk_id', clerkId)
                    .single();

                if (fetchError) throw fetchError;

                setUser(userData);
            } catch (err: any) {
                setError(err.message);
                setUser(null);
            } finally {
                setLoading(false);
            }
        },
        [supabase]
    );

    const insertUser = useCallback(
        async (userData: UserInsert) => {
            try {
                setError(null);

                // First, check if user already exists
                const {data: existingUser, error: checkError} = await supabase
                    .from('user')
                    .select('*')
                    .eq('clerk_id', userData.clerk_id)
                    .maybeSingle();

                if (checkError && checkError.code !== 'PGRST116') {
                    throw checkError;
                }

                if (existingUser) {
                    setUser(existingUser);
                    return existingUser;
                }

                // User doesn't exist, try to insert
                const {data: newUser, error: insertError} = await supabase
                    .from('user')
                    .insert([userData])
                    .select()
                    .single();

                if (insertError) {
                    // If it's a unique constraint violation, try fetching the user again
                    if (insertError.code === '23505') {
                        const {data: fetchedUser, error: fetchError} = await supabase
                            .from('user')
                            .select('*')
                            .eq('clerk_id', userData.clerk_id)
                            .single();

                        if (fetchError) throw fetchError;
                        setUser(fetchedUser);
                        return fetchedUser;
                    }

                    throw insertError;
                }

                setUser(newUser);
                return newUser;
            } catch (err: any) {
                setError(err.message);
                throw err;
            }
        },
        [supabase]
    );

    const updateUser = useCallback(
        async (clerkId: string, userData: UserUpdate) => {
            try {
                setError(null);

                const {data: updatedUser, error: updateError} = await supabase
                    .from('user')
                    .update(userData)
                    .eq('clerk_id', clerkId)
                    .select()
                    .single();

                if (updateError) throw updateError;

                setUser(updatedUser);
            } catch (err: any) {
                setError(err.message);
                throw err;
            }
        },
        [supabase]
    );

    const deleteUser = useCallback(
        async (clerkId: string) => {
            try {
                setError(null);

                const {error: deleteError} = await supabase
                    .from('user')
                    .delete()
                    .eq('clerk_id', clerkId);

                if (deleteError) throw deleteError;

                setUser(null);
            } catch (err: any) {
                setError(err.message);
                throw err;
            }
        },
        [supabase]
    );

    const updateUserLogo = useCallback(
        async (clerkId: string, logoUrl: string) => {
            try {
                setError(null);

                const {data: updatedUser, error: updateError} = await supabase
                    .from('user')
                    .update({company_logo_url: logoUrl})
                    .eq('clerk_id', clerkId)
                    .select()
                    .single();

                if (updateError) throw updateError;

                setUser(updatedUser);
            } catch (err: any) {
                setError(err.message);
                throw err;
            }
        },
        [supabase]
    );

    return {
        user,
        loading,
        error,
        isReady,
        fetchUser,
        insertUser,
        updateUser,
        updateUserLogo,
        deleteUser,
    };
}



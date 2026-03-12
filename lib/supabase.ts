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

import 'react-native-url-polyfill/auto'
import {createClient} from '@supabase/supabase-js'
import 'expo-sqlite/localStorage/install';
import type {Database} from './database.types';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables');
}

// Create Supabase client configured for Clerk authentication
// The Database type provides TypeScript autocomplete for your tables
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
        // Disable Supabase's built-in auth since we're using Clerk
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
    },
    global: {
        headers: {
            'X-Client-Info': 'hammerclock-expo',
        },
    },
});
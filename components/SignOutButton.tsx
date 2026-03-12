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

import {useClerk, useUser} from '@clerk/clerk-expo';
import {Pressable, Text} from 'react-native';
import {useRouter} from 'expo-router';

export function SignOutButton() {
    const {user} = useUser();
    const {signOut} = useClerk();
    const router = useRouter();

    if (!user) return null;

    const handleSignOut = async () => {
        try {
            await signOut();
            router.replace('/(auth)/sign-in');
        } catch (error) {
            // Silent fail - user will see they're still signed in
        }
    };

    // Get user initials for avatar
    const initials = user.firstName && user.lastName
        ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
        : user.emailAddresses[0]?.emailAddress[0]?.toUpperCase() || 'U';

    return (
        <Pressable
            onPress={handleSignOut}
            className="px-4 py-2 rounded-lg bg-primary items-center justify-center"
        >
            <Text className="text-white font-semibold">Sign Out</Text>
        </Pressable>
    );
}



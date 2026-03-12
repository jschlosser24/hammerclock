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

import {Tabs} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {getTailwindColor} from '@/lib/colors';
import {Platform} from 'react-native';

export default function TrackingLayout() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const isWeb = Platform.OS === 'web';

    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: getTailwindColor('primary'),
                tabBarStyle: {
                    backgroundColor: isDark ? getTailwindColor('card.dark') : getTailwindColor('card'),
                },
                tabBarInactiveTintColor: isDark ? getTailwindColor('muted.dark') : getTailwindColor('muted'),
                tabBarPosition: isWeb ? 'top' : 'bottom',
                headerShown: false,
            }}
        >
            <Tabs.Screen
                name="tracking"
                options={{
                    title: 'Tracking',
                    tabBarIcon: ({color}) => <Ionicons name="briefcase" size={24} color={color}/>,
                }}
            />
            <Tabs.Screen
                name="itemized"
                options={{
                    title: 'Itemized',
                    tabBarIcon: ({color}) => <Ionicons name="list" size={24} color={color}/>,
                }}
            />
            <Tabs.Screen
                name="bulk-invoice"
                options={{
                    title: 'Bulk Invoice',
                    tabBarIcon: ({color}) => <Ionicons name="document-attach" size={24} color={color}/>,
                }}
            />
        </Tabs>
    );
}


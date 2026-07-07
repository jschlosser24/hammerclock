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
import {SignOutButton} from '@/components/SignOutButton';
import {Platform, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

export default function AppLayout() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const isWeb = Platform.OS === 'web';

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            {/* Custom header above tabs */}
            <View
                className="flex-row items-center justify-between px-4 py-3 bg-card dark:bg-card-dark border-b border-border dark:border-border-dark">
                <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                    Hammer & Clock
                </Text>
                <SignOutButton/>
            </View>

            {/* Tabs below the header */}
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
                    name="dashboard"
                    options={{
                        title: 'Dashboard',
                        tabBarIcon: ({color}) => <Ionicons name="grid" size={24} color={color}/>,
                    }}
                />
                <Tabs.Screen
                    name="clients"
                    options={{
                        title: 'Clients',
                        tabBarIcon: ({color}) => <Ionicons name="people" size={24} color={color}/>,
                    }}
                />
                <Tabs.Screen
                    name="analytics"
                    options={{
                        title: 'Analytics',
                        tabBarIcon: ({color}) => <Ionicons name="stats-chart" size={24} color={color}/>,
                    }}
                />
                <Tabs.Screen
                    name="(work)"
                    options={{
                        title: 'Work',
                        tabBarIcon: ({color}) => <Ionicons name="briefcase" size={24} color={color}/>,
                        headerShown: false,
                    }}
                />
                <Tabs.Screen
                    name="(invoices)"
                    options={{
                        title: 'Invoices',
                        tabBarIcon: ({color}) => <Ionicons name="receipt-outline" size={24} color={color}/>,
                        headerShown: false,
                    }}
                />
                <Tabs.Screen
                    name="profile"
                    options={{
                        title: 'Profile',
                        tabBarIcon: ({color}) => <Ionicons name="person-circle-outline" size={24} color={color}/>,
                    }}
                />
            </Tabs>
        </SafeAreaView>
    );
}
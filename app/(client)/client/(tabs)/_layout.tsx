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

import {Tabs, useLocalSearchParams, useRouter} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {SignOutButton} from "@/components/SignOutButton";
import {SafeAreaView} from 'react-native-safe-area-context';
import {Platform, Pressable, Text, View} from 'react-native';
import {useColorScheme} from "@/components/useColorScheme";
import {getTailwindColor} from "@/lib/colors";
import {useClient} from "@/hooks/useClient";
import {useEffect} from "react";


export default function ClientLayout() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const isWeb = Platform.OS === 'web';
    const router = useRouter();
    const {id} = useLocalSearchParams<{ id: string }>();
    const {client, fetchClientById, isReady} = useClient();

    // Fetch client data when client ID changes
    useEffect(() => {
        if (!isReady || !id) return;
        fetchClientById(id);
    }, [isReady, id]);

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            {/* Custom header above tabs */}
            <View
                className="flex-row items-center justify-between px-4 py-3 bg-card dark:bg-card-dark border-b border-border dark:border-border-dark">
                <View className="flex-1 flex-row items-center gap-3">
                    <Pressable
                        onPress={() => router.push('/(tabs)/clients')}
                        className="px-3 py-2 rounded-lg bg-muted/20 active:opacity-80"
                    >
                        <Text className="text-foreground dark:text-foreground-dark font-semibold">Home</Text>
                    </Pressable>
                    <View className="flex-1">
                        <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                            Hammer & Clock
                        </Text>
                        {client && (
                            <Text className="text-sm text-muted dark:text-muted-dark font-medium">
                                {client.first_name} {client.last_name}
                            </Text>
                        )}
                    </View>
                </View>
                <SignOutButton/>
            </View>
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
                    name="profile"
                    options={{
                        title: 'Profile',
                        tabBarIcon: ({color}) => <Ionicons name="person" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/profile',
                            params: {id}
                        } : null,
                    }}
                />
                <Tabs.Screen
                    name="work"
                    options={{
                        title: 'Work',
                        tabBarIcon: ({color}) => <Ionicons name="briefcase" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/work',
                            params: {id}
                        } : null,
                    }}
                />
                <Tabs.Screen
                    name="itemized"
                    options={{
                        title: 'Itemized',
                        tabBarIcon: ({color}) => <Ionicons name="list" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/itemized',
                            params: {id}
                        } : null,
                    }}
                />
                <Tabs.Screen
                    name="invoice"
                    options={{
                        title: 'Invoice',
                        tabBarIcon: ({color}) => <Ionicons name="document-text" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/invoice',
                            params: {id}
                        } : null,
                    }}
                />
                <Tabs.Screen
                    name="history"
                    options={{
                        title: 'Invoice History',
                        tabBarIcon: ({color}) => <Ionicons name="time" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/history',
                            params: {id}
                        } : null,
                    }}
                />
            </Tabs>
        </SafeAreaView>
    );
}

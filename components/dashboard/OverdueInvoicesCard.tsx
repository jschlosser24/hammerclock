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

import {ActivityIndicator, Platform, Pressable, Text, View} from 'react-native';
import {useEffect} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {useInvoiceHistory} from '@/hooks/useInvoiceHistory';
import {useRouter} from 'expo-router';

export default function OverdueInvoicesCard() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const router = useRouter();
    const {invoices, loading, isReady, fetchInvoices} = useInvoiceHistory();

    useEffect(() => {
        if (!isReady) return;
        fetchInvoices({status: 'overdue'});
    }, [isReady]);

    const overdueCount = invoices.length;
    const overdueTotal = invoices.reduce((sum, inv) => sum + inv.total, 0);

    if (loading) {
        return (
            <View className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                <ActivityIndicator size="large" />
            </View>
        );
    }

    return (
        <View
            style={Platform.OS === 'web' ? {flex: 1} : undefined}
            className={`p-4 rounded-lg border ${
                overdueCount > 0
                    ? 'bg-red-500/10 border-red-500/30'
                    : isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'
            }`}
        >
            <View className="flex-row items-center gap-2 mb-4">
                <Ionicons
                    name={overdueCount > 0 ? 'warning' : 'checkmark-circle'}
                    size={20}
                    color={overdueCount > 0 ? '#ef4444' : '#10b981'}
                />
                <Text className={`text-lg font-bold ${overdueCount > 0 ? 'text-red-500' : 'text-foreground dark:text-foreground-dark'}`}>
                    Overdue Invoices
                </Text>
            </View>

            <View className="gap-3">
                <View className="p-3 rounded-lg bg-background dark:bg-background-dark">
                    <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark mb-1">
                        Overdue Count
                    </Text>
                    <Text className={`text-2xl font-bold ${overdueCount > 0 ? 'text-red-500' : 'text-green-500'}`}>
                        {overdueCount}
                    </Text>
                </View>

                {overdueCount > 0 ? (
                    <View className="p-3 rounded-lg bg-background dark:bg-background-dark">
                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark mb-1">
                            Total Outstanding
                        </Text>
                        <Text className="text-2xl font-bold text-red-500">
                            ${overdueTotal.toFixed(2)}
                        </Text>
                    </View>
                ) : null}
            </View>

            {overdueCount > 0 ? (
                <Pressable
                    onPress={() => router.push('/(tabs)/(invoices)/history')}
                    className="mt-4 flex-row items-center gap-1"
                >
                    <Text className="text-sm font-semibold text-red-500">View overdue invoices</Text>
                    <Ionicons name="arrow-forward" size={14} color="#ef4444" />
                </Pressable>
            ) : (
                <Text className="mt-3 text-sm text-muted-foreground dark:text-muted-foreground-dark">
                    All invoices are up to date.
                </Text>
            )}
        </View>
    );
}

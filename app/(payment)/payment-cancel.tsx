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

import {Ionicons} from '@expo/vector-icons';
import {useLocalSearchParams, useRouter} from 'expo-router';
import React from 'react';
import {Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

export default function PaymentCancelScreen() {
    const router = useRouter();
    const {invoiceId} = useLocalSearchParams<{invoiceId?: string}>();

    const handleTryAgain = () => {
        if (invoiceId) {
            router.replace(`/pay/${invoiceId}` as never);
        } else {
            router.back();
        }
    };

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="flex-1 items-center justify-center px-6">
                <View className="w-full max-w-2xl items-center rounded-3xl border border-slate-200 bg-white px-8 py-12 dark:border-slate-800 dark:bg-slate-900">
                    <View className="mb-6 rounded-full bg-amber-100 p-5 dark:bg-amber-500/10">
                        <Ionicons name="information-circle" size={72} color="#f59e0b"/>
                    </View>
                    <Text className="text-center text-4xl font-bold text-slate-900 dark:text-white">
                        Payment Cancelled
                    </Text>
                    <Text className="mt-4 text-center text-lg text-slate-600 dark:text-slate-300">
                        Your payment was not completed. Please try again or contact the business.
                    </Text>
                    <Pressable
                        onPress={handleTryAgain}
                        className="mt-8 rounded-2xl bg-emerald-500 px-6 py-4 active:opacity-80"
                    >
                        <Text className="text-base font-semibold text-white">Try Again</Text>
                    </Pressable>
                    <Text className="mt-10 text-sm font-semibold uppercase tracking-[2px] text-emerald-600 dark:text-emerald-400">
                        Hammer &amp; Clock
                    </Text>
                </View>
            </View>
        </SafeAreaView>
    );
}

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
import {useLocalSearchParams} from 'expo-router';
import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

const PDF_API_BASE_URL = process.env.EXPO_PUBLIC_PDF_API_URL || 'http://localhost:3001';

export default function PaymentSuccessScreen() {
    const {sessionId} = useLocalSearchParams<{sessionId?: string}>();
    const [verified, setVerified] = useState<boolean | null>(null);

    useEffect(() => {
        if (!sessionId) {
            setVerified(true); // no session to verify, just show success
            return;
        }

        fetch(`${PDF_API_BASE_URL}/api/verify-payment`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({sessionId}),
        })
            .then((res) => res.json())
            .then((data: {verified?: boolean}) => setVerified(data.verified !== false))
            .catch(() => setVerified(true)); // show success even if verify call fails
    }, [sessionId]);

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            <View className="flex-1 items-center justify-center px-6">
                <View className="w-full max-w-2xl items-center rounded-3xl border border-slate-200 bg-white px-8 py-12 dark:border-slate-800 dark:bg-slate-900">
                    {verified === null ? (
                        <>
                            <ActivityIndicator size="large" color="#10b981" />
                            <Text className="mt-4 text-base text-slate-600 dark:text-slate-300">
                                Confirming your payment…
                            </Text>
                        </>
                    ) : (
                        <>
                            <View className="mb-6 rounded-full bg-emerald-100 p-5 dark:bg-emerald-500/10">
                                <Ionicons name="checkmark-circle" size={72} color="#10b981"/>
                            </View>
                            <Text className="text-center text-4xl font-bold text-slate-900 dark:text-white">
                                Payment Received!
                            </Text>
                            <Text className="mt-4 text-center text-lg text-slate-600 dark:text-slate-300">
                                Your payment has been processed. You&apos;ll receive a confirmation email shortly.
                            </Text>
                        </>
                    )}
                    <Text className="mt-10 text-sm font-semibold uppercase tracking-[2px] text-emerald-600 dark:text-emerald-400">
                        Hammer &amp; Clock
                    </Text>
                </View>
            </View>
        </SafeAreaView>
    );
}

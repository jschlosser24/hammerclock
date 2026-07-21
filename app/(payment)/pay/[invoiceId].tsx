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
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Linking, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

const PDF_API_BASE_URL = process.env.EXPO_PUBLIC_PDF_API_URL || 'http://localhost:3001';

interface PublicInvoiceItem {
    description: string;
    quantity: number;
    total: number;
    unit_price?: number;
    type?: 'work' | 'material';
}

interface PublicInvoiceResponse {
    invoiceNumber: string;
    invoiceDate: string;
    dueDate: string;
    total: number;
    status: 'sent' | 'paid' | 'overdue';
    paymentStatus: 'unpaid' | 'pending' | 'succeeded' | 'failed' | 'refunded';
    stripePaymentLink?: string | null;
    clientName: string;
    clientEmail?: string | null;
    items?: PublicInvoiceItem[];
    subtotal?: number;
    taxPercent?: number;
}

interface PaymentLinkResponse {
    error?: string;
    url?: string;
}

function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(amount);
}

function formatDate(dateString: string): string {
    const date = new Date(`${dateString}T00:00:00`);
    return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
}

export default function PaymentInvoiceScreen() {
    const {invoiceId} = useLocalSearchParams<{ invoiceId: string }>();
    const [invoice, setInvoice] = useState<PublicInvoiceResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isOpeningPayment, setIsOpeningPayment] = useState(false);

    const fetchInvoice = useCallback(async () => {
        if (!invoiceId) {
            setError('Invoice not found.');
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);
            const response = await fetch(`${PDF_API_BASE_URL}/api/invoice/${encodeURIComponent(invoiceId)}/public`);
            const result = await response.json() as PublicInvoiceResponse & { error?: string };

            if (!response.ok) {
                throw new Error(result.error || 'Unable to load invoice');
            }

            setInvoice(result);
        } catch (fetchError) {
            setError((fetchError as Error).message);
        } finally {
            setLoading(false);
        }
    }, [invoiceId]);

    useEffect(() => {
        fetchInvoice();
    }, [fetchInvoice]);

    const statusBadge = useMemo(() => {
        if (!invoice) {
            return null;
        }

        if (invoice.paymentStatus === 'succeeded' || invoice.status === 'paid') {
            return {
                label: 'Paid',
                containerClasses: 'bg-emerald-500/15 border-emerald-500/30',
                textClasses: 'text-emerald-600 dark:text-emerald-400',
            };
        }

        if (invoice.paymentStatus === 'refunded') {
            return {
                label: 'Refunded',
                containerClasses: 'bg-slate-500/15 border-slate-500/30',
                textClasses: 'text-slate-600 dark:text-slate-400',
            };
        }

        if (invoice.paymentStatus === 'failed') {
            return {
                label: 'Payment Failed',
                containerClasses: 'bg-red-500/15 border-red-500/30',
                textClasses: 'text-red-600 dark:text-red-400',
            };
        }

        if (invoice.status === 'overdue') {
            return {
                label: 'Overdue',
                containerClasses: 'bg-red-500/15 border-red-500/30',
                textClasses: 'text-red-600 dark:text-red-400',
            };
        }

        return {
            label: 'Open',
            containerClasses: 'bg-amber-500/15 border-amber-500/30',
            textClasses: 'text-amber-600 dark:text-amber-400',
        };
    }, [invoice]);

    const handlePayNow = async () => {
        if (!invoiceId || !invoice) {
            return;
        }

        try {
            setIsOpeningPayment(true);
            const response = await fetch(`${PDF_API_BASE_URL}/api/create-payment-link`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    invoiceId,
                    amount: invoice.total,
                    invoiceNumber: invoice.invoiceNumber,
                    clientEmail: invoice.clientEmail || undefined,
                    description: `Payment for invoice ${invoice.invoiceNumber}`,
                }),
            });

            const result = await response.json() as PaymentLinkResponse;

            if (!response.ok || !result.url) {
                throw new Error(result.error || 'Unable to start checkout');
            }

            await Linking.openURL(result.url);
        } catch (paymentError) {
            setError((paymentError as Error).message);
        } finally {
            setIsOpeningPayment(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
                <View className="flex-1 items-center justify-center gap-4 px-6">
                    <ActivityIndicator size="large" color="#10b981"/>
                    <Text className="text-base text-slate-600 dark:text-slate-300">Loading invoice…</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (error || !invoice) {
        return (
            <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
                <View className="flex-1 items-center justify-center px-6">
                    <View className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
                        <View className="mb-6 items-center">
                            <View className="mb-4 rounded-full bg-red-100 p-4 dark:bg-red-500/10">
                                <Ionicons name="alert-circle-outline" size={36} color="#ef4444"/>
                            </View>
                            <Text className="text-2xl font-bold text-slate-900 dark:text-white">Invoice unavailable</Text>
                            <Text className="mt-3 text-center text-base text-slate-600 dark:text-slate-300">
                                {error || 'We could not find that invoice.'}
                            </Text>
                        </View>
                        <Pressable
                            onPress={fetchInvoice}
                            className="items-center rounded-2xl bg-emerald-500 px-5 py-4 active:opacity-80"
                        >
                            <Text className="text-base font-semibold text-white">Try Again</Text>
                        </Pressable>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-slate-50 dark:bg-slate-950">
            <ScrollView className="flex-1" contentContainerStyle={{padding: 20}}>
                <View className="mx-auto w-full max-w-3xl gap-6">
                    <View className="rounded-3xl bg-emerald-500 px-6 py-8 shadow-sm">
                        <View className="flex-row items-center gap-3">
                            <View className="rounded-2xl bg-white/15 p-3">
                                <Ionicons name="hammer-outline" size={28} color="#ffffff"/>
                            </View>
                            <View>
                                <Text className="text-3xl font-bold text-white">Hammer &amp; Clock</Text>
                                <Text className="mt-1 text-base text-emerald-50">Secure online invoice payment</Text>
                            </View>
                        </View>
                    </View>

                    <View className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
                        <View className="mb-6 flex-row items-start justify-between gap-4">
                            <View>
                                <Text className="text-sm font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                                    Invoice
                                </Text>
                                <Text className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                                    {invoice.invoiceNumber}
                                </Text>
                                <Text className="mt-2 text-base text-slate-600 dark:text-slate-300">
                                    {invoice.clientName}
                                </Text>
                            </View>
                            {statusBadge ? (
                                <View className={`rounded-full border px-4 py-2 ${statusBadge.containerClasses}`}>
                                    <Text className={`text-sm font-semibold uppercase ${statusBadge.textClasses}`}>{statusBadge.label}</Text>
                                </View>
                            ) : null}
                        </View>

                        <View className="mb-6 flex-row flex-wrap gap-4">
                            <View className="min-w-[140px] flex-1 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
                                <Text className="text-sm text-slate-500 dark:text-slate-400">Amount Due</Text>
                                <Text className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                                    {formatCurrency(invoice.total)}
                                </Text>
                            </View>
                            <View className="min-w-[140px] flex-1 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
                                <Text className="text-sm text-slate-500 dark:text-slate-400">Due Date</Text>
                                <Text className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                                    {formatDate(invoice.dueDate)}
                                </Text>
                            </View>
                            <View className="min-w-[140px] flex-1 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
                                <Text className="text-sm text-slate-500 dark:text-slate-400">Issued</Text>
                                <Text className="mt-2 text-lg font-semibold text-slate-900 dark:text-white">
                                    {formatDate(invoice.invoiceDate)}
                                </Text>
                            </View>
                        </View>

                        {invoice.items && invoice.items.length > 0 ? (
                            <View className="mb-6">
                                <Text className="mb-3 text-lg font-semibold text-slate-900 dark:text-white">Line Items</Text>
                                <View className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
                                    {invoice.items.map((item, index) => {
                                        const quantity = typeof item.quantity === 'number' ? item.quantity : 1;
                                        const total = typeof item.total === 'number' ? item.total : 0;
                                        const unitPrice = typeof item.unit_price === 'number' ? item.unit_price : null;

                                        return (
                                            <View
                                                key={`${item.description}-${index}`}
                                                className="flex-row items-start justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 last:border-b-0 dark:border-slate-800 dark:bg-slate-900"
                                            >
                                                <View className="flex-1">
                                                    <Text className="text-base font-medium text-slate-900 dark:text-white">
                                                        {item.description}
                                                    </Text>
                                                    <Text className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                                        Qty {quantity.toFixed(2)}
                                                        {unitPrice !== null ? ` • ${formatCurrency(unitPrice)} each` : ''}
                                                    </Text>
                                                </View>
                                                <Text className="text-base font-semibold text-slate-900 dark:text-white">
                                                    {formatCurrency(total)}
                                                </Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            </View>
                        ) : null}

                        <View className="rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
                            <View className="flex-row justify-between">
                                <Text className="text-base text-slate-600 dark:text-slate-300">Subtotal</Text>
                                <Text className="text-base font-medium text-slate-900 dark:text-white">
                                    {formatCurrency(invoice.subtotal ?? invoice.total)}
                                </Text>
                            </View>
                            {invoice.taxPercent && invoice.taxPercent > 0 ? (
                                <View className="mt-2 flex-row justify-between">
                                    <Text className="text-base text-slate-600 dark:text-slate-300">Tax</Text>
                                    <Text className="text-base font-medium text-slate-900 dark:text-white">
                                        {invoice.taxPercent}%
                                    </Text>
                                </View>
                            ) : null}
                            <View className="mt-3 flex-row justify-between border-t border-slate-200 pt-3 dark:border-slate-700">
                                <Text className="text-lg font-semibold text-slate-900 dark:text-white">Total Due</Text>
                                <Text className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                                    {formatCurrency(invoice.total)}
                                </Text>
                            </View>
                        </View>

                        {invoice.paymentStatus === 'succeeded' ? (
                            <View className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                                <Text className="text-base font-semibold text-emerald-700 dark:text-emerald-300">
                                    ✅ This invoice has been paid
                                </Text>
                            </View>
                        ) : invoice.paymentStatus === 'refunded' ? (
                            <View className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 dark:border-slate-700 dark:bg-slate-800">
                                <Text className="text-base font-semibold text-slate-700 dark:text-slate-300">
                                    ↩ A refund has been issued for this invoice
                                </Text>
                            </View>
                        ) : (
                            <View className="mt-6 gap-3">
                                {invoice.paymentStatus === 'failed' ? (
                                    <View className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 dark:border-red-500/30 dark:bg-red-500/10">
                                        <Text className="text-sm font-semibold text-red-700 dark:text-red-400">
                                            ⚠️ Your previous payment attempt was not successful.
                                        </Text>
                                        <Text className="mt-1 text-sm text-red-600 dark:text-red-300">
                                            Please try again below or contact the business if the issue persists.
                                        </Text>
                                    </View>
                                ) : null}
                                <Pressable
                                    onPress={handlePayNow}
                                    disabled={isOpeningPayment}
                                    className="items-center rounded-2xl bg-emerald-500 px-5 py-4 active:opacity-80 disabled:opacity-60"
                                >
                                    {isOpeningPayment ? (
                                        <ActivityIndicator color="#ffffff"/>
                                    ) : (
                                        <Text className="text-lg font-semibold text-white">
                                            {invoice.paymentStatus === 'failed' ? 'Retry Payment' : 'Pay Now'}
                                        </Text>
                                    )}
                                </Pressable>
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

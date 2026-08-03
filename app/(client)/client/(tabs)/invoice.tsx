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

import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View,} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';
import {InvoiceItem, useInvoice} from '@/hooks/useInvoice';
import {useInvoiceSelection} from '@/hooks/useInvoiceSelection';
import {useClient} from '@/hooks/useClient';
import {useUser} from '@/hooks/useUser';
import {useAuth} from '@clerk/clerk-expo';
import {
    downloadInvoicePDF,
    generateInvoiceNumber,
    generateInvoicePDF,
    InvoiceFormat,
    InvoiceGenerationOptions,
    printInvoice,
    sendInvoiceEmail,
} from '@/lib/invoiceGenerator';
import {useSnackbar} from '@/lib/SnackbarContext';
import {useColorScheme} from '@/components/useColorScheme';
import {formatDateDisplay} from '@/lib/dateUtils';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {InvoiceInsert} from '@/lib/types';
import {calculateResolvedTaxSummary, calculateTaxAmount, formatTaxPercent, parseNumericValue, sanitizeTaxRateInput} from '@/lib/taxUtils';

const APP_BASE_URL = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:8081';

export default function InvoiceTab() {
    const {id: clientId} = useLocalSearchParams<{ id: string }>();
    const {userId} = useAuth();
    const {showSnackbar} = useSnackbar();
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';


    // Data fetching hooks
    const {client, isReady: clientReady, fetchClientById} = useClient();
    const {user, isReady: userReady, fetchUser} = useUser();
    const {client: supabase, isReady: supabaseReady} = useSupabaseClient();
    const {workLogs, materialItems, loading, fetchInvoiceData, getInvoiceItems} =
        useInvoice();
    const {selectedWorkLogIds, selectedMaterialIds, toggleWorkLog, toggleMaterial} =
        useInvoiceSelection();

    // Helper function to get local date in YYYY-MM-DD format
    const getLocalDateString = (date: Date): string => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Local state
    const [startDate, setStartDate] = useState(
        getLocalDateString(new Date(new Date().setMonth(new Date().getMonth() - 1)))
    );
    const [endDate, setEndDate] = useState(getLocalDateString(new Date()));
    const [dueDate, setDueDate] = useState(
        getLocalDateString(new Date(new Date().setMonth(new Date().getMonth() + 1)))
    );
    const [selectedFormat, setSelectedFormat] = useState<InvoiceFormat>('format-b');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectAllWorkLogs, setSelectAllWorkLogs] = useState(true);
    const [selectAllMaterials, setSelectAllMaterials] = useState(true);
    const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);
    const [showDueDatePicker, setShowDueDatePicker] = useState(false);
    const [taxPercent, setTaxPercent] = useState('0.00');
    const [isTaxManuallyEdited, setIsTaxManuallyEdited] = useState(false);
    const [materialPartialPayments, setMaterialPartialPayments] = useState<{ [key: string]: number }>({});

    // Fetch client data when client ID changes
    useEffect(() => {
        if (!clientReady || !clientId) return;
        fetchClientById(clientId);
    }, [clientId, clientReady, fetchClientById]);

    // Fetch user data when userId changes
    useEffect(() => {
        if (!userReady || !userId) return;
        fetchUser(userId);
    }, [userId, userReady, fetchUser]);

    // Fetch invoice data when dates change
    useEffect(() => {
        if (!clientReady || !clientId) return;
        fetchInvoiceData(clientId, startDate, endDate);
    }, [startDate, endDate, clientId, clientReady, fetchInvoiceData]);

    // Compute invoice items with client-specific pricing
    useEffect(() => {
        const computeItems = async () => {
            const items = await getInvoiceItems(workLogs, materialItems, clientId);
            setInvoiceItems(items);
        };
        computeItems();
    }, [workLogs, materialItems, clientId, getInvoiceItems]);

    // Auto-select all items when data is loaded
    useEffect(() => {
        if (selectAllWorkLogs && workLogs.length > 0) {
            const allIds = workLogs.map((log) => log.id);
            allIds.forEach((id) => {
                if (!selectedWorkLogIds.has(id)) {
                    toggleWorkLog(id);
                }
            });
        }
    }, [workLogs, selectAllWorkLogs]);

    useEffect(() => {
        if (selectAllMaterials && materialItems.length > 0) {
            const allIds = materialItems.map((item) => item.id);
            allIds.forEach((id) => {
                if (!selectedMaterialIds.has(id)) {
                    toggleMaterial(id);
                }
            });
        }
    }, [materialItems, selectAllMaterials]);

    const selectedItems = invoiceItems.filter(
        (item) =>
            (item.type === 'work' && selectedWorkLogIds.has(item.id)) ||
            (item.type === 'material' && selectedMaterialIds.has(item.id))
    );
    const selectedSubtotal = selectedItems.reduce((sum, item) => sum + item.total, 0);
    const defaultTaxSummary = calculateResolvedTaxSummary(selectedItems);
    const currentTaxPercent = isTaxManuallyEdited
        ? parseNumericValue(taxPercent) ?? 0
        : defaultTaxSummary.effectiveTaxPercent;
    const selectedTaxAmount = isTaxManuallyEdited
        ? calculateTaxAmount(selectedSubtotal, currentTaxPercent)
        : defaultTaxSummary.taxAmount;

    useEffect(() => {
        if (!isTaxManuallyEdited) {
            setTaxPercent(formatTaxPercent(defaultTaxSummary.effectiveTaxPercent));
        }
    }, [defaultTaxSummary.effectiveTaxPercent, isTaxManuallyEdited]);

    const handleGenerateInvoice = async (actionType: 'download' | 'print' | 'send') => {
        try {
            if (!client || !user || !clientId) {
                showSnackbar('Missing client or user data', 'error');
                return;
            }

            if (selectedWorkLogIds.size === 0 && selectedMaterialIds.size === 0) {
                showSnackbar('Please select at least one item to include in the invoice', 'error');
                return;
            }

            if (actionType === 'send' && !client.email) {
                showSnackbar('Client has no email address on file', 'error');
                return;
            }

            setIsGenerating(true);

            // Filter selected items from precomputed invoice items
            const subtotal = selectedSubtotal;
            const taxAmount = selectedTaxAmount;
            const workLogPartialPayments: Record<string, number> = {};
            workLogs.forEach((log) => {
                if (selectedWorkLogIds.has(log.id) && log.paid_amount != null && log.paid_amount > 0) {
                    workLogPartialPayments[log.id] = log.paid_amount;
                }
            });
            const totalWorkLogDeposits = Object.values(workLogPartialPayments).reduce((sum, v) => sum + v, 0);
            const total = Math.max(0, subtotal + taxAmount - totalWorkLogDeposits);

            // Generate invoice metadata
            const invoiceNumber = generateInvoiceNumber(client.last_name + client.first_name, endDate);
            const baseInvoiceOptions: InvoiceGenerationOptions = {
                client,
                user,
                items: selectedItems,
                subtotal,
                taxPercent: currentTaxPercent,
                taxAmount,
                total,
                invoiceNumber,
                invoiceDate: endDate,
                dueDate: dueDate,
                format: selectedFormat,
                materialPartialPayments: Object.keys(materialPartialPayments).length > 0 ? materialPartialPayments : undefined,
                workLogPartialPayments: Object.keys(workLogPartialPayments).length > 0 ? workLogPartialPayments : undefined,
            };

            let invoiceOptions = baseInvoiceOptions;

            if (supabaseReady && userId) {
                const invoiceRecord: InvoiceInsert = {
                    client_id: client.id,
                    clerk_id: userId,
                    invoice_number: invoiceNumber,
                    invoice_date: endDate,
                    due_date: dueDate,
                    total,
                    status: 'sent',
                    payload: baseInvoiceOptions as unknown as InvoiceInsert['payload'],
                };

                try {
                    const {data: savedInvoice, error: saveError} = await supabase
                        .from('invoices')
                        .insert([invoiceRecord])
                        .select('id')
                        .single();

                    if (saveError) {
                        throw saveError;
                    }

                    if (savedInvoice?.id) {
                        const customerPortalUrl = `${APP_BASE_URL}/pay/${savedInvoice.id}`;
                        invoiceOptions = {
                            ...baseInvoiceOptions,
                            customerPortalUrl,
                            includeQrCode: true,
                        };

                        const {error: updatePayloadError} = await supabase
                            .from('invoices')
                            .update({
                                payload: invoiceOptions as unknown as InvoiceInsert['payload'],
                            })
                            .eq('id', savedInvoice.id);

                        if (updatePayloadError) {
                            console.warn('Failed to update invoice payload with portal URL:', updatePayloadError);
                        }
                    }
                } catch (saveError) {
                    console.warn('Failed to save invoice before PDF generation. Continuing without portal URL:', saveError);
                }
            }

            // Perform action
            if (actionType === 'send') {
                const recipientEmail = client.email;
                if (!recipientEmail) {
                    showSnackbar('Client has no email address on file', 'error');
                    return;
                }
                const senderName = `${user.first_name} ${user.last_name}`.trim();
                const result = await sendInvoiceEmail({
                    invoiceOptions,
                    recipientEmail,
                    invoiceNumber,
                    senderName,
                });
                showSnackbar(
                    result === 'sent'
                        ? `Invoice sent to ${recipientEmail}`
                        : `Invoice ready to share with ${recipientEmail}`,
                    'success'
                );
            } else {
                const pdfBlob = await generateInvoicePDF(invoiceOptions);

                if (actionType === 'download') {
                    await downloadInvoicePDF(
                        pdfBlob,
                        invoiceNumber
                    );
                    showSnackbar('Invoice downloaded successfully', 'success');
                } else if (actionType === 'print') {
                    await printInvoice(pdfBlob);
                }
            }

        } catch (error) {
            console.error('Invoice generation error:', error);
            showSnackbar(`Failed to complete invoice action: ${(error as Error).message}`, 'error');
        } finally {
            setIsGenerating(false);
        }
    };

    if (!clientReady || !userReady) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark items-center justify-center">
                <ActivityIndicator size="large"/>
            </SafeAreaView>
        );
    }

    const workLogPartialPayments: Record<string, number> = {};
    workLogs.forEach((log) => {
        if (selectedWorkLogIds.has(log.id) && log.paid_amount != null && log.paid_amount > 0) {
            workLogPartialPayments[log.id] = log.paid_amount;
        }
    });
    const totalWorkLogDeposits = Object.values(workLogPartialPayments).reduce((sum, v) => sum + v, 0);
    const selectedTotal = Math.max(0, selectedSubtotal + selectedTaxAmount - totalWorkLogDeposits);


    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <ScrollView className="flex-1" contentContainerStyle={{paddingBottom: 20}}>
                {/* Date Range Selection */}
                <View className="p-4">
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                        Invoice Period
                    </Text>
                    <View className="flex-row gap-3 mb-6">
                        {/* Start Date Picker */}
                        <Pressable
                            onPress={() => setShowStartDatePicker(true)}
                            className="flex-1 bg-card dark:bg-card-dark rounded-lg p-4 border border-border dark:border-border-dark active:opacity-70"
                        >
                            <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-2">
                                Start Date
                            </Text>
                            <View className="flex-row items-center justify-between">
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {formatDateDisplay(startDate)}
                                </Text>
                                <Ionicons
                                    name="calendar"
                                    size={20}
                                    color="#059669"
                                />
                            </View>
                        </Pressable>

                        {/* End Date Picker */}
                        <Pressable
                            onPress={() => setShowEndDatePicker(true)}
                            className="flex-1 bg-card dark:bg-card-dark rounded-lg p-4 border border-border dark:border-border-dark active:opacity-70"
                        >
                            <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-2">
                                End Date
                            </Text>
                            <View className="flex-row items-center justify-between">
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {formatDateDisplay(endDate)}
                                </Text>
                                <Ionicons
                                    name="calendar"
                                    size={20}
                                    color="#059669"
                                />
                            </View>
                        </Pressable>

                        {/* Due Date Picker */}
                        <Pressable
                            onPress={() => setShowDueDatePicker(true)}
                            className="flex-1 bg-card dark:bg-card-dark rounded-lg p-4 border border-border dark:border-border-dark active:opacity-70"
                        >
                            <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-2">
                                Due Date
                            </Text>
                            <View className="flex-row items-center justify-between">
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {formatDateDisplay(dueDate)}
                                </Text>
                                <Ionicons
                                    name="calendar"
                                    size={20}
                                    color="#059669"
                                />
                            </View>
                        </Pressable>
                    </View>

                    {/* Start Date Picker Modal */}
                    <Modal
                        visible={showStartDatePicker}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowStartDatePicker(false)}
                    >
                        <Pressable
                            onPress={() => setShowStartDatePicker(false)}
                            className="flex-1 bg-black/50 items-center justify-center"
                            style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                        >
                            <Pressable
                                onPress={(e) => e.stopPropagation()}
                                className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                                style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                            >
                                <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                                    Select Start Date
                                </Text>
                                <Calendar
                                    current={startDate}
                                    onDayPress={(day) => {
                                        setStartDate(day.dateString);
                                        setShowStartDatePicker(false);
                                    }}
                                    markedDates={{
                                        [startDate]: {
                                            selected: true,
                                            selectedColor: '#059669',
                                            selectedTextColor: '#ffffff',
                                        }
                                    }}
                                    theme={isDark ? {
                                        backgroundColor: '#1e293b',
                                        calendarBackground: '#1e293b',
                                        textSectionTitleColor: '#f1f5f9',
                                        textSectionTitleDisabledColor: '#64748b',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#f1f5f9',
                                        textDisabledColor: '#64748b',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#64748b',
                                        monthTextColor: '#f1f5f9',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    } : {
                                        backgroundColor: '#ffffff',
                                        calendarBackground: '#ffffff',
                                        textSectionTitleColor: '#0f172a',
                                        textSectionTitleDisabledColor: '#d1d5db',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#0f172a',
                                        textDisabledColor: '#d1d5db',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#d1d5db',
                                        monthTextColor: '#0f172a',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    }}
                                />
                                <Pressable
                                    onPress={() => setShowStartDatePicker(false)}
                                    className="mt-4 bg-primary rounded-lg p-3 items-center"
                                >
                                    <Text className="text-white font-semibold">Done</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>

                    {/* End Date Picker Modal */}
                    <Modal
                        visible={showEndDatePicker}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowEndDatePicker(false)}
                    >
                        <Pressable
                            onPress={() => setShowEndDatePicker(false)}
                            className="flex-1 bg-black/50 items-center justify-center"
                            style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                        >
                            <Pressable
                                onPress={(e) => e.stopPropagation()}
                                className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                                style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                            >
                                <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                                    Select End Date
                                </Text>
                                <Calendar
                                    current={endDate}
                                    onDayPress={(day) => {
                                        setEndDate(day.dateString);
                                        setShowEndDatePicker(false);
                                    }}
                                    markedDates={{
                                        [endDate]: {
                                            selected: true,
                                            selectedColor: '#059669',
                                            selectedTextColor: '#ffffff',
                                        }
                                    }}
                                    theme={isDark ? {
                                        backgroundColor: '#1e293b',
                                        calendarBackground: '#1e293b',
                                        textSectionTitleColor: '#f1f5f9',
                                        textSectionTitleDisabledColor: '#64748b',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#f1f5f9',
                                        textDisabledColor: '#64748b',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#64748b',
                                        monthTextColor: '#f1f5f9',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    } : {
                                        backgroundColor: '#ffffff',
                                        calendarBackground: '#ffffff',
                                        textSectionTitleColor: '#0f172a',
                                        textSectionTitleDisabledColor: '#d1d5db',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#0f172a',
                                        textDisabledColor: '#d1d5db',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#d1d5db',
                                        monthTextColor: '#0f172a',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    }}
                                />
                                <Pressable
                                    onPress={() => setShowEndDatePicker(false)}
                                    className="mt-4 bg-primary rounded-lg p-3 items-center"
                                >
                                    <Text className="text-white font-semibold">Done</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>

                    {/* Due Date Picker Modal */}
                    <Modal
                        visible={showDueDatePicker}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowDueDatePicker(false)}
                    >
                        <Pressable
                            onPress={() => setShowDueDatePicker(false)}
                            className="flex-1 bg-black/50 items-center justify-center"
                            style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                        >
                            <Pressable
                                onPress={(e) => e.stopPropagation()}
                                className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                                style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                            >
                                <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                                    Select Due Date
                                </Text>
                                <Calendar
                                    current={dueDate}
                                    onDayPress={(day) => {
                                        setDueDate(day.dateString);
                                        setShowDueDatePicker(false);
                                    }}
                                    markedDates={{
                                        [dueDate]: {
                                            selected: true,
                                            selectedColor: '#059669',
                                            selectedTextColor: '#ffffff',
                                        }
                                    }}
                                    theme={isDark ? {
                                        backgroundColor: '#1e293b',
                                        calendarBackground: '#1e293b',
                                        textSectionTitleColor: '#f1f5f9',
                                        textSectionTitleDisabledColor: '#64748b',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#f1f5f9',
                                        textDisabledColor: '#64748b',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#64748b',
                                        monthTextColor: '#f1f5f9',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    } : {
                                        backgroundColor: '#ffffff',
                                        calendarBackground: '#ffffff',
                                        textSectionTitleColor: '#0f172a',
                                        textSectionTitleDisabledColor: '#d1d5db',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#0f172a',
                                        textDisabledColor: '#d1d5db',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#d1d5db',
                                        monthTextColor: '#0f172a',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    }}
                                />
                                <Pressable
                                    onPress={() => setShowDueDatePicker(false)}
                                    className="mt-4 bg-primary rounded-lg p-3 items-center"
                                >
                                    <Text className="text-white font-semibold">Done</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>

                    {/* Format Selection */}
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                        Invoice Format
                    </Text>
                    <View className="flex-row gap-4 mb-6">
                        {/* Classic Format - Format A */}
                        <Pressable
                            onPress={() => setSelectedFormat('format-a')}
                            className={`flex-1 rounded-lg overflow-hidden border-2 active:opacity-70 ${
                                selectedFormat === 'format-a'
                                    ? 'border-primary'
                                    : 'border-border dark:border-border-dark'
                            }`}
                        >
                            {/* Header with selection */}
                            <View
                                className="bg-card dark:bg-card-dark p-3 border-b border-border dark:border-border-dark flex-row items-center">
                                <View
                                    className={`w-5 h-5 rounded border-2 mr-3 ${
                                        selectedFormat === 'format-a'
                                            ? 'bg-primary border-primary'
                                            : 'border-gray-300'
                                    }`}
                                />
                                <View className="flex-1">
                                    <Text className="font-semibold text-foreground dark:text-foreground-dark text-sm">
                                        Classic
                                    </Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark">
                                        Simple, clean layout
                                    </Text>
                                </View>
                            </View>

                            {/* Realistic Invoice Preview - Format A */}
                            <View className="bg-white dark:bg-gray-900 p-2 aspect-[4/5]">
                                {/* Header: Company name on left, INVOICE on right */}
                                <View
                                    className="mb-2 pb-2 border-b border-gray-300 dark:border-gray-600 flex-row justify-between items-start">
                                    <Text className="text-xs font-bold text-foreground dark:text-foreground-dark">
                                        Your Company
                                    </Text>
                                    <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                                        INVOICE
                                    </Text>
                                </View>

                                {/* Invoice #, Date, Due - Right aligned */}
                                <View className="mb-2 text-xs">
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Invoice #: INV-001
                                    </Text>
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Date: March 12, 2026
                                    </Text>
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Due: April 11, 2026
                                    </Text>
                                </View>

                                {/* Bill To (left) and Contact (right) */}
                                <View className="mb-2 pb-2 border-b border-gray-300 dark:border-gray-600 flex-row">
                                    <View className="flex-1">
                                        <Text
                                            className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            BILL TO:
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark leading-tight">
                                            Client Name{'\n'}123 Street
                                        </Text>
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            CONTACT:
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark leading-tight">
                                            client@email.com
                                        </Text>
                                    </View>
                                </View>

                                {/* Items Table */}
                                <View className="mb-1 text-xs">
                                    {/* Header with green background */}
                                    <View className="flex-row bg-green-500 mb-0.5 py-1 px-1">
                                        <Text className="flex-1 font-semibold text-black text-xs">
                                            Description
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-14 text-right">
                                            Amount
                                        </Text>
                                    </View>

                                    {/* Sample Items */}
                                    <View
                                        className="flex-row py-0.5 px-1 border-b border-gray-300 dark:border-gray-600">
                                        <Text className="flex-1 text-muted dark:text-muted-dark text-xs">
                                            Work Entry 1
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark text-xs w-14 text-right">
                                            $100.00
                                        </Text>
                                    </View>
                                    <View
                                        className="flex-row py-0.5 px-1 border-b border-gray-300 dark:border-gray-600">
                                        <Text className="flex-1 text-muted dark:text-muted-dark text-xs">
                                            Material Item
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark text-xs w-14 text-right">
                                            $50.00
                                        </Text>
                                    </View>
                                </View>

                                {/* Totals Section - Right aligned */}
                                <View className="pt-1 border-t-2 border-gray-400 dark:border-gray-500 text-xs">
                                    <View className="flex-row justify-between">
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                        </Text>
                                        <View className="gap-1">
                                            <View className="flex-row gap-3">
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark">
                                                    Subtotal:
                                                </Text>
                                                <Text className="text-muted dark:text-muted-dark w-12 text-right">
                                                    $150.00
                                                </Text>
                                            </View>
                                            <View className="flex-row gap-3 justify-between">
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark">
                                                    Tax (5%):
                                                </Text>
                                                <Text className="text-muted dark:text-muted-dark w-12 text-right">
                                                    $7.50
                                                </Text>
                                            </View>
                                            <View
                                                className="flex-row justify-between gap-1 pt-0.5 dark:border-gray-600 text-xs">
                                                <Text></Text>
                                                <View className="flex-row gap-2 justify-end">
                                                    <Text
                                                        className="font-bold text-foreground dark:text-foreground-dark">
                                                        TOTAL:
                                                    </Text>
                                                    <Text className="font-bold text-primary w-12 text-right">
                                                        $157.50
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        </Pressable>

                        {/* Professional Format - Format B */}
                        <Pressable
                            onPress={() => setSelectedFormat('format-b')}
                            className={`flex-1 rounded-lg overflow-hidden border-2 active:opacity-70 ${
                                selectedFormat === 'format-b'
                                    ? 'border-primary'
                                    : 'border-border dark:border-border-dark'
                            }`}
                        >
                            {/* Header with selection */}
                            <View
                                className="bg-card dark:bg-card-dark p-3 border-b border-border dark:border-border-dark flex-row items-center">
                                <View
                                    className={`w-5 h-5 rounded border-2 mr-3 ${
                                        selectedFormat === 'format-b'
                                            ? 'bg-primary border-primary'
                                            : 'border-gray-300'
                                    }`}
                                />
                                <View className="flex-1">
                                    <Text className="font-semibold text-foreground dark:text-foreground-dark text-sm">
                                        Professional
                                    </Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark">
                                        Separated Labor & Materials
                                    </Text>
                                </View>
                            </View>

                            {/* Realistic Invoice Preview - Format B */}
                            <View className="bg-white dark:bg-gray-900 p-2 aspect-[4/5]">
                                {/* Header: Company name on left, INVOICE on right */}
                                <View
                                    className="mb-2 pb-2 border-b border-gray-300 dark:border-gray-600 flex-row justify-between items-start">
                                    <Text className="text-xs font-bold text-foreground dark:text-foreground-dark">
                                        Your Company
                                    </Text>
                                    <Text className="text-base font-bold text-foreground dark:text-foreground-dark">
                                        INVOICE
                                    </Text>
                                </View>

                                {/* Invoice #, Date, Due - Right aligned */}
                                <View className="mb-2 text-xs">
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Invoice #: INV-001
                                    </Text>
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Date: March 12, 2026
                                    </Text>
                                    <Text className="text-muted dark:text-muted-dark text-right">
                                        Due: April 11, 2026
                                    </Text>
                                </View>

                                {/* Bill To (left) and Contact (right) */}
                                <View className="mb-2 pb-2 border-b border-gray-300 dark:border-gray-600 flex-row">
                                    <View className="flex-1">
                                        <Text
                                            className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            BILL TO:
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark leading-tight">
                                            Client Name{'\n'}123 Street
                                        </Text>
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            CONTACT:
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark leading-tight">
                                            client@email.com
                                        </Text>
                                    </View>
                                </View>

                                {/* LABOR Section */}
                                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    LABOR
                                </Text>
                                <View className="mb-1 text-xs">
                                    {/* Header with green background */}
                                    <View className="flex-row bg-green-500 py-0.5 px-1 text-xs">
                                        <Text className="flex-1 font-semibold text-black text-xs">
                                            Description
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-10 text-right">
                                            Qty
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-32 text-right ml-1">
                                            Price
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-32 text-right ml-1 px-2">
                                            Total
                                        </Text>
                                    </View>

                                    {/* Sample Work Item */}
                                    <View
                                        className="flex-row py-0.5 px-1 border-b border-gray-300 dark:border-gray-600 text-xs">
                                        <Text className="flex-1 text-muted dark:text-muted-dark">
                                            Work
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-10 text-right">
                                            1
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-32 text-right ml-1">
                                            $100.00
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-32 text-right ml-1">
                                            $100.00
                                        </Text>
                                    </View>
                                </View>

                                {/* Totals Section - Right aligned */}
                                <View className="pt-1 border-t-2 border-gray-400 dark:border-gray-500 text-xs">
                                    <View className="flex-row justify-between">
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                        </Text>
                                        <View className="gap-1">
                                            <View className="flex-row gap-3">
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark">
                                                    Subtotal:
                                                </Text>
                                                <Text className="text-muted dark:text-muted-dark w-12 text-right">
                                                    $100.00
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>

                                {/* MATERIALS Section */}
                                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    MATERIALS
                                </Text>
                                <View className="text-xs">
                                    {/* Header */}
                                    <View className="flex-row bg-green-500 py-0.5 px-1 text-xs">
                                        <Text className="flex-1 font-semibold text-black text-xs">
                                            Description
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-10 text-right">
                                            Qty
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-32 text-right ml-1">
                                            Price
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-32 text-right ml-1 px-2">
                                            Total
                                        </Text>
                                    </View>

                                    {/* Sample Material Item */}
                                    <View
                                        className="flex-row py-0.5 px-1 border-b border-gray-300 dark:border-gray-600 text-xs">
                                        <Text className="flex-1 text-muted dark:text-muted-dark">
                                            Material
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-10 text-right">
                                            2
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-32 text-right ml-1">
                                            $25.00
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-32 text-right ml-1">
                                            $50.00
                                        </Text>
                                    </View>
                                </View>

                                {/* Totals Section - Right aligned */}
                                <View className="pt-1 border-t-2 border-gray-400 dark:border-gray-500 text-xs">
                                    <View className="flex-row justify-between">
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                        </Text>
                                        <View className="gap-1">
                                            <View className="flex-row gap-3">
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark">
                                                    Subtotal:
                                                </Text>
                                                <Text className="text-muted dark:text-muted-dark w-12 text-right">
                                                    $150.00
                                                </Text>
                                            </View>
                                            <View className="flex-row gap-3 justify-between">
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark">
                                                    Tax (5%):
                                                </Text>
                                                <Text className="text-muted dark:text-muted-dark w-12 text-right">
                                                    $7.50
                                                </Text>
                                            </View>
                                            <View
                                                className="flex-row justify-between gap-1 pt-0.5 dark:border-gray-600 text-xs">
                                                <Text></Text>
                                                <View className="flex-row gap-2 justify-end">
                                                    <Text
                                                        className="font-bold text-foreground dark:text-foreground-dark">
                                                        TOTAL:
                                                    </Text>
                                                    <Text className="font-bold text-primary w-12 text-right">
                                                        $157.50
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        </Pressable>
                    </View>

                    {/* Work Logs Section */}
                    {workLogs.length > 0 && (
                        <>
                            <View className="flex-row items-center justify-between mb-4">
                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                    Work Entries
                                </Text>
                                <Pressable
                                    onPress={() => setSelectAllWorkLogs(!selectAllWorkLogs)}
                                    className="flex-row items-center"
                                >
                                    <Text className="text-xs text-primary mr-2">
                                        {selectAllWorkLogs ? 'Deselect All' : 'Select All'}
                                    </Text>
                                </Pressable>
                            </View>
                            <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                                {workLogs.map((log) => {
                                    // Find the corresponding invoice item to get the correct pricing
                                    const invoiceItem = invoiceItems.find((item) => item.id === log.id && item.type === 'work');
                                    const total = invoiceItem?.total || 0;
                                    const unitPrice = invoiceItem?.unit_price || 0;
                                    const paymentType = log.job_type?.payment_type;
                                    const quantity = invoiceItem?.quantity || 0;

                                    return (
                                        <Pressable
                                            key={log.id}
                                            onPress={() => toggleWorkLog(log.id)}
                                            className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                        >
                                            <View
                                                className={`w-5 h-5 rounded border-2 mr-3 ${
                                                    selectedWorkLogIds.has(log.id)
                                                        ? 'bg-primary border-primary'
                                                        : 'border-gray-300'
                                                }`}
                                            />
                                            <Text
                                                className="flex-1 font-semibold text-foreground dark:text-foreground-dark">
                                                {log.job_type?.name || 'Unknown Job'} ({formatDateDisplay(log.work_date)})
                                            </Text>
                                            <View className="flex-row items-center">
                                                <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                    {paymentType === 'hourly' ? quantity.toFixed(1) + ' hrs' : 'one-time'}&nbsp;x&nbsp;
                                                </Text>
                                                <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                    ${unitPrice.toFixed(2)}&nbsp;=&nbsp;
                                                </Text>
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark text-right">
                                                    ${total.toFixed(2)}
                                                </Text>
                                            </View>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </>
                    )}

                    {/* Material Items & Partial Payments Container */}
                    {materialItems.length > 0 && (
                        <View className="flex-row gap-4 mb-4 items-stretch">
                            {/* Material Items Section */}
                            <View className="flex-1">
                                <View className="flex-row items-center justify-between mb-4">
                                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                        Material Items
                                    </Text>
                                    <Pressable
                                        onPress={() => setSelectAllMaterials(!selectAllMaterials)}
                                        className="flex-row items-center"
                                    >
                                        <Text className="text-xs text-primary mr-2">
                                            {selectAllMaterials ? 'Deselect All' : 'Select All'}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="bg-card dark:bg-card-dark rounded-lg p-4 flex-1 flex-col">
                                    <View className="flex-1">
                                        {materialItems.map((item) => (
                                            <Pressable
                                                key={item.id}
                                                onPress={() => toggleMaterial(item.id)}
                                                className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                            >
                                                <View
                                                    className={`w-5 h-5 rounded border-2 mr-3 ${
                                                        selectedMaterialIds.has(item.id)
                                                            ? 'bg-primary border-primary'
                                                            : 'border-gray-300'
                                                    }`}
                                                />
                                                <Text
                                                    className="flex-1 font-semibold text-foreground dark:text-foreground-dark">
                                                    {item.item_name}
                                                </Text>
                                                <View className="flex-row items-center">
                                                    <Text
                                                        className="text-xs text-muted dark:text-muted-dark text-right">
                                                        {item.quantity}&nbsp;x&nbsp;
                                                    </Text>
                                                    <Text
                                                        className="text-xs text-muted dark:text-muted-dark text-right">
                                                        ${item.unit_price.toFixed(2)}&nbsp;=&nbsp;
                                                    </Text>
                                                    <Text
                                                        className="font-semibold text-foreground dark:text-foreground-dark text-right">
                                                        ${(item.quantity * item.unit_price).toFixed(2)}
                                                    </Text>
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                    {materialItems.length > 0 && (
                                        <View className="mt-3 pt-3 border-t border-border dark:border-border-dark">
                                            <View className="flex-row justify-between items-center">
                                                <Text
                                                    className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                                                    Total:
                                                </Text>
                                                <Text className="text-sm font-bold text-primary">
                                                    ${materialItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0).toFixed(2)}
                                                </Text>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            </View>

                            {/* Material Partial Payments */}
                            <View className="flex-1">
                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                                    Partial Payments&nbsp;
                                    <Text
                                        className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-3">
                                        (Optional)
                                    </Text>
                                </Text>
                                <View className="bg-card dark:bg-card-dark rounded-lg p-4 flex-1">
                                    <Text className="text-xs text-muted dark:text-muted-dark mb-3">
                                        Enter amount due for each item. Leave blank for full amount.
                                    </Text>
                                    {materialItems
                                        .filter((item) => selectedMaterialIds.has(item.id))
                                        .map((item) => (
                                            <View key={item.id}
                                                  className="mb-3 pb-3 border-b border-border dark:border-border-dark last:border-b-0">
                                                <View className="flex-row justify-between items-center mb-2">
                                                    <Text
                                                        className="flex-1 font-semibold text-foreground dark:text-foreground-dark text-sm">
                                                        {item.item_name}
                                                    </Text>
                                                    <Text className="text-xs text-muted dark:text-muted-dark">
                                                        Total: ${(item.quantity * item.unit_price).toFixed(2)}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center gap-2">
                                                    <Text className="text-xs text-muted dark:text-muted-dark min-w-fit">Due:
                                                        $</Text>
                                                    <TextInput
                                                        value={materialPartialPayments[item.id]?.toString() || ''}
                                                        onChangeText={(text) => {
                                                            const cleaned = text.replace(/[^0-9.]/g, '');
                                                            const parts = cleaned.split('.');
                                                            if (parts.length <= 2) {
                                                                const formatted = parts.length === 2
                                                                    ? parts[0] + '.' + parts[1].substring(0, 2)
                                                                    : parts[0];
                                                                let amount = formatted === '' ? 0 : parseFloat(formatted);
                                                                const itemTotal = item.quantity * item.unit_price;
                                                                // Prevent amount from exceeding the total
                                                                if (amount > itemTotal) {
                                                                    amount = itemTotal;
                                                                }
                                                                setMaterialPartialPayments({
                                                                    ...materialPartialPayments,
                                                                    [item.id]: amount,
                                                                });
                                                            }
                                                        }}
                                                        placeholder="0.00"
                                                        keyboardType="decimal-pad"
                                                        className="flex-1 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded border border-border dark:border-border-dark px-2 py-1 text-sm"
                                                    />
                                                    <Pressable
                                                        onPress={() => {
                                                            const newPayments = {...materialPartialPayments};
                                                            delete newPayments[item.id];
                                                            setMaterialPartialPayments(newPayments);
                                                        }}
                                                        className="px-2 py-1 bg-muted/20 rounded active:opacity-70"
                                                    >
                                                        <Text
                                                            className="text-xs text-muted dark:text-muted-dark font-semibold">Clear</Text>
                                                    </Pressable>
                                                </View>
                                            </View>
                                        ))}
                                </View>
                            </View>
                        </View>
                    )}

                    {/* Tax Input */}
                    <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                        <View className="flex-row justify-between items-center mb-3">
                            <Text className="text-sm text-muted dark:text-muted-dark font-semibold">
                                Tax
                            </Text>
                            <View className="flex-row items-center gap-2 w-1/3">
                                <Pressable
                                    onPress={() => {
                                        setIsTaxManuallyEdited(false);
                                        setTaxPercent(formatTaxPercent(defaultTaxSummary.effectiveTaxPercent));
                                    }}
                                    className="px-2 py-1 bg-muted/20 rounded active:opacity-70"
                                >
                                    <Text className="text-xs text-muted dark:text-muted-dark font-semibold">Reset</Text>
                                </Pressable>
                                <TextInput
                                    value={taxPercent}
                                    onChangeText={(text) => {
                                        setIsTaxManuallyEdited(true);
                                        setTaxPercent(sanitizeTaxRateInput(text));
                                    }}
                                    placeholder="0.00"
                                    keyboardType="decimal-pad"
                                    className="flex-1 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded border border-border dark:border-border-dark px-3 py-2 text-right"
                                />
                                <Text className="text-foreground dark:text-foreground-dark font-semibold ml-1">%</Text>
                            </View>
                        </View>
                        <View className="mt-3 pt-3 border-t border-border dark:border-border-dark">
                            <View className="flex-row justify-between items-center mb-2">
                                <Text className="text-sm text-muted dark:text-muted-dark">
                                    Subtotal ({selectedItems.length} items):
                                </Text>
                                <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                    ${selectedSubtotal.toFixed(2)}
                                </Text>
                            </View>
                            {parseFloat(taxPercent) > 0 && (
                                <View className="flex-row justify-between items-center mb-2">
                                    <Text className="text-sm text-muted dark:text-muted-dark">
                                        Tax ({formatTaxPercent(currentTaxPercent)}%):
                                    </Text>
                                    <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                        ${selectedTaxAmount.toFixed(2)}
                                    </Text>
                                </View>
                            )}
                            {totalWorkLogDeposits > 0 && (
                                <View className="flex-row justify-between items-center mb-2">
                                    <Text className="text-sm text-green-600 dark:text-green-400">
                                        Deposits Received:
                                    </Text>
                                    <Text className="font-semibold text-green-600 dark:text-green-400">
                                        -${totalWorkLogDeposits.toFixed(2)}
                                    </Text>
                                </View>
                            )}
                            <View
                                className="flex-row justify-between items-center border-t border-border dark:border-border-dark pt-2">
                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                    {totalWorkLogDeposits > 0 ? 'Balance Due:' : 'Total:'}
                                </Text>
                                <Text className="text-lg font-bold text-primary">
                                    ${selectedTotal.toFixed(2)}
                                </Text>
                            </View>
                            <Text className="text-xs text-muted dark:text-muted-dark mt-2">
                                {isTaxManuallyEdited ? 'Custom tax override applied.' : 'Auto-filled from selected job type and client tax rates.'}
                            </Text>
                        </View>
                    </View>

                    {/* Action Buttons */}
                    <View className="flex-row gap-3">
                        {/* Download Button */}
                        <Pressable
                            onPress={() => handleGenerateInvoice('download')}
                            disabled={isGenerating}
                            className="flex-1 bg-primary rounded-lg p-4 flex-row items-center justify-center disabled:opacity-50"
                        >
                            {isGenerating ? (
                                <ActivityIndicator color="#fff"/>
                            ) : (
                                <>
                                    <Ionicons
                                        name="download"
                                        size={20}
                                        color="#fff"
                                        style={{marginRight: 8}}
                                    />
                                    <Text className="text-white font-bold text-base">
                                        Download
                                    </Text>
                                </>
                            )}
                        </Pressable>

                        {/* Print Button */}
                        <Pressable
                            onPress={() => handleGenerateInvoice('print')}
                            disabled={isGenerating}
                            className="flex-1 bg-blue-600 rounded-lg p-4 flex-row items-center justify-center disabled:opacity-50"
                        >
                            {isGenerating ? (
                                <ActivityIndicator color="#fff"/>
                            ) : (
                                <>
                                    <Ionicons
                                        name="print"
                                        size={20}
                                        color="#fff"
                                        style={{marginRight: 8}}
                                    />
                                    <Text className="text-white font-bold text-base">
                                        Print
                                    </Text>
                                </>
                            )}
                        </Pressable>

                        {/* Send to Client Button */}
                        <Pressable
                            onPress={() => handleGenerateInvoice('send')}
                            disabled={isGenerating || !client?.email}
                            className={`flex-1 rounded-lg p-4 flex-row items-center justify-center disabled:opacity-50 ${
                                client?.email ? 'bg-emerald-600' : 'bg-slate-400'
                            }`}
                        >
                            {isGenerating ? (
                                <ActivityIndicator color="#fff"/>
                            ) : (
                                <>
                                    <Ionicons
                                        name="mail"
                                        size={20}
                                        color="#fff"
                                        style={{marginRight: 8}}
                                    />
                                    <Text className="text-white font-bold text-base">
                                        Send
                                    </Text>
                                </>
                            )}
                        </Pressable>
                    </View>

                    {/* Empty State */}
                    {workLogs.length === 0 && materialItems.length === 0 && (
                        <View className="bg-card dark:bg-card-dark rounded-lg p-8 items-center">
                            <Ionicons
                                name="document"
                                size={48}
                                color="#ccc"
                                style={{marginBottom: 16}}
                            />
                            <Text className="text-center text-muted dark:text-muted-dark">
                                No work entries or materials found for this date range
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

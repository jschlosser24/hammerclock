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
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';
import {useUser} from '@/hooks/useUser';
import {useAuth} from '@clerk/clerk-expo';
import {
    generateInvoiceNumber,
    generateInvoicePDF,
    InvoiceFormat,
    InvoiceGenerationOptions,
} from '@/lib/invoiceGenerator';
import {createAndDownloadZip} from '@/lib/zipExport';
import {useSnackbar} from '@/lib/SnackbarContext';
import {useColorScheme} from '@/components/useColorScheme';
import {formatDateDisplay} from '@/lib/dateUtils';
import {useBulkInvoice} from '@/hooks/useBulkInvoice';
import {useBulkInvoiceSelection} from '@/hooks/useBulkInvoiceSelection';
import {BulkInvoiceClientCard} from '@/components/invoice/BulkInvoiceClientCard';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {InvoiceInsert} from '@/lib/types';
import {calculateResolvedTaxSummary, calculateTaxAmount, formatTaxPercent, parseNumericValue, sanitizeTaxRateInput} from '@/lib/taxUtils';

const APP_BASE_URL = process.env.EXPO_PUBLIC_APP_URL || 'http://localhost:8081';

interface PreparedBulkInvoice {
    invoiceNumber: string;
    invoiceOptions: InvoiceGenerationOptions;
    invoiceRecord?: InvoiceInsert;
}

export default function BulkInvoiceTab() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {userId} = useAuth();
    const {showSnackbar} = useSnackbar();

    // Helper function to get local date in YYYY-MM-DD format
    const getLocalDateString = (date: Date): string => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };


    // Data fetching hooks
    const {user, isReady: userReady, fetchUser} = useUser();
    const {
        clientInvoiceData,
        clients,
        loading,
        isReady: bulkInvoiceReady,
        fetchAllClientsData,
    } = useBulkInvoice();
    const {client: supabase, isReady: supabaseReady} = useSupabaseClient();
    const {
        selectedClientIds,
        selectedItemsByClient,
        toggleClient,
        toggleClientWorkLog,
        toggleClientMaterial,
        isClientSelected,
        isWorkLogSelected,
        isMaterialSelected,
        selectAllClients,
        deselectAllClients,
    } = useBulkInvoiceSelection();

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
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);
    const [showDueDatePicker, setShowDueDatePicker] = useState(false);
    const [taxPercentByClient, setTaxPercentByClient] = useState<Record<string, string>>({});
    const [manualTaxByClient, setManualTaxByClient] = useState<Record<string, boolean>>({});
    const [materialPartialPaymentsByClient, setMaterialPartialPaymentsByClient] = useState<{
        [clientId: string]: { [materialId: string]: number }
    }>({});

    // Fetch user data when userId changes
    useEffect(() => {
        if (!userReady || !userId) return;
        fetchUser(userId);
    }, [userId, userReady, fetchUser]);

    // Fetch bulk invoice data when dates change
    useEffect(() => {
        if (!bulkInvoiceReady) return;
        fetchAllClientsData(startDate, endDate);
    }, [startDate, endDate, bulkInvoiceReady, fetchAllClientsData]);

    useEffect(() => {
        setTaxPercentByClient((previous) => {
            const next = {...previous};

            clientInvoiceData.forEach((clientData, clientId) => {
                const clientItems = selectedItemsByClient.get(clientId);
                const selectedItems = clientData.invoiceItems.filter(
                    (item) =>
                        (item.type === 'work' && clientItems?.workLogIds.has(item.id)) ||
                        (item.type === 'material' && clientItems?.materialIds.has(item.id))
                );
                const defaultTaxPercent = formatTaxPercent(calculateResolvedTaxSummary(selectedItems).effectiveTaxPercent);

                if (!manualTaxByClient[clientId]) {
                    next[clientId] = defaultTaxPercent;
                } else if (!(clientId in next)) {
                    next[clientId] = defaultTaxPercent;
                }
            });

            return next;
        });
    }, [clientInvoiceData, manualTaxByClient, selectedItemsByClient]);

    const handleGenerateAndDownloadZip = async () => {
        try {
            if (!user) {
                showSnackbar('User data not loaded', 'error');
                return;
            }

            if (selectedClientIds.size === 0) {
                showSnackbar('Please select at least one client', 'error');
                return;
            }

            setIsGenerating(true);

            const pdfFiles: Array<{ name: string; blob: Blob }> = [];
            const preparedInvoices: PreparedBulkInvoice[] = [];
            let totalErrors = 0;

            // Prepare invoice data for each selected client
            for (const clientId of selectedClientIds) {
                try {
                    const clientData = clientInvoiceData.get(clientId);
                    if (!clientData) continue;

                    const {client, invoiceItems} = clientData;
                    const clientItems = selectedItemsByClient.get(clientId);

                    if (!clientItems || (clientItems.workLogIds.size === 0 && clientItems.materialIds.size === 0)) {
                        continue;
                    }

                    // Filter selected items
                    const selectedItems = invoiceItems.filter(
                        (item) =>
                            (item.type === 'work' && clientItems.workLogIds.has(item.id)) ||
                            (item.type === 'material' && clientItems.materialIds.has(item.id))
                    );

                    // Collect work log paid_amounts for selected work logs
                    const workLogPartialPayments: Record<string, number> = {};
                    clientData.workLogs.forEach((log) => {
                        if (clientItems.workLogIds.has(log.id) && log.paid_amount != null && log.paid_amount > 0) {
                            workLogPartialPayments[log.id] = log.paid_amount;
                        }
                    });
                    const totalWorkLogDeposits = Object.values(workLogPartialPayments).reduce((sum, v) => sum + v, 0);

                    const subtotal = selectedItems.reduce((sum, item) => sum + item.total, 0);
                    const defaultTaxSummary = calculateResolvedTaxSummary(selectedItems);
                    const isManualTax = manualTaxByClient[clientId] ?? false;
                    const clientTaxPercent = isManualTax
                        ? parseNumericValue(taxPercentByClient[clientId]) ?? 0
                        : defaultTaxSummary.effectiveTaxPercent;
                    const taxAmount = isManualTax
                        ? calculateTaxAmount(subtotal, clientTaxPercent)
                        : defaultTaxSummary.taxAmount;
                    const total = Math.max(0, subtotal + taxAmount - totalWorkLogDeposits);

                    // Generate invoice metadata
                    const invoiceNumber = generateInvoiceNumber(
                        client.last_name + client.first_name,
                        endDate
                    );

                    const invoiceOptions: InvoiceGenerationOptions = {
                        client,
                        user,
                        items: selectedItems,
                        subtotal,
                        taxPercent: clientTaxPercent,
                        taxAmount,
                        total,
                        invoiceNumber,
                        invoiceDate: endDate,
                        dueDate: dueDate,
                        format: selectedFormat,
                        materialPartialPayments: materialPartialPaymentsByClient[clientId] || {},
                        workLogPartialPayments,
                    };

                    if (!userId) {
                        preparedInvoices.push({
                            invoiceNumber,
                            invoiceOptions,
                        });
                        continue;
                    }

                    preparedInvoices.push({
                        invoiceNumber,
                        invoiceOptions,
                        invoiceRecord: {
                            client_id: client.id,
                            clerk_id: userId,
                            invoice_number: invoiceNumber,
                            invoice_date: endDate,
                            due_date: dueDate,
                            total,
                            status: 'sent',
                            payload: invoiceOptions as unknown as InvoiceInsert['payload'],
                        },
                    });
                } catch (error) {
                    console.error(`Error generating invoice for client ${clientId}:`, error);
                    totalErrors++;
                }
            }

            if (preparedInvoices.length === 0) {
                showSnackbar(
                    totalErrors > 0
                        ? `Failed to generate any invoices (${totalErrors} errors)`
                        : 'No invoices to generate',
                    'error'
                );
                return;
            }

            const invoiceIdByNumber = new Map<string, string>();

            if (supabaseReady && userId) {
                try {
                    const invoiceRecords = preparedInvoices
                        .map((invoice) => invoice.invoiceRecord)
                        .filter((invoiceRecord): invoiceRecord is InvoiceInsert => Boolean(invoiceRecord));
                    const {data: savedInvoices, error: saveInvoicesError} = await supabase
                        .from('invoices')
                        .insert(invoiceRecords)
                        .select('id, invoice_number');

                    if (saveInvoicesError) {
                        throw saveInvoicesError;
                    }

                    savedInvoices?.forEach((savedInvoice) => {
                        invoiceIdByNumber.set(savedInvoice.invoice_number, savedInvoice.id);
                    });

                    for (const savedInvoice of savedInvoices || []) {
                        const preparedInvoice = preparedInvoices.find(
                            (invoice) => invoice.invoiceNumber === savedInvoice.invoice_number
                        );

                        if (!preparedInvoice) {
                            continue;
                        }

                        const customerPortalUrl = `${APP_BASE_URL}/pay/${savedInvoice.id}`;
                        preparedInvoice.invoiceOptions = {
                            ...preparedInvoice.invoiceOptions,
                            customerPortalUrl,
                            includeQrCode: true,
                        };

                        const {error: updatePayloadError} = await supabase
                            .from('invoices')
                            .update({
                                payload: preparedInvoice.invoiceOptions as unknown as InvoiceInsert['payload'],
                            })
                            .eq('id', savedInvoice.id);

                        if (updatePayloadError) {
                            console.warn(
                                `Failed to update invoice payload with portal URL for ${preparedInvoice.invoiceNumber}:`,
                                updatePayloadError
                            );
                        }
                    }
                } catch (saveError) {
                    console.warn('Failed to save bulk invoices before PDF generation. Continuing without portal URLs:', saveError);
                }
            }

            for (const preparedInvoice of preparedInvoices) {
                try {
                    const savedInvoiceId = invoiceIdByNumber.get(preparedInvoice.invoiceNumber);
                    const invoiceOptions = savedInvoiceId
                        ? {
                            ...preparedInvoice.invoiceOptions,
                            customerPortalUrl: `${APP_BASE_URL}/pay/${savedInvoiceId}`,
                            includeQrCode: true,
                        }
                        : preparedInvoice.invoiceOptions;

                    const pdfBlob = await generateInvoicePDF(invoiceOptions);
                    pdfFiles.push({
                        name: `${preparedInvoice.invoiceNumber}.pdf`,
                        blob: pdfBlob,
                    });
                } catch (error) {
                    console.error(`Error generating PDF for invoice ${preparedInvoice.invoiceNumber}:`, error);
                    totalErrors++;
                }
            }

            if (pdfFiles.length === 0) {
                showSnackbar(
                    totalErrors > 0
                        ? `Failed to generate any invoices (${totalErrors} errors)`
                        : 'No invoices to generate',
                    'error'
                );
                return;
            }

            // Create and download ZIP file
            const zipFilename = `invoices-${endDate}.zip`;
            await createAndDownloadZip(pdfFiles, zipFilename);

            if (totalErrors > 0) {
                showSnackbar(
                    `Generated ${pdfFiles.length} invoices with ${totalErrors} errors`,
                    'warning'
                );
            } else {
                showSnackbar(
                    `Successfully generated and downloaded ${pdfFiles.length} invoices`,
                    'success'
                );
            }
        } catch (error) {
            console.error('Bulk invoice generation error:', error);
            showSnackbar(
                `Failed to generate invoices: ${(error as Error).message}`,
                'error'
            );
        } finally {
            setIsGenerating(false);
        }
    };

    if (!userReady || !bulkInvoiceReady) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark items-center justify-center">
                <ActivityIndicator size="large"/>
            </SafeAreaView>
        );
    }

    const allClientsSelected = selectedClientIds.size === clients.length && clients.length > 0;

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <ScrollView className="flex-1" contentContainerStyle={{paddingBottom: 20, width: '100%'}}>
                <View className="p-4">
                    {/* Date Range Selection */}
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
                                        <Text className="font-semibold text-black text-xs w-14 text-right ml-1">
                                            Price
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-14 text-right ml-1 px-2">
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
                                        <Text className="text-muted dark:text-muted-dark w-14 text-right ml-1">
                                            $100.00
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-14 text-right ml-1">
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
                                        <Text className="font-semibold text-black text-xs w-14 text-right ml-1">
                                            Price
                                        </Text>
                                        <Text className="font-semibold text-black text-xs w-14 text-right ml-1 px-2">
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
                                        <Text className="text-muted dark:text-muted-dark w-14 text-right ml-1">
                                            $25.00
                                        </Text>
                                        <Text className="text-muted dark:text-muted-dark w-14 text-right ml-1">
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

                    {/* Clients Section */}
                    <View className="flex-row items-center justify-between mb-4">
                        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                            Clients ({selectedClientIds.size}/{clients.length})
                        </Text>
                        {clients.length > 0 && (
                            <Pressable
                                onPress={() =>
                                    allClientsSelected ? deselectAllClients() : selectAllClients(clients.map((c) => c.id))
                                }
                                className="flex-row items-center"
                            >
                                <Text className="text-xs text-primary font-semibold">
                                    {allClientsSelected ? 'Deselect All' : 'Select All'}
                                </Text>
                            </Pressable>
                        )}
                    </View>

                    {/* Loading State */}
                    {loading && (
                        <View className="bg-card dark:bg-card-dark rounded-lg p-8 items-center justify-center">
                            <ActivityIndicator size="large"/>
                            <Text className="text-muted dark:text-muted-dark mt-4">
                                Loading client data...
                            </Text>
                        </View>
                    )}

                    {/* Clients List */}
                    {!loading && clients.length > 0 && (
                        <View>
                            {clients.map((client) => {
                                const clientData = clientInvoiceData.get(client.id);
                                if (!clientData) return null;

                                const clientItems = selectedItemsByClient.get(client.id) || {
                                    workLogIds: new Set(),
                                    materialIds: new Set(),
                                };

                                return (
                                    <BulkInvoiceClientCard
                                        key={client.id}
                                        client={client}
                                        workLogs={clientData.workLogs}
                                        materialItems={clientData.materialItems}
                                        invoiceItems={clientData.invoiceItems}
                                        isSelected={isClientSelected(client.id)}
                                        selectedWorkLogs={clientItems.workLogIds}
                                        selectedMaterials={clientItems.materialIds}
                                        materialPartialPayments={materialPartialPaymentsByClient[client.id] || {}}
                                        onClientToggle={toggleClient}
                                        onWorkLogToggle={toggleClientWorkLog}
                                        onMaterialToggle={toggleClientMaterial}
                                        onMaterialPartialPaymentChange={(materialId, amount) => {
                                            const clientPayments = materialPartialPaymentsByClient[client.id] || {};
                                            const updatedPayments = {...materialPartialPaymentsByClient};
                                            updatedPayments[client.id] = {...clientPayments, [materialId]: amount};
                                            setMaterialPartialPaymentsByClient(updatedPayments);
                                        }}
                                        onSelectAllItems={(clientId, workLogIds, materialIds) => {
                                            // This is handled by the toggle functions
                                        }}
                                        onDeselectAllItems={(clientId) => {
                                            // This is handled by the toggle functions
                                        }}
                                    />
                                );
                            })}
                        </View>
                    )}

                    {/* Empty State */}
                    {!loading && clients.length === 0 && (
                        <View className="bg-card dark:bg-card-dark rounded-lg p-8 items-center">
                            <Ionicons
                                name="people"
                                size={48}
                                color="#ccc"
                                style={{marginBottom: 16}}
                            />
                            <Text className="text-center text-muted dark:text-muted-dark">
                                No clients found for this date range
                            </Text>
                        </View>
                    )}

                    {/* Action Button */}
                    {!loading && clients.length > 0 && (
                        <>
                            {/* Tax Inputs */}
                            <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                                <Text className="text-sm text-muted dark:text-muted-dark font-semibold mb-3">
                                    Tax Rates
                                </Text>
                                {Array.from(selectedClientIds).length === 0 ? (
                                    <Text className="text-sm text-muted dark:text-muted-dark">
                                        Select clients to review their auto-filled tax rates.
                                    </Text>
                                ) : (
                                    <View className="gap-3">
                                        {Array.from(selectedClientIds).map((clientId) => {
                                            const clientData = clientInvoiceData.get(clientId);
                                            if (!clientData) {
                                                return null;
                                            }

                                            const clientItems = selectedItemsByClient.get(clientId);
                                            const selectedItems = clientData.invoiceItems.filter(
                                                (item) =>
                                                    (item.type === 'work' && clientItems?.workLogIds.has(item.id)) ||
                                                    (item.type === 'material' && clientItems?.materialIds.has(item.id))
                                            );
                                            const defaultTaxPercent = formatTaxPercent(
                                                calculateResolvedTaxSummary(selectedItems).effectiveTaxPercent
                                            );
                                            const isManualTax = manualTaxByClient[clientId] ?? false;

                                            return (
                                                <View key={clientId} className="gap-1">
                                                    <View className="flex-row items-center">
                                                        <Text
                                                            className="flex-1 font-semibold text-foreground dark:text-foreground-dark"
                                                            numberOfLines={1}
                                                        >
                                                            {clientData.client.first_name} {clientData.client.last_name}
                                                        </Text>
                                                        <View className="flex-row items-center gap-2 ml-2">
                                                            <Pressable
                                                                onPress={() => {
                                                                    setManualTaxByClient((previous) => ({
                                                                        ...previous,
                                                                        [clientId]: false,
                                                                    }));
                                                                    setTaxPercentByClient((previous) => ({
                                                                        ...previous,
                                                                        [clientId]: defaultTaxPercent,
                                                                    }));
                                                                }}
                                                                className="px-2 py-1 bg-muted/20 rounded active:opacity-70"
                                                            >
                                                                <Text className="text-xs text-muted dark:text-muted-dark font-semibold">
                                                                    Reset
                                                                </Text>
                                                            </Pressable>
                                                            <TextInput
                                                                value={taxPercentByClient[clientId] ?? defaultTaxPercent}
                                                                onChangeText={(text) => {
                                                                    setManualTaxByClient((previous) => ({
                                                                        ...previous,
                                                                        [clientId]: true,
                                                                    }));
                                                                    setTaxPercentByClient((previous) => ({
                                                                        ...previous,
                                                                        [clientId]: sanitizeTaxRateInput(text),
                                                                    }));
                                                                }}
                                                                placeholder="0.00"
                                                                keyboardType="decimal-pad"
                                                                style={{width: 60}}
                                                                className="bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded border border-border dark:border-border-dark px-2 py-2 text-right"
                                                            />
                                                            <Text className="text-foreground dark:text-foreground-dark font-semibold">%</Text>
                                                        </View>
                                                    </View>
                                                    <Text className="text-xs text-muted dark:text-muted-dark">
                                                        {isManualTax
                                                            ? 'Custom override applied.'
                                                            : 'Auto-filled from job type and client tax rates.'}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>

                            {selectedClientIds.size === 0 && (
                                <View
                                    className="bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700 rounded-lg p-3 mb-4 flex-row items-center gap-2">
                                    <Ionicons
                                        name="warning"
                                        size={20}
                                        color="#dc2626"
                                    />
                                    <Text className="text-red-700 dark:text-red-400 font-semibold flex-1">
                                        Please select at least one client before generating invoices
                                    </Text>
                                </View>
                            )}
                            <Pressable
                                onPress={handleGenerateAndDownloadZip}
                                disabled={isGenerating || selectedClientIds.size === 0}
                                className={`rounded-lg p-4 flex-row items-center justify-center ${
                                    isGenerating || selectedClientIds.size === 0
                                        ? 'bg-gray-400 dark:bg-gray-600'
                                        : 'bg-primary'
                                }`}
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
                                            Generate & Download as ZIP
                                        </Text>
                                    </>
                                )}
                            </Pressable>
                        </>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

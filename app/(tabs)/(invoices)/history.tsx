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

import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';
import {useColorScheme} from '@/components/useColorScheme';
import {useFocusEffect} from '@react-navigation/native';
import {Footer} from '@/components/Footer';
import {useSnackbar} from '@/lib/SnackbarContext';
import {useClient} from '@/hooks/useClient';
import {InvoiceHistoryRecord, InvoiceStatus, useInvoiceHistory} from '@/hooks/useInvoiceHistory';
import {downloadInvoicePDF, generateInvoicePDF, InvoiceGenerationOptions} from '@/lib/invoiceGenerator';
import {formatDateDisplay} from '@/lib/dateUtils';
import {Client} from '@/lib/types';

type InvoiceStatusFilter = 'all' | 'draft' | 'sent' | 'paid' | 'overdue';
type PaymentStatus = 'unpaid' | 'pending' | 'succeeded' | 'failed' | 'refunded';

const PDF_API_BASE_URL = process.env.EXPO_PUBLIC_PDF_API_URL || 'http://localhost:3001';

const STATUS_OPTIONS: Array<{label: string; value: InvoiceStatusFilter}> = [
    {label: 'All Statuses', value: 'all'},
    {label: 'Draft', value: 'draft'},
    {label: 'Sent', value: 'sent'},
    {label: 'Paid', value: 'paid'},
    {label: 'Overdue', value: 'overdue'},
];

function getLocalDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'An unexpected error occurred';
}

function getCalendarTheme(isDark: boolean) {
    return isDark ? {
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
    };
}

function getClientName(client: Client | null): string {
    if (!client) {
        return 'Unknown Client';
    }

    return `${client.first_name} ${client.last_name}`;
}

function getStatusBadgeClasses(status: string): string {
    switch (status) {
        case 'draft':
            return 'bg-slate-500/15 border-slate-500/30';
        case 'paid':
            return 'bg-emerald-500/15 border-emerald-500/30';
        case 'overdue':
            return 'bg-red-500/15 border-red-500/30';
        default:
            return 'bg-amber-500/15 border-amber-500/30';
    }
}

function getStatusTextClasses(status: string): string {
    switch (status) {
        case 'draft':
            return 'text-slate-600 dark:text-slate-400';
        case 'paid':
            return 'text-emerald-600 dark:text-emerald-400';
        case 'overdue':
            return 'text-red-600 dark:text-red-400';
        default:
            return 'text-amber-600 dark:text-amber-400';
    }
}

function getPaymentStatusBadgeClasses(status: PaymentStatus): string {
    switch (status) {
        case 'succeeded':
            return 'bg-emerald-500/15 border-emerald-500/30';
        case 'failed':
            return 'bg-red-500/15 border-red-500/30';
        case 'pending':
            return 'bg-amber-500/15 border-amber-500/30';
        case 'refunded':
            return 'bg-slate-500/15 border-slate-500/30';
        default:
            return 'bg-slate-500/15 border-slate-500/30';
    }
}

function getPaymentStatusTextClasses(status: PaymentStatus): string {
    switch (status) {
        case 'succeeded':
            return 'text-emerald-600 dark:text-emerald-400';
        case 'failed':
            return 'text-red-600 dark:text-red-400';
        case 'pending':
            return 'text-amber-600 dark:text-amber-400';
        case 'refunded':
            return 'text-slate-600 dark:text-slate-400';
        default:
            return 'text-slate-600 dark:text-slate-400';
    }
}

function getInvoicePayload(invoice: InvoiceHistoryRecord): InvoiceGenerationOptions | null {
    const {payload} = invoice;

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return null;
    }

    const candidate = payload as Partial<InvoiceGenerationOptions>;

    if (
        !candidate.client ||
        !candidate.user ||
        !Array.isArray(candidate.items) ||
        typeof candidate.invoiceNumber !== 'string' ||
        typeof candidate.invoiceDate !== 'string' ||
        typeof candidate.dueDate !== 'string' ||
        typeof candidate.subtotal !== 'number' ||
        typeof candidate.taxPercent !== 'number' ||
        typeof candidate.total !== 'number' ||
        (candidate.format !== 'format-a' && candidate.format !== 'format-b')
    ) {
        return null;
    }

    return candidate as InvoiceGenerationOptions;
}

export default function InvoicesTab() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();
    const {data: clients, loading: clientsLoading, isReady: clientsReady} = useClient();
    const {
        invoices,
        loading,
        error,
        isReady: invoiceHistoryReady,
        fetchInvoices,
        updateInvoiceStatus,
    } = useInvoiceHistory();

    const [selectedClientId, setSelectedClientId] = useState('');
    const [selectedStatus, setSelectedStatus] = useState<InvoiceStatusFilter>('all');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [clientSearch, setClientSearch] = useState('');
    const [showClientModal, setShowClientModal] = useState(false);
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);
    const [redownloadingInvoiceId, setRedownloadingInvoiceId] = useState<string | null>(null);
    const [refundingInvoiceId, setRefundingInvoiceId] = useState<string | null>(null);
    const [refundAmount, setRefundAmount] = useState('');
    const [refundReason, setRefundReason] = useState('');
    const [isSubmittingRefund, setIsSubmittingRefund] = useState(false);
    const [changingStatusInvoiceId, setChangingStatusInvoiceId] = useState<string | null>(null);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

    useFocusEffect(
        useCallback(() => {
            if (!invoiceHistoryReady) {
                return;
            }

            fetchInvoices({
                clientId: selectedClientId || undefined,
                startDate: startDate || undefined,
                endDate: endDate || undefined,
                status: selectedStatus === 'all' ? undefined : selectedStatus,
            });
        }, [invoiceHistoryReady, selectedClientId, startDate, endDate, selectedStatus, fetchInvoices])
    );

    const selectedClient = useMemo(
        () => clients.find((client) => client.id === selectedClientId) || null,
        [clients, selectedClientId]
    );

    const filteredClients = useMemo(() => {
        if (!clientSearch.trim()) {
            return clients;
        }

        const searchValue = clientSearch.toLowerCase();
        return clients.filter((client) => {
            const fullName = `${client.first_name} ${client.last_name}`.toLowerCase();
            return fullName.includes(searchValue);
        });
    }, [clients, clientSearch]);

    const refundingInvoice = useMemo(
        () => invoices.find((invoice) => invoice.id === refundingInvoiceId) || null,
        [invoices, refundingInvoiceId]
    );

    const clearFilters = () => {
        setSelectedClientId('');
        setSelectedStatus('all');
        setStartDate('');
        setEndDate('');
    };

    const refreshInvoices = async () => {
        await fetchInvoices({
            clientId: selectedClientId || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            status: selectedStatus === 'all' ? undefined : selectedStatus,
        });
    };

    const changingStatusInvoice = useMemo(
        () => invoices.find((inv) => inv.id === changingStatusInvoiceId) || null,
        [invoices, changingStatusInvoiceId]
    );

    const CHANGE_STATUS_OPTIONS: Array<{label: string; value: InvoiceStatus}> = [
        {label: 'Draft', value: 'draft'},
        {label: 'Sent', value: 'sent'},
        {label: 'Paid', value: 'paid'},
        {label: 'Overdue', value: 'overdue'},
    ];

    const handleStatusChange = async (newStatus: InvoiceStatus) => {
        if (!changingStatusInvoiceId) return;
        try {
            setIsUpdatingStatus(true);
            await updateInvoiceStatus(changingStatusInvoiceId, newStatus);
            showSnackbar(`Invoice status updated to ${newStatus}`, 'success');
            setChangingStatusInvoiceId(null);
        } catch {
            showSnackbar('Failed to update invoice status', 'error');
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    const handleRedownload = async (invoice: InvoiceHistoryRecord) => {
        const payload = getInvoicePayload(invoice);

        if (!payload) {
            showSnackbar('Invoice payload unavailable for re-download', 'error');
            return;
        }

        try {
            setRedownloadingInvoiceId(invoice.id);
            const pdfBlob = await generateInvoicePDF(payload);
            await downloadInvoicePDF(pdfBlob, invoice.invoice_number);
            showSnackbar('Invoice downloaded successfully', 'success');
        } catch (error: unknown) {
            showSnackbar(`Failed to re-download invoice: ${getErrorMessage(error)}`, 'error');
        } finally {
            setRedownloadingInvoiceId(null);
        }
    };

    const handleRefund = async () => {
        const invoice = invoices.find((inv) => inv.id === refundingInvoiceId);
        if (!invoice || !refundAmount) return;

        const remaining = invoice.total - (invoice.total_refunded ?? 0);
        const amount = parseFloat(refundAmount);
        if (isNaN(amount) || amount <= 0 || amount > remaining) {
            showSnackbar(`Enter a valid refund amount (max: $${remaining.toFixed(2)})`, 'error');
            return;
        }

        try {
            setIsSubmittingRefund(true);
            const response = await fetch(`${PDF_API_BASE_URL}/api/refund`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    invoiceId: invoice.id,
                    amount,
                    reason: refundReason.trim() || undefined,
                }),
            });
            const result = await response.json() as {error?: string; refundId?: string; isFullRefund?: boolean};
            if (!response.ok) throw new Error(result.error || 'Refund failed');

            showSnackbar(
                result.isFullRefund
                    ? 'Full refund issued successfully'
                    : `Partial refund of $${amount.toFixed(2)} issued`,
                'success'
            );
            setRefundingInvoiceId(null);
            setRefundAmount('');
            setRefundReason('');
            await refreshInvoices();
        } catch (error: unknown) {
            showSnackbar(`Refund failed: ${getErrorMessage(error)}`, 'error');
        } finally {
            setIsSubmittingRefund(false);
        }
    };

    const renderCalendarModal = (
        title: string,
        value: string,
        onSelect: (date: string) => void,
        onClear: () => void,
        visible: boolean,
        onClose: () => void
    ) => (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <Pressable
                onPress={onClose}
                className="flex-1 bg-black/50 items-center justify-center"
                style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
            >
                <Pressable
                    onPress={(event) => event.stopPropagation()}
                    className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                    style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                >
                    <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                        {title}
                    </Text>
                    <Calendar
                        current={value || getLocalDateString(new Date())}
                        onDayPress={(day) => {
                            onSelect(day.dateString);
                            onClose();
                        }}
                        markedDates={value ? {
                            [value]: {
                                selected: true,
                                selectedColor: '#059669',
                                selectedTextColor: '#ffffff',
                            }
                        } : {}}
                        theme={getCalendarTheme(isDark)}
                    />
                    <View className="flex-row gap-3 mt-4">
                        <Pressable
                            onPress={() => {
                                onClear();
                                onClose();
                            }}
                            className="flex-1 rounded-lg border border-border dark:border-border-dark p-3 items-center"
                        >
                            <Text className="text-foreground dark:text-foreground-dark font-semibold">Clear</Text>
                        </Pressable>
                        <Pressable
                            onPress={onClose}
                            className="flex-1 bg-primary rounded-lg p-3 items-center"
                        >
                            <Text className="text-white font-semibold">Done</Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Pressable>
        </Modal>
    );

    if (!clientsReady || !invoiceHistoryReady) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark items-center justify-center">
                <ActivityIndicator size="large"/>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <ScrollView className="flex-1" contentContainerStyle={{paddingBottom: 20}}>
                <View className="p-4 gap-4">
                    <View>
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                            Invoice History
                        </Text>
                        <Text className="text-sm text-muted dark:text-muted-dark mt-1">
                            Review past invoices, filter results, and re-download any invoice.
                        </Text>
                    </View>

                    <View className="bg-card dark:bg-card-dark rounded-xl border border-border dark:border-border-dark p-4 gap-3">
                        <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark">
                            Filters
                        </Text>

                        <View className="flex-row gap-3">
                            <Pressable
                                onPress={() => setShowClientModal(true)}
                                className="flex-1 rounded-lg border border-border dark:border-border-dark px-4 py-3 bg-background dark:bg-background-dark"
                            >
                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-1">
                                    Client
                                </Text>
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                        {selectedClient ? getClientName(selectedClient) : 'All Clients'}
                                    </Text>
                                    <Ionicons name="chevron-down" size={18} color={isDark ? '#94a3b8' : '#64748b'}/>
                                </View>
                            </Pressable>

                            <Pressable
                                onPress={() => setShowStatusModal(true)}
                                className="flex-1 rounded-lg border border-border dark:border-border-dark px-4 py-3 bg-background dark:bg-background-dark"
                            >
                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-1">
                                    Status
                                </Text>
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-foreground dark:text-foreground-dark font-semibold capitalize">
                                        {STATUS_OPTIONS.find((option) => option.value === selectedStatus)?.label || 'All Statuses'}
                                    </Text>
                                    <Ionicons name="chevron-down" size={18} color={isDark ? '#94a3b8' : '#64748b'}/>
                                </View>
                            </Pressable>
                        </View>

                        <View className="flex-row gap-3">
                            <Pressable
                                onPress={() => setShowStartDatePicker(true)}
                                className="flex-1 rounded-lg border border-border dark:border-border-dark px-4 py-3 bg-background dark:bg-background-dark"
                            >
                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-1">
                                    Start Date
                                </Text>
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                        {startDate ? formatDateDisplay(startDate) : 'Any'}
                                    </Text>
                                    <Ionicons name="calendar" size={18} color={isDark ? '#94a3b8' : '#64748b'}/>
                                </View>
                            </Pressable>

                            <Pressable
                                onPress={() => setShowEndDatePicker(true)}
                                className="flex-1 rounded-lg border border-border dark:border-border-dark px-4 py-3 bg-background dark:bg-background-dark"
                            >
                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-1">
                                    End Date
                                </Text>
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                        {endDate ? formatDateDisplay(endDate) : 'Any'}
                                    </Text>
                                    <Ionicons name="calendar" size={18} color={isDark ? '#94a3b8' : '#64748b'}/>
                                </View>
                            </Pressable>
                        </View>

                        <Pressable
                            onPress={clearFilters}
                            className="self-start px-4 py-2 rounded-lg border border-border dark:border-border-dark"
                        >
                            <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                Clear Filters
                            </Text>
                        </Pressable>
                    </View>

                    <View className="gap-3">
                        <Text className="text-sm text-muted dark:text-muted-dark">
                            {loading ? 'Loading invoices...' : `${invoices.length} invoice${invoices.length === 1 ? '' : 's'} found`}
                        </Text>

                        {loading ? (
                            <View className="py-12 items-center justify-center">
                                <ActivityIndicator size="large"/>
                            </View>
                        ) : error ? (
                            <View className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                                <Text className="text-red-500">{error}</Text>
                            </View>
                        ) : invoices.length === 0 ? (
                            <View className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-6 items-center">
                                <Ionicons name="receipt-outline" size={32} color={isDark ? '#94a3b8' : '#64748b'}/>
                                <Text className="text-lg font-semibold text-foreground dark:text-foreground-dark mt-3">
                                    No invoices found
                                </Text>
                                <Text className="text-sm text-muted dark:text-muted-dark text-center mt-1">
                                    Generate invoices to build your archive, or adjust the current filters.
                                </Text>
                            </View>
                        ) : (
                            invoices.map((invoice) => {
                                const invoicePayload = getInvoicePayload(invoice);
                                const clientName = invoice.client
                                    ? getClientName(invoice.client)
                                    : invoicePayload?.client
                                        ? getClientName(invoicePayload.client)
                                        : 'Unknown Client';

                                return (
                                    <View
                                        key={invoice.id}
                                        className="rounded-xl border border-border dark:border-border-dark bg-card dark:bg-card-dark p-4 gap-4"
                                    >
                                        <View className="flex-row items-start justify-between gap-3">
                                            <View className="flex-1 gap-1">
                                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                                    {invoice.invoice_number}
                                                </Text>
                                                <Text className="text-sm text-muted dark:text-muted-dark">
                                                    {clientName}
                                                </Text>
                                            </View>
                                            <View className="items-end gap-2">
                                                <Pressable
                                                    onPress={() => setChangingStatusInvoiceId(invoice.id)}
                                                    className={`px-3 py-1 rounded-full border ${getStatusBadgeClasses(invoice.status)}`}
                                                >
                                                    <Text className={`text-xs font-semibold uppercase ${getStatusTextClasses(invoice.status)}`}>
                                                        {invoice.status}
                                                    </Text>
                                                </Pressable>
                                                {invoice.payment_status && invoice.payment_status !== 'unpaid' ? (
                                                    <View className={`px-3 py-1 rounded-full border ${getPaymentStatusBadgeClasses(invoice.payment_status as PaymentStatus)}`}>
                                                        <Text className={`text-xs font-semibold uppercase ${getPaymentStatusTextClasses(invoice.payment_status as PaymentStatus)}`}>
                                                            {invoice.payment_status}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </View>
                                        </View>

                                        <View className="flex-row flex-wrap gap-4">
                                            <View>
                                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark">Invoice Date</Text>
                                                <Text className="text-sm text-foreground dark:text-foreground-dark mt-1">
                                                    {formatDateDisplay(invoice.invoice_date)}
                                                </Text>
                                            </View>
                                            <View>
                                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark">Due Date</Text>
                                                <Text className="text-sm text-foreground dark:text-foreground-dark mt-1">
                                                    {formatDateDisplay(invoice.due_date)}
                                                </Text>
                                            </View>
                                            <View>
                                                <Text className="text-xs font-semibold text-muted dark:text-muted-dark">Total</Text>
                                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mt-1">
                                                    ${invoice.total.toFixed(2)}
                                                </Text>
                                            </View>
                                            {invoice.total_refunded > 0 ? (
                                               <View>
                                                   <Text className="text-xs font-semibold text-orange-500">Refunded</Text>
                                                   <Text className="text-sm font-semibold text-orange-500 mt-1">
                                                       -${invoice.total_refunded.toFixed(2)}
                                                   </Text>
                                               </View>
                                            ) : null}
                                        </View>

                                        <View className="flex-row items-start justify-between gap-4">
                                            {/* Left: action buttons */}
                                            <View className="flex-row items-center gap-3">
                                                <Pressable
                                                    onPress={() => handleRedownload(invoice)}
                                                    disabled={!invoicePayload || redownloadingInvoiceId === invoice.id}
                                                    className={`rounded-lg px-3 py-2 items-center flex-row gap-2 ${!invoicePayload || redownloadingInvoiceId === invoice.id ? 'bg-muted dark:bg-muted-dark opacity-60' : 'bg-primary'}`}
                                                >
                                                    <Ionicons name="download-outline" size={16} color="#ffffff" />
                                                    <Text className="text-white text-sm font-semibold">
                                                        {redownloadingInvoiceId === invoice.id ? 'Downloading…' : 'PDF'}
                                                    </Text>
                                                </Pressable>

                                                {invoice.payment_status === 'succeeded' && invoice.total_refunded < invoice.total ? (
                                                    <Pressable
                                                        onPress={() => {
                                                            setRefundingInvoiceId(invoice.id);
                                                            setRefundAmount((invoice.total - (invoice.total_refunded ?? 0)).toFixed(2));
                                                            setRefundReason('');
                                                        }}
                                                        className="rounded-lg px-3 py-2 items-center bg-orange-500"
                                                    >
                                                        <Text className="text-white text-sm font-semibold">Refund</Text>
                                                    </Pressable>
                                                ) : null}
                                            </View>

                                            {/* Right: refund notes */}
                                            {invoice.refunds && invoice.refunds.length > 0 ? (
                                                <View className="flex-1 items-end gap-1">
                                                    <Text className="text-xs font-semibold text-orange-500">Refund Notes</Text>
                                                    {invoice.refunds.map((refund) => (
                                                        <View key={refund.id} className="flex-row items-start gap-2">
                                                            <Text className="text-xs font-semibold text-orange-500">-${Number(refund.amount).toFixed(2)}</Text>
                                                            {refund.reason ? (
                                                                <Text className="text-xs text-muted dark:text-muted-dark text-right">{refund.reason}</Text>
                                                            ) : (
                                                                <Text className="text-xs text-muted dark:text-muted-dark italic">No note</Text>
                                                            )}
                                                        </View>
                                                    ))}
                                                </View>
                                            ) : null}
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </View>
                </View>
            </ScrollView>

            <Footer/>

            <Modal
                visible={showClientModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowClientModal(false)}
            >
                <Pressable
                    onPress={() => setShowClientModal(false)}
                    className="flex-1 bg-black/50 items-center justify-center"
                    style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                >
                    <Pressable
                        onPress={(event) => event.stopPropagation()}
                        className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                        style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                    >
                        <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                            Select Client
                        </Text>
                        <View className="flex-row items-center gap-2 bg-input dark:bg-input-dark rounded-lg border border-border dark:border-border-dark px-3 py-2 mb-4">
                            <Ionicons name="search" size={18} color={isDark ? '#94a3b8' : '#64748b'}/>
                            <TextInput
                                value={clientSearch}
                                onChangeText={setClientSearch}
                                placeholder="Search clients"
                                placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                className="flex-1 text-foreground dark:text-foreground-dark"
                            />
                        </View>

                        <ScrollView className="max-h-80">
                            <Pressable
                                onPress={() => {
                                    setSelectedClientId('');
                                    setShowClientModal(false);
                                }}
                                className="px-3 py-3 rounded-lg mb-2 bg-background dark:bg-background-dark"
                            >
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    All Clients
                                </Text>
                            </Pressable>

                            {clientsLoading ? (
                                <View className="py-6 items-center">
                                    <ActivityIndicator size="small"/>
                                </View>
                            ) : filteredClients.map((client) => (
                                <Pressable
                                    key={client.id}
                                    onPress={() => {
                                        setSelectedClientId(client.id);
                                        setShowClientModal(false);
                                    }}
                                    className={`px-3 py-3 rounded-lg mb-2 ${selectedClientId === client.id ? 'bg-primary/15 border border-primary/30' : 'bg-background dark:bg-background-dark'}`}
                                >
                                    <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                        {getClientName(client)}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </Pressable>
                </Pressable>
            </Modal>

            <Modal
                visible={showStatusModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowStatusModal(false)}
            >
                <Pressable
                    onPress={() => setShowStatusModal(false)}
                    className="flex-1 bg-black/50 items-center justify-center"
                    style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                >
                    <Pressable
                        onPress={(event) => event.stopPropagation()}
                        className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                        style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                    >
                        <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                            Select Status
                        </Text>
                        {STATUS_OPTIONS.map((option) => (
                            <Pressable
                                key={option.value}
                                onPress={() => {
                                    setSelectedStatus(option.value);
                                    setShowStatusModal(false);
                                }}
                                className={`px-3 py-3 rounded-lg mb-2 ${selectedStatus === option.value ? 'bg-primary/15 border border-primary/30' : 'bg-background dark:bg-background-dark'}`}
                            >
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {option.label}
                                </Text>
                            </Pressable>
                        ))}
                    </Pressable>
                </Pressable>
            </Modal>

            {renderCalendarModal(
                'Select Start Date',
                startDate,
                setStartDate,
                () => setStartDate(''),
                showStartDatePicker,
                () => setShowStartDatePicker(false)
            )}

            {renderCalendarModal(
                'Select End Date',
                endDate,
                setEndDate,
                () => setEndDate(''),
                showEndDatePicker,
                () => setShowEndDatePicker(false)
            )}

            <Modal
                visible={Boolean(changingStatusInvoice)}
                transparent
                animationType="fade"
                onRequestClose={() => {
                    if (!isUpdatingStatus) setChangingStatusInvoiceId(null);
                }}
            >
                <Pressable
                    onPress={() => {
                        if (!isUpdatingStatus) setChangingStatusInvoiceId(null);
                    }}
                    className="flex-1 bg-black/50 items-center justify-center"
                    style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                >
                    <Pressable
                        onPress={(event) => event.stopPropagation()}
                        className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                        style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                    >
                        <Text className={`text-lg font-bold mb-1 ${isDark ? 'text-white' : 'text-foreground'}`}>
                            Change Status
                        </Text>
                        {changingStatusInvoice ? (
                            <Text className={`text-sm mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                {changingStatusInvoice.invoice_number} — currently <Text className="font-semibold">{changingStatusInvoice.status}</Text>
                            </Text>
                        ) : null}
                        {CHANGE_STATUS_OPTIONS.map((option) => (
                            <Pressable
                                key={option.value}
                                onPress={() => handleStatusChange(option.value)}
                                disabled={isUpdatingStatus || changingStatusInvoice?.status === option.value}
                                className={`px-3 py-3 rounded-lg mb-2 flex-row items-center gap-3 ${
                                    changingStatusInvoice?.status === option.value
                                        ? 'bg-primary/15 border border-primary/30'
                                        : 'bg-background dark:bg-background-dark'
                                } ${isUpdatingStatus ? 'opacity-60' : ''}`}
                            >
                                <View className={`w-3 h-3 rounded-full border ${getStatusBadgeClasses(option.value)}`} />
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {option.label}
                                </Text>
                                {changingStatusInvoice?.status === option.value ? (
                                    <Text className="text-xs text-muted dark:text-muted-dark ml-auto">current</Text>
                                ) : null}
                            </Pressable>
                        ))}
                        {isUpdatingStatus ? (
                            <View className="py-2 items-center">
                                <ActivityIndicator size="small" />
                            </View>
                        ) : null}
                    </Pressable>
                </Pressable>
            </Modal>

            <Modal
                visible={Boolean(refundingInvoice)}
                transparent
                animationType="fade"
                onRequestClose={() => {
                    if (!isSubmittingRefund) {
                        setRefundingInvoiceId(null);
                    }
                }}
            >
                <Pressable
                    onPress={() => {
                        if (!isSubmittingRefund) {
                            setRefundingInvoiceId(null);
                        }
                    }}
                    className="flex-1 bg-black/50 items-center justify-center"
                    style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                >
                    <Pressable
                        onPress={(event) => event.stopPropagation()}
                        className={`rounded-lg p-4 m-4 w-80 border ${isDark ? 'bg-gray-800 border-border-dark' : 'bg-white border-border'}`}
                        style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                    >
                        <Text className={`text-lg font-bold mb-2 ${isDark ? 'text-white' : 'text-foreground'}`}>
                            Issue Refund
                        </Text>

                        {refundingInvoice ? (
                            <Text className={`text-sm mb-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                {refundingInvoice.invoice_number} • Max ${(refundingInvoice.total - (refundingInvoice.total_refunded ?? 0)).toFixed(2)} remaining
                            </Text>
                        ) : null}

                        <View className="gap-4">
                            <View>
                                <Text className={`text-sm font-semibold mb-2 ${isDark ? 'text-gray-200' : 'text-gray-800'}`}>
                                    Amount
                                </Text>
                                <TextInput
                                    value={refundAmount}
                                    onChangeText={setRefundAmount}
                                    placeholder="0.00"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    keyboardType="numeric"
                                    editable={!isSubmittingRefund}
                                    className="rounded-lg px-4 py-3"
                                    style={{
                                        backgroundColor: isDark ? '#374151' : '#f1f5f9',
                                        color: isDark ? '#f1f5f9' : '#1e293b',
                                        borderWidth: 1,
                                        borderColor: isDark ? '#4b5563' : '#e2e8f0',
                                    }}
                                />
                            </View>

                            <View>
                                <Text className={`text-sm font-semibold mb-2 ${isDark ? 'text-gray-200' : 'text-gray-800'}`}>
                                    Reason (optional)
                                </Text>
                                <TextInput
                                    value={refundReason}
                                    onChangeText={setRefundReason}
                                    placeholder="Add a note for this refund"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    editable={!isSubmittingRefund}
                                    multiline
                                    className="rounded-lg px-4 py-3 min-h-[96px]"
                                    style={{
                                        backgroundColor: isDark ? '#374151' : '#f1f5f9',
                                        color: isDark ? '#f1f5f9' : '#1e293b',
                                        borderWidth: 1,
                                        borderColor: isDark ? '#4b5563' : '#e2e8f0',
                                    }}
                                    textAlignVertical="top"
                                />
                            </View>
                        </View>

                        <View className="flex-row gap-3 mt-6">
                            <Pressable
                                onPress={() => setRefundingInvoiceId(null)}
                                disabled={isSubmittingRefund}
                                className="flex-1 rounded-lg p-3 items-center active:opacity-70"
                                style={{
                                    borderWidth: 1,
                                    borderColor: isDark ? '#4b5563' : '#e2e8f0',
                                    backgroundColor: isDark ? '#374151' : '#f8fafc',
                                }}
                            >
                                <Text className={`font-semibold ${isDark ? 'text-gray-200' : 'text-gray-700'}`}>Cancel</Text>
                            </Pressable>
                            <Pressable
                                onPress={handleRefund}
                                disabled={isSubmittingRefund}
                                className={`flex-1 rounded-lg p-3 items-center ${isSubmittingRefund ? 'bg-orange-500/60' : 'bg-orange-500'}`}
                            >
                                {isSubmittingRefund ? (
                                    <ActivityIndicator size="small" color="#ffffff"/>
                                ) : (
                                    <Text className="text-white font-semibold">Issue Refund</Text>
                                )}
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </SafeAreaView>
    );
}

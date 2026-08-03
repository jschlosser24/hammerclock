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

import {ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useEffect, useState} from 'react';
import {Calendar} from 'react-native-calendars';
import {useClient} from '@/hooks/useClient';
import {useJobType} from '@/hooks/useJobType';
import {useClientJobType} from '@/hooks/useClientJobType';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from '@/components/Footer';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';

export default function Tracking() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();

    const {data: clients, loading: clientsLoading, isReady: clientsReady} = useClient();
    const {jobTypes, loading: jobTypesLoading} = useJobType();
    const {overrides} = useClientJobType();
    const {
        workLogs,
        loading: logsLoading,
        fetchWorkLogs,
        insertWorkLog,
        updateWorkLog,
        deleteWorkLog,
        isReady: logsReady
    } = useWorkLog();

    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [markedDates, setMarkedDates] = useState<{ [key: string]: any }>({});
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingLogId, setEditingLogId] = useState<string | null>(null);
    const [selectedClient, setSelectedClient] = useState<string | null>(null);
    const [selectedJobType, setSelectedJobType] = useState<string | null>(null);
    const [hours, setHours] = useState('');
    const [price, setPrice] = useState('');
    const [paidAmount, setPaidAmount] = useState('');
    const [isCompleted, setIsCompleted] = useState(false);
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);
    const [showClientDropdown, setShowClientDropdown] = useState(false);
    const [showJobTypeDropdown, setShowJobTypeDropdown] = useState(false);

    // Fetch data on mount
    useEffect(() => {
        if (!clientsReady) return;

        // Fetch work logs for all clients with current month
        const currentDate = selectedDate;
        const [year, month] = currentDate.split('-');
        const startDate = `${year}-${month}-01`;
        const endDate = `${year}-${month}-31`;

        // Fetch all work logs with date range for better performance
        fetchWorkLogs('', startDate, endDate);
    }, [clientsReady]);

    // Update marked dates whenever work logs change
    useEffect(() => {
        const marked: { [key: string]: any } = {};
        workLogs.forEach((log) => {
            marked[log.work_date] = {
                marked: true,
                dotColor: '#ef4444',
                selected: log.work_date === selectedDate,
                selectedColor: log.work_date === selectedDate ? '#059669' : undefined,
            };
        });
        marked[selectedDate] = {
            ...(marked[selectedDate] || {}),
            selected: true,
            selectedColor: '#059669',
        };
        setMarkedDates(marked);
    }, [workLogs, selectedDate]);

    const getPaymentTypeForJobType = (jobTypeId: string) => {
        const jobType = jobTypes.find((j) => j.id === jobTypeId);
        return jobType?.payment_type || 'one-time';
    };

    const getEffectiveRate = (log: { job_type_id: string; price: number | null }) => {
        if (log.price !== null && log.price !== undefined) return log.price;
        const jobType = jobTypes.find((j) => j.id === log.job_type_id);
        return parseFloat(jobType?.default_price || '0');
    };

    const getClientName = (clientId: string) => {
        const client = clients.find(c => c.id === clientId);
        return client ? `${client.first_name} ${client.last_name}` : 'Unknown Client';
    };

    const selectedDateLogs = workLogs.filter(log => log.work_date === selectedDate);

    // Get all logs for the selected month
    const getMonthLogs = () => {
        const [year, month] = selectedDate.split('-');
        return workLogs.filter(log => {
            const logDate = log.work_date.substring(0, 7);
            const selectedMonth = `${year}-${month}`;
            return logDate === selectedMonth;
        });
    };

    const monthLogs = getMonthLogs();

    const calculateDayTotal = () => {
        const completed = selectedDateLogs
            .filter(log => log.is_completed)
            .reduce((total, log) => {
                const rate = getEffectiveRate(log);
                const paymentType = getPaymentTypeForJobType(log.job_type_id);
                if (paymentType === 'hourly' && log.hours) {
                    return total + (rate * log.hours);
                } else {
                    return total + rate;
                }
            }, 0);

        const total = selectedDateLogs.reduce((total, log) => {
            const rate = getEffectiveRate(log);
            const paymentType = getPaymentTypeForJobType(log.job_type_id);
            if (paymentType === 'hourly' && log.hours) {
                return total + (rate * log.hours);
            } else {
                return total + rate;
            }
        }, 0);

        return {completed, total};
    };

    const handleOpenModal = (logId?: string) => {
        if (logId) {
            const log = workLogs.find((l) => l.id === logId);
            if (log) {
                setEditingLogId(logId);
                setIsEditing(true);
                setSelectedClient(log.client_id);
                setSelectedJobType(log.job_type_id);
                setHours(log.hours?.toString() || '');
                setIsCompleted(log.is_completed);
                setNotes(log.notes || '');
                setPaidAmount(log.paid_amount?.toString() || '');
                const defaultPrice = jobTypes.find(j => j.id === log.job_type_id)?.default_price || '';
                setPrice(log.price?.toString() || defaultPrice);
            }
        } else {
            setEditingLogId(null);
            setIsEditing(false);
            setSelectedClient(null);
            setSelectedJobType(null);
            setHours('');
            setIsCompleted(false);
            setNotes('');
            setPrice('');
            setPaidAmount('');
        }
        setShowModal(true);
    };

    const handleSaveWorkLog = async () => {
        if (!selectedClient || !selectedJobType) {
            showSnackbar('Please select a client and job type', 'warning');
            return;
        }

        const paymentType = getPaymentTypeForJobType(selectedJobType);

        if (paymentType === 'hourly' && (!hours || parseFloat(hours) <= 0)) {
            showSnackbar('Please enter valid hours for hourly work', 'warning');
            return;
        }

        try {
            setSaving(true);

            if (isEditing && editingLogId) {
                // Update existing log
                await updateWorkLog(editingLogId, {
                    hours: paymentType === 'hourly' ? parseFloat(hours) : null,
                    price: price ? parseFloat(price) : null,
                    paid_amount: paidAmount ? parseFloat(paidAmount) : null,
                    is_completed: isCompleted,
                    notes: notes || null,
                    updated_at: new Date().toISOString(),
                });
            } else {
                // Create new log
                await insertWorkLog({
                    client_id: selectedClient,
                    job_type_id: selectedJobType,
                    work_date: selectedDate,
                    hours: paymentType === 'hourly' ? parseFloat(hours) : null,
                    price: price ? parseFloat(price) : null,
                    paid_amount: paidAmount ? parseFloat(paidAmount) : null,
                    is_completed: isCompleted,
                    notes: notes || null,
                });
            }

            setShowModal(false);
            // Fetch all work logs again with current month
            const [year, month] = selectedDate.split('-');
            const startDate = `${year}-${month}-01`;
            const endDate = `${year}-${month}-31`;
            await fetchWorkLogs('', startDate, endDate);
            showSnackbar(isEditing ? 'Work log updated!' : 'Work log created!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteWorkLog = async (logId: string) => {
        if (!confirm('Are you sure you want to delete this work log?')) {
            return;
        }

        try {
            setSaving(true);
            await deleteWorkLog(logId);
            // Fetch all work logs again with current month
            const [year, month] = selectedDate.split('-');
            const startDate = `${year}-${month}-01`;
            const endDate = `${year}-${month}-31`;
            await fetchWorkLogs('', startDate, endDate);
            showSnackbar('Work log deleted!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleQuickComplete = async (logId: string, currentCompletedStatus: boolean) => {
        try {
            setSaving(true);
            await updateWorkLog(logId, {
                is_completed: !currentCompletedStatus,
                updated_at: new Date().toISOString(),
            });
            // Fetch all work logs again with current month
            const [year, month] = selectedDate.split('-');
            const startDate = `${year}-${month}-01`;
            const endDate = `${year}-${month}-31`;
            await fetchWorkLogs('', startDate, endDate);
            showSnackbar(!currentCompletedStatus ? 'Work log completed!' : 'Work log marked incomplete!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDateSelect = (day: any) => {
        setSelectedDate(day.dateString);
    };

    if (clientsLoading || logsLoading) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large"/>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top', 'bottom']}>
            <View className="flex-1">
                {/* Header */}
                <View
                    className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark">
                    <View className="flex-row items-center justify-between">
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                            Work Tracking
                        </Text>
                        <View className="flex-row items-center gap-2">
                            <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-sm">
                                {(() => {
                                    const [year, month] = selectedDate.split('-');
                                    return new Date(parseInt(year), parseInt(month) - 1, 1).toLocaleDateString('en-US', {
                                        month: 'long',
                                        year: 'numeric'
                                    });
                                })()} Total:
                            </Text>
                            <Text className="text-lg font-bold">
                                <Text style={{color: '#10b981'}}>
                                        ${monthLogs
                                        .filter(log => log.is_completed)
                                        .reduce((total, log) => {
                                            const rate = getEffectiveRate(log);
                                            const paymentType = getPaymentTypeForJobType(log.job_type_id);
                                            if (paymentType === 'hourly' && log.hours) {
                                                return total + (rate * log.hours);
                                            } else {
                                                return total + rate;
                                            }
                                        }, 0).toFixed(2)}
                                    </Text>
                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}>
                                        /
                                    </Text>
                                    <Text style={{color: isDark ? '#3b82f6' : '#2563eb'}}>
                                        ${monthLogs
                                        .reduce((total, log) => {
                                            const rate = getEffectiveRate(log);
                                            const paymentType = getPaymentTypeForJobType(log.job_type_id);
                                            if (paymentType === 'hourly' && log.hours) {
                                                return total + (rate * log.hours);
                                            } else {
                                                return total + rate;
                                            }
                                        }, 0).toFixed(2)}
                                    </Text>
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Content */}
                <View className={`flex-1 ${Platform.OS === 'web' ? 'flex-row' : 'flex-col'}`}>
                    {/* Calendar - Stationary */}
                    <View className={Platform.OS === 'web' ? 'w-1/3 px-4 py-6 overflow-y-auto' : 'w-full px-4 py-6'}>
                        <Calendar
                            current={selectedDate}
                            minDate="2024-01-01"
                            maxDate="2026-12-31"
                            onDayPress={handleDateSelect}
                            markedDates={markedDates}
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
                                arrowColor: '#10b981',
                                disabledArrowColor: '#64748b',
                                monthTextColor: '#f1f5f9',
                                indicatorColor: '#10b981',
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
                    </View>

                    {/* Selected Date Work Logs - Scrollable */}
                    <View className={Platform.OS === 'web' ? 'w-2/3 flex-col' : 'w-full flex-1'}>
                        {/* Date Controls - Stationary */}
                        <View
                            className={`px-6 py-4 ${isDark ? 'bg-background-dark' : 'bg-background'} border-b ${isDark ? 'border-border-dark' : 'border-border'}`}>
                            <View className="flex-row items-center justify-between mb-4">
                                <View className="flex-1 flex-row items-center gap-3">
                                    <Pressable
                                        onPress={() => {
                                            const [year, month, day] = selectedDate.split('-');
                                            const prevDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day) - 1);
                                            setSelectedDate(prevDate.toISOString().split('T')[0]);
                                        }}
                                        className="p-2 rounded-lg active:opacity-80"
                                    >
                                        <Ionicons name="chevron-back" size={24} color={isDark ? '#10b981' : '#059669'}/>
                                    </Pressable>
                                    <View>
                                        <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                            {(() => {
                                                const [year, month, day] = selectedDate.split('-');
                                                return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toLocaleDateString('en-US', {
                                                    weekday: 'long',
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric',
                                                });
                                            })()}
                                        </Text>
                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-sm mt-1">
                                            Day Total:{' '}
                                            <Text style={{color: '#10b981'}} className="font-bold">
                                                ${calculateDayTotal().completed.toFixed(2)}
                                            </Text>
                                            <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}>
                                                /
                                            </Text>
                                            <Text style={{color: isDark ? '#3b82f6' : '#2563eb'}} className="font-bold">
                                                ${calculateDayTotal().total.toFixed(2)}
                                            </Text>
                                        </Text>
                                    </View>
                                    <Pressable
                                        onPress={() => {
                                            const [year, month, day] = selectedDate.split('-');
                                            const nextDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day) + 1);
                                            setSelectedDate(nextDate.toISOString().split('T')[0]);
                                        }}
                                        className="p-2 rounded-lg active:opacity-80"
                                    >
                                        <Ionicons name="chevron-forward" size={24}
                                                  color={isDark ? '#10b981' : '#059669'}/>
                                    </Pressable>
                                </View>
                                <Pressable
                                    onPress={() => handleOpenModal()}
                                    className="px-4 py-2 rounded-lg bg-primary active:opacity-90"
                                >
                                    <Text className="text-white font-semibold">Add Work</Text>
                                </Pressable>
                            </View>
                        </View>

                        {/* Client List - Scrollable */}
                        <ScrollView className="flex-1 px-6">
                            {selectedDateLogs.length === 0 ? (
                                <View className="py-8 items-center">
                                    <Text className="text-muted-foreground dark:text-muted-foreground-dark">
                                        No work logged for this date
                                    </Text>
                                </View>
                            ) : (
                                <View className="gap-4 py-6">
                                    {clients
                                        .filter(client => selectedDateLogs.some(log => log.client_id === client.id))
                                        .map((client) => {
                                            const clientLogs = selectedDateLogs.filter(log => log.client_id === client.id);
                                            return (
                                                <View key={client.id}
                                                      className="p-4 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark">
                                                    {/* Client Header */}
                                                    <View
                                                        className="mb-4 pb-3 border-b border-border dark:border-border-dark">
                                                        <Text style={{color: isDark ? '#10b981' : '#059669'}}
                                                              className="text-sm font-bold">
                                                            {client.first_name} {client.last_name}
                                                        </Text>
                                                    </View>

                                                    {/* Client's Jobs */}
                                                    <View className="gap-3">
                                                        {clientLogs.map((log) => {
                                                            const jobType = jobTypes.find((j) => j.id === log.job_type_id);
                                                            const paymentType = getPaymentTypeForJobType(log.job_type_id);
                                                            const isHourly = paymentType === 'hourly';

                                                            return (
                                                                <View
                                                                    key={log.id}
                                                                    className="p-3 bg-background dark:bg-background-dark rounded border border-border dark:border-border-dark"
                                                                >
                                                                    <View
                                                                        className="flex-row items-center justify-between mb-2">
                                                                        <View className="flex-row items-center gap-2">
                                                                            {!log.is_completed && (
                                                                                <View
                                                                                    className="w-2 h-2 bg-red-500 rounded-full"/>
                                                                            )}
                                                                            <Text
                                                                                style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                                                                className="font-semibold">
                                                                                {jobType?.name}
                                                                            </Text>
                                                                            {log.is_completed && (
                                                                                <View
                                                                                    className="px-2 py-0.5 bg-green-500/20 rounded">
                                                                                    <Text
                                                                                        className="text-xs text-green-500 font-semibold">
                                                                                        Completed
                                                                                    </Text>
                                                                                </View>
                                                                            )}
                                                                        </View>
                                                                        <Text
                                                                            className={`text-xs font-semibold ${isHourly ? 'text-blue-500' : 'text-green-500'}`}
                                                                        >
                                                                            {isHourly ? 'Hourly' : 'One-Time'}
                                                                        </Text>
                                                                    </View>

                                                                    <View
                                                                        className="flex-row items-center justify-between mb-2">
                                                                        <Text
                                                                            style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                                            className="text-sm">
                                                                            {isHourly && log.hours ? `${log.hours.toFixed(2)} hours` : 'One-time payment'}
                                                                        </Text>
                                                                        <View className="flex-row items-center gap-1">
                                                                            {log.price !== null && log.price !== undefined && (
                                                                                <Ionicons name="create-outline" size={12} color="#f59e0b"/>
                                                                            )}
                                                                            <Text
                                                                                style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                                                className="text-sm font-semibold">
                                                                                Price: ${isHourly && log.hours
                                                                                    ? (getEffectiveRate(log) * log.hours).toFixed(2)
                                                                                    : getEffectiveRate(log).toFixed(2)}
                                                                            </Text>
                                                                        </View>
                                                                    </View>

                                                                    {/* Paid / Outstanding */}
                                                                    {log.paid_amount != null && log.paid_amount > 0 && (() => {
                                                                        const fullPrice = isHourly && log.hours
                                                                            ? getEffectiveRate(log) * log.hours
                                                                            : getEffectiveRate(log);
                                                                        const outstanding = Math.max(0, fullPrice - log.paid_amount);
                                                                        return (
                                                                            <View className="flex-row items-center justify-between mb-2">
                                                                                <View className="flex-row items-center gap-2">
                                                                                    <View className="px-1.5 py-0.5 bg-green-500/20 rounded">
                                                                                        <Text className="text-xs text-green-500 font-semibold">
                                                                                            Paid: ${log.paid_amount.toFixed(2)}
                                                                                        </Text>
                                                                                    </View>
                                                                                    {outstanding > 0 && (
                                                                                        <View className="px-1.5 py-0.5 bg-yellow-500/20 rounded">
                                                                                            <Text className="text-xs text-yellow-600 font-semibold">
                                                                                                Due: ${outstanding.toFixed(2)}
                                                                                            </Text>
                                                                                        </View>
                                                                                    )}
                                                                                </View>
                                                                            </View>
                                                                        );
                                                                    })()}

                                                                    <View
                                                                        className="flex-row items-center justify-between gap-3">
                                                                        {log.notes ? (
                                                                            <Text
                                                                                style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                                                className="text-sm flex-1">
                                                                                Notes: {log.notes}
                                                                            </Text>
                                                                        ) : (
                                                                            <View className="flex-1"/>
                                                                        )}
                                                                        <View className="flex-row gap-2">
                                                                            <Pressable
                                                                                onPress={() => handleQuickComplete(log.id, log.is_completed)}
                                                                                className={`px-2 py-1 rounded active:opacity-80 ${log.is_completed ? 'bg-yellow-500/20' : 'bg-green-500/20'}`}
                                                                                disabled={saving}
                                                                            >
                                                                                <Text
                                                                                    className={`font-semibold text-xs ${log.is_completed ? 'text-yellow-600' : 'text-green-500'}`}>
                                                                                    {log.is_completed ? 'Mark not complete' : 'Mark complete'}
                                                                                </Text>
                                                                            </Pressable>
                                                                            <Pressable
                                                                                onPress={() => handleOpenModal(log.id)}
                                                                                className="px-2 py-1 rounded bg-blue-500/20 active:opacity-80"
                                                                                disabled={saving}
                                                                            >
                                                                                <Text
                                                                                    className="text-blue-500 font-semibold text-xs">
                                                                                    Edit
                                                                                </Text>
                                                                            </Pressable>
                                                                            <Pressable
                                                                                onPress={() => handleDeleteWorkLog(log.id)}
                                                                                className="px-2 py-1 rounded bg-red-500/20 active:opacity-80"
                                                                                disabled={saving}
                                                                            >
                                                                                <Text
                                                                                    className="text-red-500 font-semibold text-xs">
                                                                                    Delete
                                                                                </Text>
                                                                            </Pressable>
                                                                        </View>
                                                                    </View>
                                                                </View>
                                                            );
                                                        })}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                </View>
                            )}
                        </ScrollView>
                    </View>
                </View>

                {/* Add/Edit Work Modal */}
                <Modal
                    visible={showModal}
                    animationType="fade"
                    transparent={true}
                    onRequestClose={() => setShowModal(false)}
                >
                    <View className="flex-1 bg-black/50 items-center justify-center px-4">
                        <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} w-full rounded-2xl p-6 max-w-md`}>
                            <View className="flex-row items-center justify-between mb-6">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                                    {isEditing ? 'Edit Work Log' : 'Add Work Log'}
                                </Text>
                                <Pressable onPress={() => setShowModal(false)}>
                                    <Ionicons name="close" size={24} color={isDark ? '#f1f5f9' : '#0f172a'}/>
                                </Pressable>
                            </View>

                            <ScrollView>
                                {/* Client Selection */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Client
                                    </Text>
                                    <View
                                        className={`border rounded-lg overflow-hidden ${isDark ? 'border-border-dark' : 'border-border'}`}>
                                        {clients.map((client) => (
                                            <Pressable
                                                key={client.id}
                                                onPress={() => setSelectedClient(client.id)}
                                                className={`p-3 border-b ${
                                                    selectedClient === client.id
                                                        ? isDark ? 'bg-primary/20' : 'bg-primary/10'
                                                        : isDark ? 'bg-card-dark' : 'bg-card'
                                                } ${isDark ? 'border-border-dark' : 'border-border'}`}
                                            >
                                                <View className="flex-row items-center justify-between">
                                                    <Text
                                                        style={{color: selectedClient === client.id ? '#10b981' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                        className={`text-sm ${selectedClient === client.id ? 'font-bold' : ''}`}
                                                    >
                                                        {client.first_name} {client.last_name}
                                                    </Text>
                                                    {selectedClient === client.id && (
                                                        <Ionicons name="checkmark" size={20} color="#10b981"/>
                                                    )}
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>

                                {/* Job Type Selection */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Job Type
                                    </Text>
                                    <View
                                        className={`border rounded-lg overflow-hidden ${isDark ? 'border-border-dark' : 'border-border'}`}>
                                        {jobTypes.map((jobType) => (
                                            <Pressable
                                                key={jobType.id}
                                                onPress={() => {
                                                    setSelectedJobType(jobType.id);
                                                    if (!isEditing) {
                                                        setPrice(jobType.default_price);
                                                    }
                                                }}
                                                className={`p-3 border-b ${
                                                    selectedJobType === jobType.id
                                                        ? isDark ? 'bg-primary/20' : 'bg-primary/10'
                                                        : isDark ? 'bg-card-dark' : 'bg-card'
                                                } ${isDark ? 'border-border-dark' : 'border-border'}`}
                                            >
                                                <View className="flex-row items-center justify-between">
                                                    <Text
                                                        style={{color: selectedJobType === jobType.id ? '#10b981' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                        className={`text-sm ${selectedJobType === jobType.id ? 'font-bold' : ''}`}
                                                    >
                                                        {jobType.name}
                                                    </Text>
                                                    {selectedJobType === jobType.id && (
                                                        <Ionicons name="checkmark" size={20} color="#10b981"/>
                                                    )}
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>

                                {/* Hours Input (only for hourly) */}
                                {selectedJobType && getPaymentTypeForJobType(selectedJobType) === 'hourly' && (
                                    <View className="mb-4">
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                              className="text-sm font-semibold mb-2">
                                            Hours
                                        </Text>
                                        <TextInput
                                            placeholder="Enter hours"
                                            placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                            keyboardType="decimal-pad"
                                            className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                            value={hours}
                                            onChangeText={setHours}
                                            editable={!saving}
                                        />
                                    </View>
                                )}

                                {/* Price Display */}
                                {selectedJobType && (
                                    <View className="mb-4">
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                              className="text-sm font-semibold mb-2">
                                            Price
                                        </Text>
                                        <TextInput
                                            placeholder={jobTypes.find(j => j.id === selectedJobType)?.default_price || '0.00'}
                                            placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                            keyboardType="decimal-pad"
                                            className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                            value={price}
                                            onChangeText={setPrice}
                                            editable={!saving}
                                        />
                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs mt-1">
                                            Default: ${jobTypes.find(j => j.id === selectedJobType)?.default_price || '0'} — leave blank or edit to override
                                        </Text>
                                    </View>
                                )}

                                {/* Amount Paid (Deposit) */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Amount Paid
                                    </Text>
                                    <TextInput
                                        placeholder="0.00"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        keyboardType="decimal-pad"
                                        className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={paidAmount}
                                        onChangeText={setPaidAmount}
                                        editable={!saving}
                                    />
                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs mt-1">
                                        Optional — record a deposit or partial payment received
                                    </Text>
                                </View>

                                {/* Notes */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Notes
                                    </Text>
                                    <TextInput
                                        placeholder="Add notes (optional)"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        className={`px-3 py-2 rounded-lg border min-h-20 ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={notes}
                                        onChangeText={setNotes}
                                        editable={!saving}
                                        multiline={true}
                                    />
                                </View>

                                {/* Completed Checkbox */}
                                <Pressable
                                    onPress={() => setIsCompleted(!isCompleted)}
                                    className={`flex-row items-center gap-3 p-3 rounded-lg border mb-6 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                >
                                    <View
                                        className={`w-6 h-6 rounded border-2 items-center justify-center ${
                                            isCompleted
                                                ? 'bg-primary border-primary'
                                                : isDark ? 'border-border-dark' : 'border-border'
                                        }`}
                                    >
                                        {isCompleted && <Ionicons name="checkmark" size={16} color="#ffffff"/>}
                                    </View>
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm">
                                        Mark as completed
                                    </Text>
                                </Pressable>

                                {/* Action Buttons */}
                                <View className="flex-row gap-3">
                                    <Pressable
                                        onPress={() => setShowModal(false)}
                                        className={`flex-1 px-4 py-3 rounded-lg border active:opacity-80 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                        disabled={saving}
                                    >
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                              className="text-center font-semibold">
                                            Cancel
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={handleSaveWorkLog}
                                        className="flex-1 px-4 py-3 rounded-lg bg-primary active:opacity-90"
                                        disabled={saving}
                                    >
                                        <Text className="text-center text-white font-semibold">
                                            {saving ? 'Saving...' : 'Save'}
                                        </Text>
                                    </Pressable>
                                </View>
                            </ScrollView>
                        </View>
                    </View>
                </Modal>
            </View>
            <Footer/>
        </SafeAreaView>
    );
}

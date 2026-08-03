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

import {ActivityIndicator, Alert, Modal, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {useEffect, useRef, useState} from 'react';
import {Calendar} from 'react-native-calendars';
import {useClient} from '@/hooks/useClient';
import {useJobType} from '@/hooks/useJobType';
import {useClientJobType} from '@/hooks/useClientJobType';
import {useWorkLog} from '@/hooks/useWorkLog';
import {RecurrencePattern, RecurringJob, useRecurringJob} from '@/hooks/useRecurringJob';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from '@/components/Footer';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {useAuth} from '@clerk/clerk-expo';

export default function Work() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();

    const {id} = useLocalSearchParams<{ id: string }>();
    const {client, loading: clientLoading, fetchClientById, isReady: clientReady} = useClient();
    const {jobTypes, loading: jobTypesLoading} = useJobType();
    const {overrides} = useClientJobType();
    const {userId} = useAuth();
    const {
        workLogs,
        loading: logsLoading,
        fetchWorkLogs,
        insertWorkLog,
        updateWorkLog,
        deleteWorkLog,
        getWorkLogsByDate,
        isReady: logsReady
    } = useWorkLog();
    const {
        recurringJobs,
        fetchRecurringJobs,
        insertRecurringJob,
        updateRecurringJob,
        deleteRecurringJob,
        generateInstances,
    } = useRecurringJob();

    const instancesGeneratedRef = useRef(false);

    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [markedDates, setMarkedDates] = useState<{ [key: string]: any }>({});
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingLogId, setEditingLogId] = useState<string | null>(null);
    const [selectedJobType, setSelectedJobType] = useState<string | null>(null);
    const [hours, setHours] = useState('');
    const [isCompleted, setIsCompleted] = useState(false);
    const [notes, setNotes] = useState('');
    const [price, setPrice] = useState('');
    const [paidAmount, setPaidAmount] = useState('');
    const [saving, setSaving] = useState(false);

    // Recurring jobs UI state
    const [showRecurringSection, setShowRecurringSection] = useState(false);
    const [showRecurringModal, setShowRecurringModal] = useState(false);
    const [isEditingRecurring, setIsEditingRecurring] = useState(false);
    const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);
    const [recurringJobType, setRecurringJobType] = useState<string | null>(null);
    const [recurringPattern, setRecurringPattern] = useState<RecurrencePattern>('weekly');
    const [recurringStartDate, setRecurringStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [recurringEndDate, setRecurringEndDate] = useState('');
    const [recurringPrice, setRecurringPrice] = useState('');
    const [recurringNotes, setRecurringNotes] = useState('');
    const [recurringIsActive, setRecurringIsActive] = useState(true);
    const [savingRecurring, setSavingRecurring] = useState(false);

    // Fetch data on mount
    useEffect(() => {
        if (!id || !clientReady) return;
        fetchClientById(id);
        fetchWorkLogs(id);
        fetchRecurringJobs(id);
    }, [id, clientReady]);

    // Generate recurring instances once after initial load
    useEffect(() => {
        if (!id || !logsReady || instancesGeneratedRef.current) return;
        instancesGeneratedRef.current = true;
        generateInstances(id).then(() => fetchWorkLogs(id)).catch(() => {/* silently ignore instance gen errors */
        });
    }, [id, logsReady]);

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
        // Check if there's an override for this client/job type combo
        const override = overrides.find((o) => o.job_type_id === jobTypeId);
        if (override?.payment_type) {
            return override.payment_type;
        }
        // Otherwise use the default from job_type
        const jobType = jobTypes.find((j) => j.id === jobTypeId);
        return jobType?.payment_type || 'one-time';
    };

    const getEffectiveRate = (log: { job_type_id: string; price: number | null }) => {
        if (log.price !== null && log.price !== undefined) return log.price;
        const jobType = jobTypes.find((j) => j.id === log.job_type_id);
        return parseFloat(jobType?.default_price || '0');
    };

    const getRecurringEffectiveRate = (job: RecurringJob) => {
        if (job.price !== null && job.price !== undefined) return job.price;
        const jobType = jobTypes.find((j) => j.id === job.job_type_id);
        return parseFloat(jobType?.default_price || '0');
    };

    const selectedDateLogs = getWorkLogsByDate(selectedDate);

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

    const calculateMonthTotal = () => {
        const currentMonth = new Date(selectedDate).getMonth();
        const currentYear = new Date(selectedDate).getFullYear();

        const completed = workLogs
            .filter(log => log.is_completed)
            .reduce((total, log) => {
                const logDate = new Date(log.work_date);
                if (logDate.getMonth() !== currentMonth || logDate.getFullYear() !== currentYear) {
                    return total;
                }
                const rate = getEffectiveRate(log);
                const paymentType = getPaymentTypeForJobType(log.job_type_id);
                if (paymentType === 'hourly' && log.hours) {
                    return total + (rate * log.hours);
                } else {
                    return total + rate;
                }
            }, 0);

        const total = workLogs.reduce((total, log) => {
            const logDate = new Date(log.work_date);
            if (logDate.getMonth() !== currentMonth || logDate.getFullYear() !== currentYear) {
                return total;
            }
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
                setSelectedJobType(log.job_type_id);
                setHours(log.hours?.toString() || '');
                setIsCompleted(log.is_completed);
                setNotes(log.notes || '');
                setPaidAmount(log.paid_amount?.toString() || '');
                // Load saved price, or fall back to job type default
                const defaultPrice = jobTypes.find(j => j.id === log.job_type_id)?.default_price || '';
                setPrice(log.price?.toString() || defaultPrice);
            }
        } else {
            setEditingLogId(null);
            setIsEditing(false);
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
        if (!id || !selectedJobType) {
            showSnackbar('Please select a job type', 'warning');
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
                    client_id: id,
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
            await fetchWorkLogs(id);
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
            await fetchWorkLogs(id);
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
            await fetchWorkLogs(id);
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

    const RECURRENCE_PATTERNS: { label: string; value: RecurrencePattern }[] = [
        {label: 'Daily', value: 'daily'},
        {label: 'Weekly', value: 'weekly'},
        {label: 'Bi-Weekly', value: 'bi-weekly'},
        {label: 'Monthly', value: 'monthly'},
    ];

    const resetRecurringModal = () => {
        setIsEditingRecurring(false);
        setEditingRecurringId(null);
        setRecurringJobType(null);
        setRecurringPattern('weekly');
        setRecurringStartDate(new Date().toISOString().split('T')[0]);
        setRecurringEndDate('');
        setRecurringPrice('');
        setRecurringNotes('');
        setRecurringIsActive(true);
    };

    const handleOpenRecurringModal = (recurringJob?: RecurringJob) => {
        if (recurringJob) {
            setIsEditingRecurring(true);
            setEditingRecurringId(recurringJob.id);
            setRecurringJobType(recurringJob.job_type_id);
            setRecurringPattern(recurringJob.recurrence_pattern);
            setRecurringStartDate(recurringJob.start_date);
            setRecurringEndDate(recurringJob.end_date || '');
            const defaultPrice = jobTypes.find((j) => j.id === recurringJob.job_type_id)?.default_price || '';
            setRecurringPrice(recurringJob.price?.toString() || defaultPrice);
            setRecurringNotes(recurringJob.notes || '');
            setRecurringIsActive(recurringJob.is_active);
        } else {
            resetRecurringModal();
        }
        setShowRecurringModal(true);
    };

    const handleSaveRecurringJob = async () => {
        if (!id || !recurringJobType) {
            showSnackbar('Please select a job type', 'warning');
            return;
        }
        if (!recurringStartDate) {
            showSnackbar('Please enter a start date', 'warning');
            return;
        }
        if (!userId) {
            showSnackbar('User not loaded', 'error');
            return;
        }

        try {
            setSavingRecurring(true);

            if (isEditingRecurring && editingRecurringId) {
                await updateRecurringJob(editingRecurringId, {
                    job_type_id: recurringJobType,
                    price: recurringPrice ? parseFloat(recurringPrice) : null,
                    recurrence_pattern: recurringPattern,
                    start_date: recurringStartDate,
                    end_date: recurringEndDate || null,
                    notes: recurringNotes || null,
                    is_active: recurringIsActive,
                });
                // Regenerate instances then refresh
                instancesGeneratedRef.current = false;
                await generateInstances(id);
                showSnackbar('Recurring job updated!', 'success');
            } else {
                await insertRecurringJob({
                    client_id: id,
                    clerk_id: userId,
                    job_type_id: recurringJobType,
                    price: recurringPrice ? parseFloat(recurringPrice) : null,
                    recurrence_pattern: recurringPattern,
                    start_date: recurringStartDate,
                    end_date: recurringEndDate || null,
                    notes: recurringNotes || null,
                    is_active: recurringIsActive,
                });
                instancesGeneratedRef.current = false;
                await generateInstances(id);
                showSnackbar('Recurring job created!', 'success');
            }

            await fetchWorkLogs(id);
            setShowRecurringModal(false);
            resetRecurringModal();
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSavingRecurring(false);
        }
    };

    const handleDeleteRecurringJob = async (recurringJob: RecurringJob) => {
        const doDelete = Platform.OS === 'web'
            ? confirm(`Delete recurring job "${jobTypes.find(j => j.id === recurringJob.job_type_id)?.name || 'this job'}"? Future unlogged instances will also be removed.`)
            : await new Promise<boolean>((resolve) => {
                Alert.alert(
                    'Delete Recurring Job',
                    `Delete "${jobTypes.find(j => j.id === recurringJob.job_type_id)?.name || 'this job'}"? Future unlogged instances will also be removed.`,
                    [
                        {text: 'Cancel', style: 'cancel', onPress: () => resolve(false)},
                        {text: 'Delete', style: 'destructive', onPress: () => resolve(true)},
                    ]
                );
            });

        if (!doDelete) return;

        try {
            setSavingRecurring(true);
            await deleteRecurringJob(recurringJob.id);
            await fetchWorkLogs(id);
            showSnackbar('Recurring job deleted!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSavingRecurring(false);
        }
    };

    if (clientLoading || logsLoading) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large"/>
                </View>
            </SafeAreaView>
        );
    }

    if (!client) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center p-4">
                    <Text className="text-foreground dark:text-foreground-dark">Client not found</Text>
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
                        <View className="flex-row items-baseline gap-2">
                            <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                                Work Tracking
                            </Text>
                        </View>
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
                                    ${calculateMonthTotal().completed.toFixed(2)}
                                </Text>
                                <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}>
                                    /
                                </Text>
                                <Text style={{color: isDark ? '#3b82f6' : '#2563eb'}}>
                                    ${calculateMonthTotal().total.toFixed(2)}
                                </Text>
                            </Text>
                        </View>
                    </View>
                </View>

                {/* Content */}
                <View className={`flex-1 ${Platform.OS === 'web' ? 'flex-row' : 'flex-col'}`}>
                    <View className={Platform.OS === 'web' ? 'w-1/3 px-4 py-6' : 'w-full px-4 py-6'}>
                        <ScrollView className={Platform.OS === 'web' ? 'flex-1' : undefined}>
                            {/* Calendar - Stationary */}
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

                            {/* Recurring Jobs Section */}
                            <View className="pt-4">
                                <Pressable
                                    onPress={() => setShowRecurringSection(!showRecurringSection)}
                                    className={`flex-row items-center justify-between p-3 rounded-lg border ${isDark ? 'border-border-dark bg-card-dark' : 'border-border bg-card'}`}
                                >
                                    <View className="flex-row items-center gap-2">
                                        <Ionicons name="repeat-outline" size={18} color="#a855f7"/>
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="font-semibold text-sm">
                                            Recurring Jobs ({recurringJobs.filter(j => j.is_active).length} active)
                                        </Text>
                                    </View>
                                    <Ionicons
                                        name={showRecurringSection ? 'chevron-up' : 'chevron-down'}
                                        size={18}
                                        color={isDark ? '#94a3b8' : '#64748b'}
                                    />
                                </Pressable>

                                {showRecurringSection && (
                                    <View className={`mt-2 rounded-lg border ${isDark ? 'border-border-dark' : 'border-border'}`}>
                                        {recurringJobs.length === 0 ? (
                                            <View className="p-4 items-center">
                                                <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-sm text-center">
                                                    No recurring jobs yet
                                                </Text>
                                            </View>
                                        ) : (
                                            recurringJobs.map((rj) => {
                                                const jobTypeName = jobTypes.find(j => j.id === rj.job_type_id)?.name || 'Unknown';
                                                const patternLabel = RECURRENCE_PATTERNS.find(p => p.value === rj.recurrence_pattern)?.label || rj.recurrence_pattern;
                                                const recurringRate = getRecurringEffectiveRate(rj);
                                                return (
                                                    <View key={rj.id} className={`p-3 border-b ${isDark ? 'border-border-dark bg-card-dark' : 'border-border bg-card'}`}>
                                                        <View className="flex-row items-start justify-between">
                                                            <View className="flex-1 mr-2">
                                                                <View className="flex-row items-center gap-2 mb-1">
                                                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="font-semibold text-sm">
                                                                        {jobTypeName}
                                                                    </Text>
                                                                    {!rj.is_active && (
                                                                        <View className="px-1.5 py-0.5 bg-gray-500/20 rounded">
                                                                            <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs">
                                                                                Inactive
                                                                            </Text>
                                                                        </View>
                                                                    )}
                                                                </View>
                                                                <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs">
                                                                    {patternLabel} · From {rj.start_date}{rj.end_date ? ` to ${rj.end_date}` : ''}
                                                                </Text>
                                                                <View className="flex-row items-center gap-1 mt-0.5">
                                                                    {rj.price !== null && rj.price !== undefined && (
                                                                        <Ionicons name="create-outline" size={12} color="#f59e0b"/>
                                                                    )}
                                                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs">
                                                                        Price: ${recurringRate.toFixed(2)}
                                                                    </Text>
                                                                </View>
                                                                {rj.notes ? (
                                                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs mt-0.5">
                                                                        {rj.notes}
                                                                    </Text>
                                                                ) : null}
                                                            </View>
                                                            <View className="flex-row gap-1">
                                                                <Pressable
                                                                    onPress={() => handleOpenRecurringModal(rj)}
                                                                    className="px-2 py-1 rounded bg-blue-500/20 active:opacity-80"
                                                                    disabled={savingRecurring}
                                                                >
                                                                    <Text className="text-blue-500 font-semibold text-xs">Edit</Text>
                                                                </Pressable>
                                                                <Pressable
                                                                    onPress={() => handleDeleteRecurringJob(rj)}
                                                                    className="px-2 py-1 rounded bg-red-500/20 active:opacity-80"
                                                                    disabled={savingRecurring}
                                                                >
                                                                    <Text className="text-red-500 font-semibold text-xs">Delete</Text>
                                                                </Pressable>
                                                            </View>
                                                        </View>
                                                    </View>
                                                );
                                            })
                                        )}
                                        <Pressable
                                            onPress={() => handleOpenRecurringModal()}
                                            className="flex-row items-center justify-center gap-2 p-3 active:opacity-80"
                                            disabled={savingRecurring}
                                        >
                                            <Ionicons name="add-circle-outline" size={18} color="#a855f7"/>
                                            <Text style={{color: '#a855f7'}} className="font-semibold text-sm">
                                                Add Recurring Job
                                            </Text>
                                        </Pressable>
                                    </View>
                                )}
                            </View>
                        </ScrollView>
                    </View>

                    {/* Selected Date Work Logs - Scrollable */}
                    <View className={Platform.OS === 'web' ? 'w-2/3 flex-col' : 'w-full flex-1'}>
                        {/* Date Controls - Stationary */}
                        <View
                            className={`px-6 py-4 ${isDark ? 'bg-background-dark' : 'bg-background'} border-b ${isDark ? 'border-border-dark' : 'border-border'}`}>
                            <View className="flex-row items-center justify-between mb-4">
                                <View className="flex-row items-center gap-3 min-w-0">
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
                                    <View className="min-w-0">
                                        <Text numberOfLines={1} className="text-lg font-bold text-foreground dark:text-foreground-dark">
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
                                        <Text numberOfLines={1} style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-sm mt-1">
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

                        {/* Work Logs List - Scrollable */}
                        <ScrollView className="flex-1 px-6">
                            {selectedDateLogs.length === 0 ? (
                                <View className="py-8 items-center">
                                    <Text className="text-muted-foreground dark:text-muted-foreground-dark">
                                        No work logged for this date
                                    </Text>
                                </View>
                            ) : (
                                <View className="gap-4 py-6">
                                    {selectedDateLogs.map((log) => {
                                        const jobType = jobTypes.find((j) => j.id === log.job_type_id);
                                        const paymentType = getPaymentTypeForJobType(log.job_type_id);
                                        const isHourly = paymentType === 'hourly';

                                        return (
                                            <View
                                                key={log.id}
                                                className="p-4 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark"
                                            >
                                                <View className="flex-row items-center justify-between mb-2">
                                                    <View className="flex-row items-center gap-2">
                                                        {!log.is_completed && (
                                                            <View className="w-2 h-2 bg-red-500 rounded-full"/>
                                                        )}
                                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                                              className="font-semibold">
                                                            {jobType?.name}
                                                        </Text>
                                                        {log.is_completed && (
                                                            <View className="px-2 py-0.5 bg-green-500/20 rounded">
                                                                <Text className="text-xs text-green-500 font-semibold">
                                                                    Completed
                                                                </Text>
                                                            </View>
                                                        )}
                                                        {log.recurring_job_id && (
                                                            <View className="px-2 py-0.5 bg-purple-500/20 rounded">
                                                                <View className="flex-row items-center gap-1">
                                                                    <Ionicons name="repeat-outline" size={12} color="#a855f7"/>
                                                                    <Text className="text-xs font-semibold" style={{color: '#a855f7'}}>
                                                                        Recurring
                                                                    </Text>
                                                                </View>
                                                            </View>
                                                        )}
                                                    </View>
                                                    <Text
                                                        className={`text-xs font-semibold ${isHourly ? 'text-blue-500' : 'text-green-500'}`}
                                                    >
                                                        {isHourly ? 'Hourly' : 'One-Time'}
                                                    </Text>
                                                </View>

                                                <View className="flex-row items-center justify-between mb-2">
                                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                          className="text-sm">
                                                        {isHourly && log.hours ? `${log.hours.toFixed(2)} hours` : 'One-time payment'}
                                                    </Text>
                                                    <View className="flex-row items-center gap-1">
                                                        {log.price !== null && log.price !== undefined && (
                                                            <Ionicons name="create-outline" size={12} color="#f59e0b"/>
                                                        )}
                                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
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
                                                        <View className="flex-row items-center gap-2 mb-2">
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
                                                    );
                                                })()}

                                                {isHourly && log.hours && (
                                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                          className="text-sm mb-2">
                                                        Hours: {log.hours.toFixed(2)}
                                                    </Text>
                                                )}

                                                <View className="flex-row items-center justify-between gap-3">
                                                    {log.notes ? (
                                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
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
                                                    // Pre-populate price with default when picking a new job type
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

                                {/* Price Input */}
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
                                            Default:
                                            ${jobTypes.find(j => j.id === selectedJobType)?.default_price || '0'} —
                                            leave blank or edit to override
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

                {/* Recurring Job Modal */}
                <Modal
                    visible={showRecurringModal}
                    animationType="fade"
                    transparent={true}
                    onRequestClose={() => {
                        setShowRecurringModal(false);
                        resetRecurringModal();
                    }}
                >
                    <View className="flex-1 bg-black/50 items-center justify-center px-4">
                        <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} w-full rounded-2xl p-6 max-w-md`}>
                            <View className="flex-row items-center justify-between mb-6">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                                    {isEditingRecurring ? 'Edit Recurring Job' : 'New Recurring Job'}
                                </Text>
                                <Pressable onPress={() => {
                                    setShowRecurringModal(false);
                                    resetRecurringModal();
                                }}>
                                    <Ionicons name="close" size={24} color={isDark ? '#f1f5f9' : '#0f172a'}/>
                                </Pressable>
                            </View>

                            <ScrollView>
                                {/* Job Type */}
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
                                                    setRecurringJobType(jobType.id);
                                                    if (!isEditingRecurring) {
                                                        setRecurringPrice(jobType.default_price);
                                                    }
                                                }}
                                                className={`p-3 border-b ${recurringJobType === jobType.id ? (isDark ? 'bg-primary/20' : 'bg-primary/10') : (isDark ? 'bg-card-dark' : 'bg-card')} ${isDark ? 'border-border-dark' : 'border-border'}`}
                                            >
                                                <View className="flex-row items-center justify-between">
                                                    <Text
                                                        style={{color: recurringJobType === jobType.id ? '#10b981' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                        className={`text-sm ${recurringJobType === jobType.id ? 'font-bold' : ''}`}
                                                    >
                                                        {jobType.name}
                                                    </Text>
                                                    {recurringJobType === jobType.id && (
                                                        <Ionicons name="checkmark" size={20} color="#10b981"/>
                                                    )}
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>

                                {/* Price */}
                                {recurringJobType && (
                                    <View className="mb-4">
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm font-semibold mb-2">
                                            Price
                                        </Text>
                                        <TextInput
                                            placeholder={jobTypes.find((j) => j.id === recurringJobType)?.default_price || '0.00'}
                                            placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                            keyboardType="decimal-pad"
                                            className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                            value={recurringPrice}
                                            onChangeText={setRecurringPrice}
                                            editable={!savingRecurring}
                                        />
                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-xs mt-1">
                                            Default: ${jobTypes.find((j) => j.id === recurringJobType)?.default_price || '0'} — leave blank to follow job type default
                                        </Text>
                                    </View>
                                )}

                                {/* Recurrence Pattern */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Repeat
                                    </Text>
                                    <View
                                        className={`border rounded-lg overflow-hidden ${isDark ? 'border-border-dark' : 'border-border'}`}>
                                        {RECURRENCE_PATTERNS.map((p) => (
                                            <Pressable
                                                key={p.value}
                                                onPress={() => setRecurringPattern(p.value)}
                                                className={`p-3 border-b ${recurringPattern === p.value ? (isDark ? 'bg-primary/20' : 'bg-primary/10') : (isDark ? 'bg-card-dark' : 'bg-card')} ${isDark ? 'border-border-dark' : 'border-border'}`}
                                            >
                                                <View className="flex-row items-center justify-between">
                                                    <Text
                                                        style={{color: recurringPattern === p.value ? '#10b981' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                        className={`text-sm ${recurringPattern === p.value ? 'font-bold' : ''}`}
                                                    >
                                                        {p.label}
                                                    </Text>
                                                    {recurringPattern === p.value && (
                                                        <Ionicons name="checkmark" size={20} color="#10b981"/>
                                                    )}
                                                </View>
                                            </Pressable>
                                        ))}
                                    </View>
                                </View>

                                {/* Start Date */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Start Date (YYYY-MM-DD)
                                    </Text>
                                    <TextInput
                                        placeholder="e.g. 2026-01-06"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={recurringStartDate}
                                        onChangeText={setRecurringStartDate}
                                        editable={!savingRecurring}
                                    />
                                </View>

                                {/* End Date */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        End Date (optional, YYYY-MM-DD)
                                    </Text>
                                    <TextInput
                                        placeholder="Leave blank for no end"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={recurringEndDate}
                                        onChangeText={setRecurringEndDate}
                                        editable={!savingRecurring}
                                    />
                                </View>

                                {/* Notes */}
                                <View className="mb-4">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Notes (optional)
                                    </Text>
                                    <TextInput
                                        placeholder="Add notes for all instances"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        className={`px-3 py-2 rounded-lg border min-h-16 ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={recurringNotes}
                                        onChangeText={setRecurringNotes}
                                        editable={!savingRecurring}
                                        multiline={true}
                                    />
                                </View>

                                {/* Active Toggle */}
                                <Pressable
                                    onPress={() => setRecurringIsActive(!recurringIsActive)}
                                    className={`flex-row items-center gap-3 p-3 rounded-lg border mb-6 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                >
                                    <View
                                        className={`w-6 h-6 rounded border-2 items-center justify-center ${recurringIsActive ? 'bg-primary border-primary' : (isDark ? 'border-border-dark' : 'border-border')}`}>
                                        {recurringIsActive && <Ionicons name="checkmark" size={16} color="#ffffff"/>}
                                    </View>
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm">
                                        Active (generates instances)
                                    </Text>
                                </Pressable>

                                {/* Action Buttons */}
                                <View className="flex-row gap-3">
                                    <Pressable
                                        onPress={() => {
                                            setShowRecurringModal(false);
                                            resetRecurringModal();
                                        }}
                                        className={`flex-1 px-4 py-3 rounded-lg border active:opacity-80 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                        disabled={savingRecurring}
                                    >
                                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                              className="text-center font-semibold">
                                            Cancel
                                        </Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={handleSaveRecurringJob}
                                        className="flex-1 px-4 py-3 rounded-lg bg-primary active:opacity-90"
                                        disabled={savingRecurring}
                                    >
                                        <Text className="text-center text-white font-semibold">
                                            {savingRecurring ? 'Saving...' : 'Save'}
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

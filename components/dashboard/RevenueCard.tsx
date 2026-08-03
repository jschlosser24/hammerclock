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

import {ActivityIndicator, Modal, Platform, Pressable, Text, View} from 'react-native';
import {useEffect, useState} from 'react';
import {Calendar} from 'react-native-calendars';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useJobType} from '@/hooks/useJobType';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';
import {formatDateDisplay, getStartOfCurrentMonth, getTodayDate} from '@/lib/dateUtils';

interface RevenueCardProps {
    onEdit?: () => void;
}

export default function RevenueCard({onEdit}: RevenueCardProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {workLogs, loading, fetchWorkLogs, isReady} = useWorkLog();
    const {jobTypes} = useJobType();
    const [revenue, setRevenue] = useState({completed: 0, total: 0});
    const [startDate, setStartDate] = useState(getStartOfCurrentMonth());
    const [endDate, setEndDate] = useState(getTodayDate());
    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);

    // Initial fetch when component mounts
    useEffect(() => {
        if (!isReady) return;
        fetchWorkLogs('', getStartOfCurrentMonth(), getTodayDate());
    }, [isReady]);

    // Fetch when dates change
    useEffect(() => {
        // Fetch work logs for the date range
        fetchWorkLogs('', startDate, endDate);
    }, [startDate, endDate]);

    useEffect(() => {
        // Calculate revenue
        let collected = 0;
        let total = 0;

        workLogs.forEach(log => {
            const jobType = jobTypes.find(j => j.id === log.job_type_id);
            if (!jobType) return;

            const price = log.hours && jobType.payment_type === 'hourly'
                ? parseFloat(jobType.default_price || '0') * log.hours
                : parseFloat(jobType.default_price || '0');

            total += price;

            if (log.paid_amount != null && log.paid_amount > 0) {
                // A deposit/partial payment was recorded — use that as collected amount
                collected += log.paid_amount;
            } else if (log.is_completed) {
                // No deposit, but job is complete — full price collected
                collected += price;
            }
        });

        setRevenue({completed: collected, total});
    }, [workLogs, jobTypes]);


    if (loading) {
        return (
            <View
                className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                <ActivityIndicator size="large"/>
            </View>
        );
    }

    return (
        <>
            <View style={Platform.OS === 'web' ? {flex: 1} : undefined}
                  className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                <View className="flex-row items-center justify-between mb-4 gap-4">
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                        Revenue
                    </Text>
                    <View className="flex-1 flex-row gap-2 items-center">
                        <Pressable
                            onPress={() => setShowStartPicker(true)}
                            className="flex-1"
                        >
                            <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                Start
                            </Text>
                            <View
                                className="px-2 py-1 bg-input dark:bg-input-dark border border-border dark:border-border-dark rounded flex-row items-center justify-between">
                                <Text className="text-xs text-foreground dark:text-foreground-dark">
                                    {formatDateDisplay(startDate)}
                                </Text>
                                <Ionicons name="calendar" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                            </View>
                        </Pressable>
                        <Pressable
                            onPress={() => setShowEndPicker(true)}
                            className="flex-1"
                        >
                            <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                End
                            </Text>
                            <View
                                className="px-2 py-1 bg-input dark:bg-input-dark border border-border dark:border-border-dark rounded flex-row items-center justify-between">
                                <Text className="text-xs text-foreground dark:text-foreground-dark">
                                    {formatDateDisplay(endDate)}
                                </Text>
                                <Ionicons name="calendar" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                            </View>
                        </Pressable>
                    </View>
                </View>

                <View className="gap-3">
                    <View className="p-3 rounded-lg bg-background dark:bg-background-dark">
                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark mb-1">
                            Collected (Completed + Deposits)
                        </Text>
                        <Text className="text-2xl font-bold text-green-500">
                            ${revenue.completed.toFixed(2)}
                        </Text>
                    </View>
                    <View className="p-3 rounded-lg bg-background dark:bg-background-dark">
                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark mb-1">
                            Total (Including Pending)
                        </Text>
                        <Text className="text-2xl font-bold text-blue-500">
                            ${revenue.total.toFixed(2)}
                        </Text>
                    </View>
                </View>
            </View>

            {/* Start Date Picker Modal */}
            <Modal
                visible={showStartPicker}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowStartPicker(false)}
            >
                <Pressable
                    onPress={() => setShowStartPicker(false)}
                    className="flex-1 bg-black/50 items-center justify-center"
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
                                setShowStartPicker(false);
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
                            onPress={() => setShowStartPicker(false)}
                            className="mt-4 bg-primary rounded-lg p-3 items-center"
                        >
                            <Text className="text-white font-semibold">Done</Text>
                        </Pressable>
                    </Pressable>
                </Pressable>
            </Modal>

            {/* End Date Picker Modal */}
            <Modal
                visible={showEndPicker}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowEndPicker(false)}
            >
                <Pressable
                    onPress={() => setShowEndPicker(false)}
                    className="flex-1 bg-black/50 items-center justify-center"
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
                                setShowEndPicker(false);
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
                            onPress={() => setShowEndPicker(false)}
                            className="mt-4 bg-primary rounded-lg p-3 items-center"
                        >
                            <Text className="text-white font-semibold">Done</Text>
                        </Pressable>
                    </Pressable>
                </Pressable>
            </Modal>
        </>
    );
}


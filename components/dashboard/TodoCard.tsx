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

import {Modal, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {useCallback, useEffect, useState} from 'react';
import {useRouter} from 'expo-router';
import {Calendar} from 'react-native-calendars';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useClient} from '@/hooks/useClient';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';
import {Client, JobType, WorkLog} from '@/lib/types';


interface TodoCardProps {
    onEdit?: (logId: string) => void;
    workLogs: WorkLog[];
    jobTypes: JobType[];
    clients?: Client[];
}

export default function TodoCard({onEdit, workLogs, jobTypes, clients: propClients}: TodoCardProps) {
    const router = useRouter();
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {updateWorkLog} = useWorkLog();
    const {data: hookClients} = useClient();

    // Use passed clients or fall back to hook
    const clients = propClients ?? hookClients;

    const [selectedDate, setSelectedDate] = useState(() => {
        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth() + 1;
        const day = today.getDate();
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    });
    const [todayLogs, setTodayLogs] = useState<WorkLog[]>([]);
    const [saving, setSaving] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);

    // Filter for logs on selected date
    useEffect(() => {
        const logsForDate = workLogs.filter(log => log.work_date === selectedDate && !log.is_completed);
        setTodayLogs(logsForDate);
    }, [workLogs, selectedDate]);


    // Group todos by client
    const groupedByClient = useCallback(() => {
        const grouped: { [clientId: string]: WorkLog[] } = {};
        todayLogs.forEach(log => {
            if (!grouped[log.client_id]) {
                grouped[log.client_id] = [];
            }
            grouped[log.client_id].push(log);
        });
        return grouped;
    }, [todayLogs]);

    const handleDateChange = (days: number) => {
        // Parse the date string manually to avoid timezone issues
        const [year, month, day] = selectedDate.split('-').map(Number);
        const dateObj = new Date(year, month - 1, day);

        // Add or subtract days
        dateObj.setDate(dateObj.getDate() + days);

        // Format back to YYYY-MM-DD
        const newYear = dateObj.getFullYear();
        const newMonth = dateObj.getMonth() + 1;
        const newDay = dateObj.getDate();

        const newDateStr = `${newYear}-${String(newMonth).padStart(2, '0')}-${String(newDay).padStart(2, '0')}`;
        setSelectedDate(newDateStr);
    };

    const handleOpenDatePicker = () => {
        setShowDatePicker(true);
    };


    const handleToggleComplete = async (logId: string, currentStatus: boolean) => {
        try {
            setSaving(true);
            await updateWorkLog(logId, {
                is_completed: !currentStatus,
                updated_at: new Date().toISOString(),
            });
            // Note: Data refresh will be handled by Dashboard
        } catch (error) {
            // Error handled silently
        } finally {
            setSaving(false);
        }
    };

    const getJobTypeName = (jobTypeId: string): string => {
        return jobTypes.find(j => j.id === jobTypeId)?.name || 'Unknown';
    };

    const getClientInfo = (clientId: string): { name: string; phone: string; address: string } => {
        const client = clients.find(c => c.id === clientId);
        let address = '';
        if (client) {
            const street = client.first_street || '';
            const secondStreet = client.second_street ? `, ${client.second_street}` : '';
            const city = client.city || '';
            const state = client.state || '';
            const zip = client.zip || '';
            address = `${street}${secondStreet} ${city} ${state} ${zip}`.trim();
        }
        return {
            name: client ? `${client.first_name} ${client.last_name}` : 'Unknown Client',
            phone: client?.phone || 'N/A',
            address: address || 'N/A'
        };
    };


    return (
        <View style={Platform.OS === 'web' ? {flex: 1} : undefined}
              className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
            <View className="flex-row items-center justify-between mb-4">
                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                    To-Do
                </Text>
            </View>

            {/* Date Navigation */}
            <View className="flex-row items-center justify-between mb-4 gap-2">
                <Pressable
                    onPress={() => handleDateChange(-1)}
                    className="p-2 rounded-lg active:opacity-80"
                >
                    <Ionicons name="chevron-back" size={20} color={isDark ? '#10b981' : '#059669'}/>
                </Pressable>

                <Pressable
                    onPress={handleOpenDatePicker}
                    className={`flex-1 px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark border-border-dark' : 'bg-input border-border'}`}
                >
                    <Text className="text-center text-foreground dark:text-foreground-dark text-sm font-semibold">
                        {(() => {
                            const [year, month, day] = selectedDate.split('-').map(Number);
                            const date = new Date(year, month - 1, day);
                            return date.toLocaleDateString('en-US', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                            });
                        })()}
                    </Text>
                </Pressable>

                <Pressable
                    onPress={() => handleDateChange(1)}
                    className="p-2 rounded-lg active:opacity-80"
                >
                    <Ionicons name="chevron-forward" size={20} color={isDark ? '#10b981' : '#059669'}/>
                </Pressable>
            </View>

            {todayLogs.length === 0 ? (
                <View className="items-center py-8">
                    <Ionicons name="checkmark-done" size={32} color={isDark ? '#10b981' : '#059669'}/>
                    <Text className="text-foreground dark:text-foreground-dark mt-2">
                        All tasks completed!
                    </Text>
                </View>
            ) : (
                <ScrollView className="max-h-64">
                    {Object.entries(groupedByClient()).map(([clientId, clientLogs]) => {
                        const clientInfo = getClientInfo(clientId);
                        return (
                            <View key={clientId}
                                  className={`mb-3 rounded-lg border overflow-hidden ${isDark ? 'bg-background-dark border-border-dark' : 'bg-background border-border'}`}>
                                {/* Client Header */}
                                <View className="p-3 border-b flex-row items-start justify-between"
                                      style={{borderColor: isDark ? '#374151' : '#e5e7eb'}}>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                                            {clientInfo.name}
                                        </Text>
                                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                                            {clientInfo.phone}
                                        </Text>
                                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                                            {clientInfo.address}
                                        </Text>
                                    </View>
                                    <Pressable
                                        onPress={() => router.push({
                                            pathname: '/(client)/client/(tabs)/profile',
                                            params: {id: clientId}
                                        })}
                                        style={{backgroundColor: '#3e3203'}}
                                        className="ml-2 p-2 rounded-lg active:opacity-80"
                                    >
                                        <Ionicons name="open-outline" size={16} color="#f59e0b"/>
                                    </Pressable>
                                </View>

                                {/* Client's Todos */}
                                <View className="gap-2 p-3">
                                    {clientLogs.map((log) => (
                                        <View key={log.id} className="flex-row items-center justify-between">
                                            <View className="flex-1">
                                                <Text
                                                    className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                                                    {getJobTypeName(log.job_type_id)}
                                                </Text>
                                                {log.hours && (
                                                    <Text
                                                        className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                                                        {log.hours.toFixed(2)} hours
                                                    </Text>
                                                )}
                                            </View>
                                            <View className="flex-row gap-2">
                                                <Pressable
                                                    onPress={() => onEdit?.(log.id)}
                                                    className="p-2 rounded-lg bg-blue-500/20 active:opacity-80"
                                                    disabled={saving}
                                                >
                                                    <Ionicons name="pencil" size={16} color="#3b82f6"/>
                                                </Pressable>
                                                <Pressable
                                                    onPress={() => handleToggleComplete(log.id, log.is_completed ?? false)}
                                                    className="p-2 rounded-lg bg-green-500/20 active:opacity-80"
                                                    disabled={saving}
                                                >
                                                    <Ionicons name="checkmark" size={16} color="#10b981"/>
                                                </Pressable>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        );
                    })}
                </ScrollView>
            )}

            {/* Date Picker Modal */}
            <Modal
                visible={showDatePicker}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowDatePicker(false)}
            >
                <Pressable
                    onPress={() => setShowDatePicker(false)}
                    className="flex-1 bg-black/50 items-center justify-center"
                >
                    <Pressable
                        onPress={(e) => e.stopPropagation()}
                        className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                        style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                    >
                        <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                            Select Date
                        </Text>
                        <Calendar
                            current={selectedDate}
                            onDayPress={(day) => {
                                setSelectedDate(day.dateString);
                                setShowDatePicker(false);
                            }}
                            markedDates={{
                                [selectedDate]: {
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
                            onPress={() => setShowDatePicker(false)}
                            className="mt-4 bg-primary rounded-lg p-3 items-center"
                        >
                            <Text className="text-white font-semibold">Done</Text>
                        </Pressable>
                    </Pressable>
                </Pressable>
            </Modal>
        </View>
    );
}


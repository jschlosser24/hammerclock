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

import {ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {useCallback, useEffect, useState} from 'react';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useJobType} from '@/hooks/useJobType';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';
import {Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {useFocusEffect} from 'expo-router';

interface ChartDataPoint {
    month: string;

    [key: string]: number | string;
}

export default function MonthlyRevenueCard() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {workLogs, loading, fetchWorkLogs, isReady} = useWorkLog();
    const {jobTypes} = useJobType();
    const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
    const [selectedJobType, setSelectedJobType] = useState<string | null>(null);
    const [monthRange, setMonthRange] = useState(6);
    const [showJobTypeFilter, setShowJobTypeFilter] = useState(false);
    const [initialDataFetched, setInitialDataFetched] = useState(false);

    // Fetch data on mount
    useEffect(() => {
        if (!isReady) return;
        const fetchData = async () => {
            try {
                // Fetch last 12 months of data
                const endDate = new Date();
                const startDate = new Date();
                startDate.setMonth(startDate.getMonth() - 12);

                const startDateStr = startDate.toISOString().split('T')[0];
                const endDateStr = endDate.toISOString().split('T')[0];

                await fetchWorkLogs('', startDateStr, endDateStr);
                setInitialDataFetched(true);
            } catch (error) {
                setInitialDataFetched(true);
            }
        };

        fetchData();
    }, [isReady]);

    // Refetch data when card comes into focus
    useFocusEffect(
        useCallback(() => {
            const fetchData = async () => {
                try {
                    const endDate = new Date();
                    const startDate = new Date();
                    startDate.setMonth(startDate.getMonth() - 12);

                    const startDateStr = startDate.toISOString().split('T')[0];
                    const endDateStr = endDate.toISOString().split('T')[0];

                    await fetchWorkLogs('', startDateStr, endDateStr);
                } catch (error) {
                    // Refetch failed silently
                }
            };

            fetchData();
        }, [])
    );

    useEffect(() => {
        // Build chart data
        const monthlyData: { [key: string]: { month: string; [key: string]: number | string } } = {};

        // Initialize last N months
        const now = new Date();
        for (let i = monthRange - 1; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const monthLabel = date.toLocaleDateString('en-US', {month: 'short', year: 'numeric'});
            monthlyData[monthKey] = {month: monthLabel};
        }

        // Group work logs by month and job type
        workLogs.forEach(log => {
            const monthKey = log.work_date.substring(0, 7);
            if (!monthlyData[monthKey]) return;

            const jobType = jobTypes.find(j => j.id === log.job_type_id);
            if (!jobType) return;

            const price = log.hours && jobType.payment_type === 'hourly'
                ? parseFloat(jobType.default_price || '0') * log.hours
                : parseFloat(jobType.default_price || '0');

            const jobTypeName = jobType.name;
            if (!monthlyData[monthKey][jobTypeName]) {
                monthlyData[monthKey][jobTypeName] = 0;
            }
            (monthlyData[monthKey][jobTypeName] as number) += price;
        });

        const data: ChartDataPoint[] = Object.values(monthlyData);
        setChartData(data);
    }, [workLogs, jobTypes, monthRange]);

    const chartColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
    const uniqueJobTypes = Array.from(new Set(workLogs.map(log => {
        const jobType = jobTypes.find(j => j.id === log.job_type_id);
        return jobType?.name;
    }).filter(Boolean))) as string[];

    const displayedJobTypes = selectedJobType ? [selectedJobType] : uniqueJobTypes;

    if (loading) {
        return (
            <View
                className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                <ActivityIndicator size="large"/>
            </View>
        );
    }

    // Only render chart on web (recharts doesn't work well on mobile)
    if (Platform.OS !== 'web') {
        return (
            <View
                className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                    Monthly Revenue
                </Text>
                <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                    Chart view available on web only
                </Text>
            </View>
        );
    }

    return (
        <View
            style={Platform.OS === 'web' ? {flex: 1} : undefined}
            className={`p-4 rounded-lg border ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
            <View className="flex-row items-center justify-between mb-4 gap-4">
                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                    Monthly Revenue
                </Text>

                {/* Filters on far right - single row */}
                <View className="flex-row items-center gap-3">
                    {/* Month Range Filter */}
                    <View className="flex-row items-center gap-2">
                        <Text
                            className="text-xs font-semibold text-foreground dark:text-foreground-dark whitespace-nowrap">
                            Range:
                        </Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="gap-2"
                                    contentContainerStyle={{gap: 6}}>
                            {[3, 6, 12].map(range => (
                                <Pressable
                                    key={range}
                                    onPress={() => setMonthRange(range)}
                                    className={`px-2 py-1 rounded-lg ${monthRange === range ? 'bg-primary' : 'bg-gray-400/40 dark:bg-gray-700/40'}`}
                                >
                                    <Text
                                        className={`text-xs font-semibold ${monthRange === range ? 'text-white' : 'text-foreground dark:text-foreground-dark'}`}>
                                        {range}m
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    </View>

                    {/* Job Type Filter - Dropdown */}
                    <Pressable
                        onPress={() => setShowJobTypeFilter(true)}
                        className={`px-2 py-1 rounded-lg flex-row items-center gap-1 ${
                            selectedJobType === null
                                ? 'bg-gray-400/40 dark:bg-gray-700/40'
                                : 'bg-primary'
                        }`}
                    >
                        <Text className={`text-xs font-semibold ${
                            selectedJobType === null
                                ? 'text-foreground dark:text-foreground-dark'
                                : 'text-white'
                        }`}>
                            {selectedJobType || 'All Jobs'}
                        </Text>
                        <Ionicons name="chevron-down" size={14}
                                  color={selectedJobType === null ? (isDark ? '#f1f5f9' : '#0f172a') : 'white'}/>
                    </Pressable>
                </View>
            </View>

            <View className="w-full h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{top: 20, right: 30, left: 0, bottom: 20}}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#e5e7eb'}/>
                        <XAxis dataKey="month" stroke={isDark ? '#9ca3af' : '#6b7280'} style={{fontSize: 12}}/>
                        <YAxis stroke={isDark ? '#9ca3af' : '#6b7280'} style={{fontSize: 12}}
                               tickFormatter={(value) => `$${value}`}/>
                        <Tooltip
                            contentStyle={{
                                backgroundColor: isDark ? '#1f2937' : '#ffffff',
                                border: `1px solid ${isDark ? '#374151' : '#e5e7eb'}`,
                                borderRadius: 8,
                                color: isDark ? '#f1f5f9' : '#0f172a',
                            }}
                            formatter={(value) => `$${(value as number).toFixed(2)}`}
                        />
                        <Legend wrapperStyle={{color: isDark ? '#9ca3af' : '#6b7280'}}/>
                        {displayedJobTypes.map((jobType, index) => (
                            <Bar
                                key={jobType}
                                dataKey={jobType}
                                fill={chartColors[index % chartColors.length]}
                                radius={[8, 8, 0, 0]}
                            />
                        ))}
                    </BarChart>
                </ResponsiveContainer>
            </View>

            {/* Job Type Filter Modal */}
            <Modal
                visible={showJobTypeFilter}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowJobTypeFilter(false)}
            >
                <View className="flex-1 bg-black/50 items-center justify-center">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} rounded-2xl p-6 gap-4 w-4/5 max-w-md`}>
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                            Filter by Job Type
                        </Text>

                        <ScrollView
                            horizontal={false}
                            className={`border border-border dark:border-border-dark rounded-lg ${isDark ? 'bg-background-dark' : 'bg-background'}`}
                            showsVerticalScrollIndicator={true}
                            style={{maxHeight: 300}}
                        >
                            <Pressable
                                onPress={() => {
                                    setSelectedJobType(null);
                                    setShowJobTypeFilter(false);
                                }}
                                className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                    selectedJobType === null
                                        ? 'bg-primary/20'
                                        : ''
                                }`}
                            >
                                <Text style={{
                                    color: selectedJobType === null ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                    fontWeight: selectedJobType === null ? 'bold' : 'normal'
                                }}>
                                    All Jobs
                                </Text>
                                {selectedJobType === null && (
                                    <Ionicons name="checkmark" size={20} color="#0da9e8"/>
                                )}
                            </Pressable>
                            {uniqueJobTypes.map((jobType) => (
                                <Pressable
                                    key={jobType}
                                    onPress={() => {
                                        setSelectedJobType(jobType);
                                        setShowJobTypeFilter(false);
                                    }}
                                    className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                        selectedJobType === jobType
                                            ? 'bg-primary/20'
                                            : ''
                                    }`}
                                >
                                    <Text style={{
                                        color: selectedJobType === jobType ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                        fontWeight: selectedJobType === jobType ? 'bold' : 'normal'
                                    }}>
                                        {jobType}
                                    </Text>
                                    {selectedJobType === jobType && (
                                        <Ionicons name="checkmark" size={20} color="#0da9e8"/>
                                    )}
                                </Pressable>
                            ))}
                        </ScrollView>

                        <Pressable
                            onPress={() => setShowJobTypeFilter(false)}
                            className="px-4 py-2 rounded-lg bg-primary active:opacity-80"
                        >
                            <Text className="text-center text-white font-semibold">
                                Close
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

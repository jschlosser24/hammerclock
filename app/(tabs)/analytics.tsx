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

import {ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect} from 'expo-router';
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {DataTable} from "@/components/utils/DataTable";
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from "@/components/useColorScheme";
import {ColumnDef, ColumnSort} from '@tanstack/react-table';
import {useClient} from '@/hooks/useClient';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useJobType} from '@/hooks/useJobType';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from '@/components/Footer';

interface AnalyticsClient {
    id: string;
    first_name: string;
    last_name: string;
    daysSinceLastJob: { [jobTypeName: string]: number | string };
    jobsPerMonth: { [monthKey: string]: number };
    chargesPerMonth: { [monthKey: string]: { completed: number; total: number } };
}

const INITIAL_SORT: ColumnSort[] = [
    {
        id: 'first_name',
        desc: false,
    },
];

export default function Analytics() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {data: clients, loading: clientsLoading, isReady: clientsReady} = useClient();
    const {workLogs, loading: logsLoading, isReady: logsReady, fetchWorkLogs} = useWorkLog();
    const {jobTypes, loading: jobTypesLoading} = useJobType();
    const {showSnackbar} = useSnackbar();
    const [analyticsData, setAnalyticsData] = useState<AnalyticsClient[]>([]);
    const [sortingState, setSortingState] = useState<ColumnSort[]>(INITIAL_SORT);
    const [filterValue, setFilterValue] = useState('');
    const [selectedMonth, setSelectedMonth] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    });
    const [dataLoaded, setDataLoaded] = useState(false);
    const [showMonthPicker, setShowMonthPicker] = useState(false);
    const [pickerYear, setPickerYear] = useState(new Date().getFullYear());
    const [pickerMonth, setPickerMonth] = useState(new Date().getMonth() + 1);
    const [daysSinceJobTypeFilter, setDaysSinceJobTypeFilter] = useState<string | null>(null);
    const [daysSinceDaysFilter, setDaysSinceDaysFilter] = useState<{ min: string, max: string }>({min: '', max: ''});
    const [chargesMonthFilter, setChargesMonthFilter] = useState('');
    const [chargesSortBy, setChargesSortBy] = useState<'completed' | 'total'>('total');
    const [showJobTypeFilter, setShowJobTypeFilter] = useState(false);

    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const years = Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i);
    const monthScrollRef = useRef<ScrollView>(null);
    const yearScrollRef = useRef<ScrollView>(null);

    // Reset sorting every time the route is focused
    useFocusEffect(
        useCallback(() => {
            setSortingState(INITIAL_SORT);
        }, [])
    );
    const handleMonthSelect = useCallback(() => {
        const formattedMonth = `${pickerYear}-${String(pickerMonth).padStart(2, '0')}`;
        setSelectedMonth(formattedMonth);
        setShowMonthPicker(false);
    }, [pickerYear, pickerMonth]);

    // Scroll to selected month and year when modal opens
    useEffect(() => {
        if (!showMonthPicker) return;

        // Scroll to selected month
        setTimeout(() => {
            const monthIndex = pickerMonth - 1;
            monthScrollRef.current?.scrollTo({
                y: monthIndex * 46, // approximate height of each item (py-3 + border = ~46px)
                animated: true,
            });
        }, 100);

        // Scroll to selected year
        setTimeout(() => {
            const yearIndex = years.indexOf(pickerYear);
            yearScrollRef.current?.scrollTo({
                y: yearIndex * 46,
                animated: true,
            });
        }, 100);
    }, [showMonthPicker, pickerMonth, pickerYear, years]);

    // When chargesSortBy changes, trigger a re-sort of the Charges column if it's currently sorted
    useEffect(() => {
        // Check if the Charges column is currently being sorted
        const chargesSort = sortingState.find(sort => sort.id === 'chargesPerMonth');
        if (chargesSort) {
            // Re-trigger the sort by updating sortingState to force the DataTable to re-evaluate
            // Create a new array reference to trigger DataTable re-render without causing infinite loop
            setSortingState(prev => [...prev]);
        }
    }, [chargesSortBy]);

    // Fetch all work logs on mount
    useEffect(() => {
        if (!logsReady) return;

        // Fetch work logs for all clients (empty clientId fetches all)
        fetchWorkLogs('');
    }, [logsReady]);

    // Calculate analytics data
    useEffect(() => {
        // Only calculate if we have the ready states
        if (!clientsReady || !logsReady) {
            return;
        }

        try {
            const analyticsMap = new Map<string, AnalyticsClient>();

            // Initialize analytics for each client
            clients.forEach((client) => {
                const daysSinceLastJob: { [jobTypeName: string]: number | string } = {};
                jobTypes.forEach((jobType) => {
                    daysSinceLastJob[jobType.name] = 'N/A';
                });

                analyticsMap.set(client.id, {
                    id: client.id,
                    first_name: client.first_name,
                    last_name: client.last_name,
                    daysSinceLastJob,
                    jobsPerMonth: {},
                    chargesPerMonth: {},
                });
            });

            // Process work logs
            workLogs.forEach((log) => {
                const analyticsClient = analyticsMap.get(log.client_id);
                if (!analyticsClient) return;

                const jobType = jobTypes.find((j) => j.id === log.job_type_id);
                if (!jobType) return;

                // Calculate days since last job (most recent job)
                const logDate = new Date(log.work_date);
                const today = new Date();
                const daysDiff = Math.floor((today.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24));

                const currentValue = analyticsClient.daysSinceLastJob[jobType.name];
                // Keep the smallest number (most recent job)
                if (currentValue === 'N/A' || (typeof currentValue === 'number' && daysDiff < currentValue)) {
                    analyticsClient.daysSinceLastJob[jobType.name] = daysDiff >= 0 ? daysDiff : 0;
                }

                // Calculate jobs per month
                const monthKey = log.work_date.substring(0, 7);
                analyticsClient.jobsPerMonth[monthKey] = (analyticsClient.jobsPerMonth[monthKey] || 0) + 1;

                // Calculate charges per month
                if (!analyticsClient.chargesPerMonth[monthKey]) {
                    analyticsClient.chargesPerMonth[monthKey] = {completed: 0, total: 0};
                }

                const jobTypeData = jobTypes.find((j) => j.id === log.job_type_id);
                if (!jobTypeData) return;

                let price = 0;
                if (log.hours && jobTypeData.payment_type === 'hourly') {
                    price = parseFloat(jobTypeData.default_price || '0') * log.hours;
                } else {
                    price = parseFloat(jobTypeData.default_price || '0');
                }

                analyticsClient.chargesPerMonth[monthKey].total += price;
                if (log.is_completed) {
                    analyticsClient.chargesPerMonth[monthKey].completed += price;
                }
            });

            setAnalyticsData(Array.from(analyticsMap.values()));
            setDataLoaded(true);
        } catch (error) {
            // Analytics calculation failed, show empty state
            setDataLoaded(true);
        }
    }, [clients, workLogs, jobTypes, clientsReady, logsReady]);

    // Filter data based on search value and job type filter
    const filteredData = useMemo(() => {
        return analyticsData.filter((client) => {
            // Filter by name
            if (filterValue.trim()) {
                const searchLower = filterValue.toLowerCase();
                const fullName = `${client.first_name} ${client.last_name}`.toLowerCase();

                if (!fullName.includes(searchLower) &&
                    !client.first_name?.toLowerCase().includes(searchLower) &&
                    !client.last_name?.toLowerCase().includes(searchLower)) {
                    return false;
                }
            }

            // Filter by days since last job type
            if (daysSinceJobTypeFilter !== null) {
                const daysValue = client.daysSinceLastJob[daysSinceJobTypeFilter];
                // Only show clients that have data for the selected job type
                if (daysValue === 'N/A') {
                    return false;
                }
            }

            return true;
        });
    }, [analyticsData, filterValue, daysSinceJobTypeFilter]);

    const columns: ColumnDef<AnalyticsClient>[] = useMemo(() => [
        {
            accessorKey: 'first_name',
            header: 'First Name',
            cell: ({row}: { row: { original: AnalyticsClient } }) => row.original.first_name,
        },
        {
            accessorKey: 'last_name',
            header: 'Last Name',
            cell: ({row}: { row: { original: AnalyticsClient } }) => row.original.last_name,
        },
        {
            accessorKey: 'daysSinceLastJob',
            header: 'Days Since Last Job',
            enableSorting: true,
            sortingFn: (rowA, rowB) => {
                const getMinDays = (daysObj: { [key: string]: number | string }) => {
                    const numbers = Object.values(daysObj).filter((v) => typeof v === 'number') as number[];
                    return numbers.length > 0 ? Math.min(...numbers) : Infinity;
                };
                const minA = getMinDays(rowA.original.daysSinceLastJob);
                const minB = getMinDays(rowB.original.daysSinceLastJob);
                return minA - minB;
            },
            cell: ({row}: { row: { original: AnalyticsClient } }) => {
                let entriesToShow = Object.entries(row.original.daysSinceLastJob);

                // If a job type filter is selected, only show that job type
                if (daysSinceJobTypeFilter !== null) {
                    entriesToShow = entriesToShow.filter(([jobType]) => jobType === daysSinceJobTypeFilter);
                }

                const daysData = entriesToShow.map(([jobType, days]) => (
                    <View key={jobType} className="mb-2">
                        <Text className="text-sm text-foreground dark:text-foreground-dark">
                            {jobType}: <Text className="font-semibold">{days}</Text>
                        </Text>
                    </View>
                ));
                return <View>{daysData}</View>;
            },
        },
        {
            accessorKey: 'jobsPerMonth',
            header: `Jobs (${selectedMonth})`,
            enableSorting: true,
            cell: ({row}: { row: { original: AnalyticsClient } }) => {
                const jobs = row.original.jobsPerMonth[selectedMonth] || 0;
                return (
                    <Text className="text-sm text-foreground dark:text-foreground-dark">
                        {jobs}
                    </Text>
                );
            },
        },
        {
            accessorKey: 'chargesPerMonth',
            header: `Charges (${selectedMonth})`,
            enableSorting: true,
            sortingFn: (rowA, rowB) => {
                const chargesA = rowA.original.chargesPerMonth[selectedMonth] || {completed: 0, total: 0};
                const chargesB = rowB.original.chargesPerMonth[selectedMonth] || {completed: 0, total: 0};

                const valueA = chargesSortBy === 'completed' ? chargesA.completed : chargesA.total;
                const valueB = chargesSortBy === 'completed' ? chargesB.completed : chargesB.total;

                return valueA - valueB;
            },
            cell: ({row}: { row: { original: AnalyticsClient } }) => {
                const charges = row.original.chargesPerMonth[selectedMonth] || {completed: 0, total: 0};
                return (
                    <View>
                        <Text className="text-sm text-foreground dark:text-foreground-dark">
                            Completed: <Text
                            className="font-semibold text-green-500">${charges.completed.toFixed(2)}</Text>
                        </Text>
                        <Text className="text-sm text-foreground dark:text-foreground-dark">
                            Total: <Text className="font-semibold text-blue-500">${charges.total.toFixed(2)}</Text>
                        </Text>
                    </View>
                );
            },
        },
    ], [selectedMonth, chargesSortBy, daysSinceJobTypeFilter]);

    if (!dataLoaded) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large"/>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            <ScrollView className="flex-1" contentContainerStyle={{flexGrow: 1}}>
                <View className="flex-1">
                    {/* Header with Filter and Sort Controls */}
                    <View className="px-4 py-3 border-b border-border dark:border-border-dark">
                        {/* First row: Title, Name Filter, Job Type Filter on left | Month Selector and Charges Sort on right */}
                        <View className="flex-row items-center gap-2 justify-between">
                            {/* Left side: Title, Name Filter, Job Type Filter */}
                            <View className="flex-row items-center gap-2 flex-1">
                                <Text
                                    className="text-xl font-bold text-foreground dark:text-foreground-dark whitespace-nowrap">
                                    Analytics
                                </Text>

                                {/* Filter Input - Smaller */}
                                <View
                                    className="flex-0 w-1/4 flex-row items-center gap-2 bg-input dark:bg-input-dark rounded-lg border border-border dark:border-border-dark px-2 py-1">
                                    <Ionicons name="search" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                                    <TextInput
                                        placeholder="Name"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        className="flex-1 text-foreground dark:text-foreground-dark text-sm"
                                        value={filterValue}
                                        onChangeText={setFilterValue}
                                    />
                                    {filterValue.length > 0 && (
                                        <Pressable
                                            onPress={() => setFilterValue('')}
                                            className="p-0.5"
                                        >
                                            <Ionicons name="close" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                                        </Pressable>
                                    )}
                                </View>

                                {/* Days Since Last Job Filter - Dropdown */}
                                <Pressable
                                    onPress={() => setShowJobTypeFilter(true)}
                                    className={`px-2 py-1 rounded-lg flex-row items-center gap-1 ${
                                        daysSinceJobTypeFilter === null
                                            ? 'bg-gray-400/40 dark:bg-gray-700/40'
                                            : 'bg-primary'
                                    }`}
                                >
                                    <Text className={`text-s font-semibold ${
                                        daysSinceJobTypeFilter === null
                                            ? 'text-foreground dark:text-foreground-dark'
                                            : 'text-white'
                                    }`}>
                                        {daysSinceJobTypeFilter || 'All Jobs'}
                                    </Text>
                                    <Ionicons name="chevron-down" size={14}
                                              color={daysSinceJobTypeFilter === null ? (isDark ? '#f1f5f9' : '#0f172a') : 'white'}/>
                                </Pressable>
                            </View>

                            {/* Right side: Month Selector and Charges Sort */}
                            <View className="flex-row items-center gap-2">
                                {/* Charges Sort */}
                                <Pressable
                                    onPress={() => setChargesSortBy('completed')}
                                    className={`px-2 py-1 rounded-lg ${
                                        chargesSortBy === 'completed'
                                            ? 'bg-green-500/20'
                                            : 'bg-gray-400/40 dark:bg-gray-700/40'
                                    }`}
                                >
                                    <Text className={`text-s font-semibold ${
                                        chargesSortBy === 'completed'
                                            ? 'text-green-500'
                                            : 'text-foreground dark:text-foreground-dark'
                                    }`}>
                                        Sort by Completed
                                    </Text>
                                </Pressable>
                                <Pressable
                                    onPress={() => setChargesSortBy('total')}
                                    className={`px-2 py-1 rounded-lg ${
                                        chargesSortBy === 'total'
                                            ? 'bg-blue-500/20'
                                            : 'bg-gray-400/40 dark:bg-gray-700/40'
                                    }`}
                                >
                                    <Text className={`text-s font-semibold ${
                                        chargesSortBy === 'total'
                                            ? 'text-blue-500'
                                            : 'text-foreground dark:text-foreground-dark'
                                    }`}>
                                        Sort by Total
                                    </Text>
                                </Pressable>

                                {/* Month Selector */}
                                <Pressable
                                    onPress={() => {
                                        setPickerYear(parseInt(selectedMonth.split('-')[0]));
                                        setPickerMonth(parseInt(selectedMonth.split('-')[1]));
                                        setShowMonthPicker(true);
                                    }}
                                    className="flex-row items-center gap-2 px-2 py-1 bg-input dark:bg-input-dark rounded-lg border border-border dark:border-border-dark"
                                >
                                    <Ionicons name="calendar" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                                    <Text
                                        className="text-s font-semibold text-foreground dark:text-foreground-dark whitespace-nowrap">
                                        {months[parseInt(selectedMonth.split('-')[1]) - 1]} {selectedMonth.split('-')[0]}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>

                    <DataTable
                        columns={columns}
                        data={filteredData}
                        sorting={sortingState}
                        onSortingChange={setSortingState}
                    />
                </View>
            </ScrollView>
            <Footer/>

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
                                    setDaysSinceJobTypeFilter(null);
                                    setShowJobTypeFilter(false);
                                }}
                                className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                    daysSinceJobTypeFilter === null
                                        ? 'bg-primary/20'
                                        : ''
                                }`}
                            >
                                <Text style={{
                                    color: daysSinceJobTypeFilter === null ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                    fontWeight: daysSinceJobTypeFilter === null ? 'bold' : 'normal'
                                }}>
                                    All Jobs
                                </Text>
                                {daysSinceJobTypeFilter === null && (
                                    <Ionicons name="checkmark" size={20} color="#0da9e8"/>
                                )}
                            </Pressable>
                            {jobTypes.map((jobType) => (
                                <Pressable
                                    key={jobType.id}
                                    onPress={() => {
                                        setDaysSinceJobTypeFilter(jobType.name);
                                        setShowJobTypeFilter(false);
                                    }}
                                    className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                        daysSinceJobTypeFilter === jobType.name
                                            ? 'bg-primary/20'
                                            : ''
                                    }`}
                                >
                                    <Text style={{
                                        color: daysSinceJobTypeFilter === jobType.name ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                        fontWeight: daysSinceJobTypeFilter === jobType.name ? 'bold' : 'normal'
                                    }}>
                                        {jobType.name}
                                    </Text>
                                    {daysSinceJobTypeFilter === jobType.name && (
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

            {/* Month Picker Modal */}
            <Modal
                visible={showMonthPicker}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowMonthPicker(false)}
            >
                <View className="flex-1 bg-black/50 items-center justify-center">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} rounded-2xl p-6 gap-4 w-4/5 max-w-md`}>
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                            Select Month & Year
                        </Text>

                        {/* Month Selector */}
                        <View className="gap-2">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm font-semibold">
                                Month
                            </Text>
                            <ScrollView
                                ref={monthScrollRef}
                                horizontal={false}
                                className={`border border-border dark:border-border-dark rounded-lg ${isDark ? 'bg-background-dark' : 'bg-background'}`}
                                showsVerticalScrollIndicator={true}
                                style={{maxHeight: 200}}
                            >
                                {months.map((month, index) => (
                                    <Pressable
                                        key={month}
                                        onPress={() => setPickerMonth(index + 1)}
                                        className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                            pickerMonth === index + 1
                                                ? 'bg-primary/20'
                                                : ''
                                        }`}
                                    >
                                        <Text style={{
                                            color: pickerMonth === index + 1 ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                            fontWeight: pickerMonth === index + 1 ? 'bold' : 'normal'
                                        }}>
                                            {month}
                                        </Text>
                                        {pickerMonth === index + 1 && (
                                            <Ionicons name="checkmark" size={20} color="#0da9e8"/>
                                        )}
                                    </Pressable>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Year Selector */}
                        <View className="gap-2">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm font-semibold">
                                Year
                            </Text>
                            <ScrollView
                                ref={yearScrollRef}
                                horizontal={false}
                                className={`border border-border dark:border-border-dark rounded-lg ${isDark ? 'bg-background-dark' : 'bg-background'}`}
                                showsVerticalScrollIndicator={true}
                                style={{maxHeight: 200}}
                            >
                                {years.map((year) => (
                                    <Pressable
                                        key={year}
                                        onPress={() => setPickerYear(year)}
                                        className={`px-4 py-3 border-b border-border dark:border-border-dark flex-row items-center justify-between ${
                                            pickerYear === year
                                                ? 'bg-primary/20'
                                                : ''
                                        }`}
                                    >
                                        <Text style={{
                                            color: pickerYear === year ? '#0da9e8' : (isDark ? '#f1f5f9' : '#0f172a'),
                                            fontWeight: pickerYear === year ? 'bold' : 'normal'
                                        }}>
                                            {year}
                                        </Text>
                                        {pickerYear === year && (
                                            <Ionicons name="checkmark" size={20} color="#0da9e8"/>
                                        )}
                                    </Pressable>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Action Buttons */}
                        <View className="flex-row gap-3 pt-4">
                            <Pressable
                                onPress={() => setShowMonthPicker(false)}
                                className="flex-1 px-4 py-2 rounded-lg bg-muted/20 dark:bg-muted-dark active:opacity-80"
                            >
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-center font-semibold">
                                    Cancel
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={handleMonthSelect}
                                className="flex-1 px-4 py-2 rounded-lg bg-primary active:opacity-80"
                            >
                                <Text className="text-center text-white font-semibold">
                                    Apply
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}


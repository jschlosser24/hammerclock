import {Text, View, Pressable, ActivityIndicator, Modal, ScrollView, Platform} from 'react-native';
import {useEffect, useState, useRef} from 'react';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useJobType} from '@/hooks/useJobType';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';

interface RevenueCardProps {
    onEdit?: () => void;
}

export default function RevenueCard({onEdit}: RevenueCardProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {workLogs, loading, fetchWorkLogs, isReady} = useWorkLog();
    const {jobTypes} = useJobType();
    const [revenue, setRevenue] = useState({completed: 0, total: 0});
    const [startDate, setStartDate] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    });
    const [endDate, setEndDate] = useState(() => {
        const now = new Date();
        return now.toISOString().split('T')[0];
    });
    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);
    const [pickerStartMonth, setPickerStartMonth] = useState(parseInt(startDate.split('-')[1]));
    const [pickerStartYear, setPickerStartYear] = useState(parseInt(startDate.split('-')[0]));
    const [pickerStartDay, setPickerStartDay] = useState(parseInt(startDate.split('-')[2]));
    const [pickerEndMonth, setPickerEndMonth] = useState(parseInt(endDate.split('-')[1]));
    const [pickerEndYear, setPickerEndYear] = useState(parseInt(endDate.split('-')[0]));
    const [pickerEndDay, setPickerEndDay] = useState(parseInt(endDate.split('-')[2]));

    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    // Refs for Start Date Picker scrolls
    const startMonthScrollRef = useRef<ScrollView>(null);
    const startDayScrollRef = useRef<ScrollView>(null);
    const startYearScrollRef = useRef<ScrollView>(null);

    // Refs for End Date Picker scrolls
    const endMonthScrollRef = useRef<ScrollView>(null);
    const endDayScrollRef = useRef<ScrollView>(null);
    const endYearScrollRef = useRef<ScrollView>(null);

    // Initial fetch when component mounts
    useEffect(() => {
        if (!isReady) return;
        const now = new Date();
        const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        const end = now.toISOString().split('T')[0];
        fetchWorkLogs('', start, end);
    }, [isReady]);

    // Fetch when dates change
    useEffect(() => {
        // Fetch work logs for the date range
        fetchWorkLogs('', startDate, endDate);
    }, [startDate, endDate]);

    useEffect(() => {
        // Calculate revenue
        let completed = 0;
        let total = 0;

        workLogs.forEach(log => {
            const jobType = jobTypes.find(j => j.id === log.job_type_id);
            if (!jobType) return;

            const price = log.hours && jobType.payment_type === 'hourly'
                ? parseFloat(jobType.default_price || '0') * log.hours
                : parseFloat(jobType.default_price || '0');

            total += price;
            if (log.is_completed) {
                completed += price;
            }
        });

        setRevenue({completed, total});
    }, [workLogs, jobTypes]);

    // Scroll to selected items in Start Date Picker
    useEffect(() => {
        if (!showStartPicker) return;

        setTimeout(() => {
            const monthIndex = pickerStartMonth - 1;
            startMonthScrollRef.current?.scrollTo({
                y: monthIndex * 36,
                animated: true,
            });

            const dayIndex = pickerStartDay - 1;
            startDayScrollRef.current?.scrollTo({
                y: dayIndex * 36,
                animated: true,
            });

            const yearIndex = Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).indexOf(pickerStartYear);
            if (yearIndex >= 0) {
                startYearScrollRef.current?.scrollTo({
                    y: yearIndex * 36,
                    animated: true,
                });
            }
        }, 100);
    }, [showStartPicker, pickerStartMonth, pickerStartDay, pickerStartYear]);

    // Scroll to selected items in End Date Picker
    useEffect(() => {
        if (!showEndPicker) return;

        setTimeout(() => {
            const monthIndex = pickerEndMonth - 1;
            endMonthScrollRef.current?.scrollTo({
                y: monthIndex * 36,
                animated: true,
            });

            const dayIndex = pickerEndDay - 1;
            endDayScrollRef.current?.scrollTo({
                y: dayIndex * 36,
                animated: true,
            });

            const yearIndex = Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).indexOf(pickerEndYear);
            if (yearIndex >= 0) {
                endYearScrollRef.current?.scrollTo({
                    y: yearIndex * 36,
                    animated: true,
                });
            }
        }, 100);
    }, [showEndPicker, pickerEndMonth, pickerEndDay, pickerEndYear]);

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
                            onPress={() => {
                                setPickerStartMonth(parseInt(startDate.split('-')[1]));
                                setPickerStartYear(parseInt(startDate.split('-')[0]));
                                setPickerStartDay(parseInt(startDate.split('-')[2]));
                                setShowStartPicker(true);
                            }}
                            className="flex-1"
                        >
                            <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                Start
                            </Text>
                            <View
                                className="px-2 py-1 bg-input dark:bg-input-dark border border-border dark:border-border-dark rounded flex-row items-center justify-between">
                                <Text className="text-xs text-foreground dark:text-foreground-dark">
                                    {startDate}
                                </Text>
                                <Ionicons name="calendar" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                            </View>
                        </Pressable>
                        <Pressable
                            onPress={() => {
                                setPickerEndMonth(parseInt(endDate.split('-')[1]));
                                setPickerEndYear(parseInt(endDate.split('-')[0]));
                                setPickerEndDay(parseInt(endDate.split('-')[2]));
                                setShowEndPicker(true);
                            }}
                            className="flex-1"
                        >
                            <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                End
                            </Text>
                            <View
                                className="px-2 py-1 bg-input dark:bg-input-dark border border-border dark:border-border-dark rounded flex-row items-center justify-between">
                                <Text className="text-xs text-foreground dark:text-foreground-dark">
                                    {endDate}
                                </Text>
                                <Ionicons name="calendar" size={16} color={isDark ? '#94a3b8' : '#64748b'}/>
                            </View>
                        </Pressable>
                    </View>
                </View>

                <View className="gap-3">
                    <View className="p-3 rounded-lg bg-background dark:bg-background-dark">
                        <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark mb-1">
                            Completed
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
                <View className="flex-1 bg-black/50 items-center justify-center">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} rounded-2xl p-6 gap-4 w-4/5 max-w-md`}>
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                            Select Start Date
                        </Text>

                        <View className="flex-row gap-2 justify-center">
                            {/* Month Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Month
                                </Text>
                                <ScrollView ref={startMonthScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {months.map((month, index) => (
                                        <Pressable
                                            key={month}
                                            onPress={() => setPickerStartMonth(index + 1)}
                                            className={`p-2 ${pickerStartMonth === index + 1 ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerStartMonth === index + 1 ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {month}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Day Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Day
                                </Text>
                                <ScrollView ref={startDayScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                                        <Pressable
                                            key={day}
                                            onPress={() => setPickerStartDay(day)}
                                            className={`p-2 ${pickerStartDay === day ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerStartDay === day ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {day}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Year Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Year
                                </Text>
                                <ScrollView ref={startYearScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).map(year => (
                                        <Pressable
                                            key={year}
                                            onPress={() => setPickerStartYear(year)}
                                            className={`p-2 ${pickerStartYear === year ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerStartYear === year ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {year}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>
                        </View>

                        <View className="flex-row gap-2">
                            <Pressable
                                onPress={() => setShowStartPicker(false)}
                                className="flex-1 px-4 py-2 rounded-lg bg-gray-400/20 active:opacity-80"
                            >
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-center font-semibold">
                                    Cancel
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={() => {
                                    setStartDate(`${pickerStartYear}-${String(pickerStartMonth).padStart(2, '0')}-${String(pickerStartDay).padStart(2, '0')}`);
                                    setShowStartPicker(false);
                                }}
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

            {/* End Date Picker Modal */}
            <Modal
                visible={showEndPicker}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowEndPicker(false)}
            >
                <View className="flex-1 bg-black/50 items-center justify-center">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} rounded-2xl p-6 gap-4 w-4/5 max-w-md`}>
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                            Select End Date
                        </Text>

                        <View className="flex-row gap-2 justify-center">
                            {/* Month Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Month
                                </Text>
                                <ScrollView ref={endMonthScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {months.map((month, index) => (
                                        <Pressable
                                            key={month}
                                            onPress={() => setPickerEndMonth(index + 1)}
                                            className={`p-2 ${pickerEndMonth === index + 1 ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerEndMonth === index + 1 ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {month}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Day Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Day
                                </Text>
                                <ScrollView ref={endDayScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                                        <Pressable
                                            key={day}
                                            onPress={() => setPickerEndDay(day)}
                                            className={`p-2 ${pickerEndDay === day ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerEndDay === day ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {day}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Year Picker */}
                            <View className="flex-1 gap-2">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center">
                                    Year
                                </Text>
                                <ScrollView ref={endYearScrollRef} style={{maxHeight: 150}}
                                            showsVerticalScrollIndicator={true}>
                                    {Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).map(year => (
                                        <Pressable
                                            key={year}
                                            onPress={() => setPickerEndYear(year)}
                                            className={`p-2 ${pickerEndYear === year ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerEndYear === year ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {year}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>
                        </View>

                        <View className="flex-row gap-2">
                            <Pressable
                                onPress={() => setShowEndPicker(false)}
                                className="flex-1 px-4 py-2 rounded-lg bg-gray-400/20 active:opacity-80"
                            >
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-center font-semibold">
                                    Cancel
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={() => {
                                    setEndDate(`${pickerEndYear}-${String(pickerEndMonth).padStart(2, '0')}-${String(pickerEndDay).padStart(2, '0')}`);
                                    setShowEndPicker(false);
                                }}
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
        </>
    );
}


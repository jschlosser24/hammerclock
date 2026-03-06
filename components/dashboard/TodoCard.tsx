import {ScrollView, Text, View, Pressable, Platform, Modal} from 'react-native';
import {useEffect, useState, useCallback, useRef} from 'react';
import {useRouter} from 'expo-router';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useClient} from '@/hooks/useClient';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';
import {Database} from '@/lib/database.types';

type WorkLog = Database['public']['Tables']['work_log']['Row'];
type JobType = Database['public']['Tables']['job_type']['Row'];
type Client = Database['public']['Tables']['client']['Row'];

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
    const [pickerMonth, setPickerMonth] = useState(parseInt(selectedDate.split('-')[1]));
    const [pickerDay, setPickerDay] = useState(parseInt(selectedDate.split('-')[2]));
    const [pickerYear, setPickerYear] = useState(parseInt(selectedDate.split('-')[0]));

    // Refs for date picker scrollviews
    const monthScrollRef = useRef<ScrollView>(null);
    const dayScrollRef = useRef<ScrollView>(null);
    const yearScrollRef = useRef<ScrollView>(null);

    // Filter for logs on selected date
    useEffect(() => {
        const logsForDate = workLogs.filter(log => log.work_date === selectedDate && !log.is_completed);
        setTodayLogs(logsForDate);
    }, [workLogs, selectedDate]);

    // Scroll date picker to selected items
    useEffect(() => {
        if (!showDatePicker) return;

        setTimeout(() => {
            // Scroll month to selected month
            monthScrollRef.current?.scrollTo({
                y: (pickerMonth - 1) * 36,
                animated: true,
            });

            // Scroll day to selected day
            dayScrollRef.current?.scrollTo({
                y: (pickerDay - 1) * 36,
                animated: true,
            });

            // Scroll year to selected year
            const yearIndex = Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).indexOf(pickerYear);
            if (yearIndex >= 0) {
                yearScrollRef.current?.scrollTo({
                    y: yearIndex * 36,
                    animated: true,
                });
            }
        }, 100);
    }, [showDatePicker, pickerMonth, pickerDay, pickerYear]);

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
        setPickerMonth(parseInt(selectedDate.split('-')[1]));
        setPickerDay(parseInt(selectedDate.split('-')[2]));
        setPickerYear(parseInt(selectedDate.split('-')[0]));
        setShowDatePicker(true);
    };

    const handleApplyDate = () => {
        // Validate the date is valid before applying
        const year = pickerYear;
        const month = pickerMonth;
        const day = pickerDay;

        // Create a date object to validate it's a valid date
        const dateObj = new Date(year, month - 1, day);

        // Check if the date is valid (day didn't overflow to next month)
        if (dateObj.getMonth() !== month - 1) {
            // Invalid day for this month, don't apply
            return;
        }

        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        setSelectedDate(dateStr);
        setShowDatePicker(false);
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
                <View className="flex-1 bg-black/50 items-center justify-center px-4">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} w-full rounded-2xl p-6 max-w-md`}>
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold mb-6">
                            Select Date
                        </Text>

                        <View className="flex-row gap-2 justify-center mb-6">
                            {/* Month Picker */}
                            <View className="flex-1">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center mb-2">
                                    Month
                                </Text>
                                <ScrollView ref={monthScrollRef} style={{maxHeight: 150}}>
                                    {Array.from({length: 12}, (_, i) => i + 1).map(month => (
                                        <Pressable
                                            key={month}
                                            onPress={() => setPickerMonth(month)}
                                            className={`p-2 ${pickerMonth === month ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerMonth === month ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {new Date(2024, month - 1, 1).toLocaleDateString('en-US', {month: 'short'})}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Day Picker */}
                            <View className="flex-1">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center mb-2">
                                    Day
                                </Text>
                                <ScrollView ref={dayScrollRef} style={{maxHeight: 150}}>
                                    {Array.from({length: 31}, (_, i) => i + 1).map(day => (
                                        <Pressable
                                            key={day}
                                            onPress={() => setPickerDay(day)}
                                            className={`p-2 ${pickerDay === day ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerDay === day ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
                                                className="text-center text-sm font-semibold">
                                                {day}
                                            </Text>
                                        </Pressable>
                                    ))}
                                </ScrollView>
                            </View>

                            {/* Year Picker */}
                            <View className="flex-1">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-xs font-semibold text-center mb-2">
                                    Year
                                </Text>
                                <ScrollView ref={yearScrollRef} style={{maxHeight: 150}}>
                                    {Array.from({length: 10}, (_, i) => new Date().getFullYear() - 5 + i).map(year => (
                                        <Pressable
                                            key={year}
                                            onPress={() => setPickerYear(year)}
                                            className={`p-2 ${pickerYear === year ? 'bg-primary' : 'bg-gray-400/20'}`}
                                        >
                                            <Text
                                                style={{color: pickerYear === year ? 'white' : (isDark ? '#f1f5f9' : '#0f172a')}}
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
                                onPress={() => setShowDatePicker(false)}
                                className={`flex-1 px-4 py-2 rounded-lg ${isDark ? 'bg-gray-600' : 'bg-gray-300'}`}
                            >
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-center font-semibold text-sm">
                                    Cancel
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={handleApplyDate}
                                className="flex-1 px-4 py-2 rounded-lg bg-primary active:opacity-80"
                            >
                                <Text className="text-center text-white font-semibold text-sm">
                                    Apply
                                </Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}


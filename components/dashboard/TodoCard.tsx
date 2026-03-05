import {ScrollView, Text, View, Pressable, Platform} from 'react-native';
import {useEffect, useState, useCallback} from 'react';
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

    const [todayLogs, setTodayLogs] = useState<WorkLog[]>([]);
    const [saving, setSaving] = useState(false);

    // Filter for incomplete logs
    useEffect(() => {
        const incomplete = workLogs.filter(log => !log.is_completed);
        setTodayLogs(incomplete);
    }, [workLogs]);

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
            <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                Today's To-Do
            </Text>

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
        </View>
    );
}


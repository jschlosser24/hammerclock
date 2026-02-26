import {Pressable, Text, View, TextInput, ActivityIndicator} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter, useLocalSearchParams} from 'expo-router';
import {useEffect, useState} from 'react';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import { Database } from '@/lib/database.types';

type Client = Database['public']['Tables']['clients']['Row'];
type ClientUpdate = Database['public']['Tables']['clients']['Update'];

export default function Id() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();
    const supabase = useSupabaseClient();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formData, setFormData] = useState<Client | null>(null);

    useEffect(() => {
        if (!id) {
            setError('No client ID provided');
            setLoading(false);
            return;
        }

        async function fetchData() {
            try {
                setLoading(true);

                const { data, error } = await supabase
                    .from('clients')
                    .select('*')
                    .eq('id', id);

                if (error) throw error;

                setFormData(data[0]);
            } catch (err: any) {
                console.error('Error fetching data:', err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchData();
    }, [id, supabase]);

    const handleSave = async () => {
        if (!formData) {
            alert('No client data to save');
            return;
        }

        if (!formData.first_name || !formData.last_name) {
            alert('First name and last name are required');
            return;
        }

        try {
            setSaving(true);
            const updateData: ClientUpdate = {
                first_name: formData.first_name,
                last_name: formData.last_name,
                email: formData.email,
                phone: formData.phone,
                city: formData.city,
                state: formData.state,
                zip: formData.zip,
                first_street: formData.first_street,
                second_street: formData.second_street,
                alt_email: formData.alt_email,
                updated_at: new Date().toISOString(),
            };

            const { error } = await supabase
                .from('clients')
                .update(updateData)
                .eq('id', id);

            if (error) throw error;
        } catch (err: any) {
            console.error('Error saving client:', err);
            alert(`Error: ${err.message}`);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Are you sure you want to delete this client?')) {
            return;
        }

        try {
            setSaving(true);
            const { error } = await supabase
                .from('clients')
                .delete()
                .eq('id', id);

            if (error) throw error;

            router.push('/(tabs)/clients');
        } catch (err: any) {
            console.error('Error deleting client:', err);
            alert(`Error: ${err.message}`);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" />
                </View>
            </SafeAreaView>
        );
    }

    if (error) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center p-4">
                    <Text className="text-red-500 text-center">{error}</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!formData) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center p-4">
                    <Text className="text-foreground dark:text-foreground-dark text-center">Client not found</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top', 'bottom']}>
            <View className="flex-1">
                {/* Header */}
                <View className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark flex-row items-center justify-between">
                    <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                        Edit Client
                    </Text>
                    <View className="flex-row gap-2">
                        <Pressable
                            onPress={handleDelete}
                            className="px-4 py-2 rounded-lg bg-red-500/10 active:opacity-80"
                            disabled={saving || loading}
                        >
                            <Text className="text-red-500 font-semibold">Delete</Text>
                        </Pressable>
                    </View>
                </View>

                {/* Form Content */}
                <View className="flex-1 px-6 py-6">
                        {/* Name Row */}
                        <View className="flex-row gap-2 mb-4">
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    First Name
                                </Text>
                                <TextInput
                                    placeholder="First Name"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.first_name}
                                    onChangeText={(text) =>
                                        setFormData({...formData, first_name: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Last Name
                                </Text>
                                <TextInput
                                    placeholder="Last Name"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.last_name}
                                    onChangeText={(text) =>
                                        setFormData({...formData, last_name: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                        </View>

                        {/* Email Row */}
                        <View className="flex-row gap-2 mb-4">
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Email
                                </Text>
                                <TextInput
                                    placeholder="Email"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="email-address"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.email || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, email: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Alt Email
                                </Text>
                                <TextInput
                                    placeholder="Alt Email"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="email-address"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.alt_email || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, alt_email: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                        </View>

                        {/* Phone */}
                        <View className="flex-row gap-2 mb-4">
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Phone
                                </Text>
                                <TextInput
                                    placeholder="Phone"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="phone-pad"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.phone || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, phone: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1"></View>
                        </View>

                        {/*First Street/Second Street Row*/}
                        <View className="flex-row gap-2 mb-4">
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    First Street
                                </Text>
                                <TextInput
                                    placeholder="First Street"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.first_street || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, first_street: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Second Street
                                </Text>
                                <TextInput
                                    placeholder="Second Street"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.second_street || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, second_street: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                        </View>

                        {/* City/State/Zip Row */}
                        <View className="flex-row gap-2">
                            <View className="flex-2">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    City
                                </Text>
                                <TextInput
                                    placeholder="City"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.city || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, city: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    State
                                </Text>
                                <TextInput
                                    placeholder="State"
                                    placeholderTextColor="#9ca3af"
                                    maxLength={2}
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.state || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, state: text.toUpperCase()})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                    Zip
                                </Text>
                                <TextInput
                                    placeholder="Zip"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="number-pad"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                    value={formData.zip || ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, zip: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                        </View>
                    </View>

                    {/* Footer Buttons */}
                    <View className="flex-row gap-3 px-6 py-4 border-t border-border dark:border-border-dark">
                        <Pressable
                            onPress={() => router.push('/(tabs)/clients')}
                            className="flex-1 py-3 rounded-lg bg-muted/20 active:opacity-80"
                            disabled={saving || loading}
                        >
                            <Text className="text-center font-semibold text-foreground dark:text-foreground-dark">
                                Cancel
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={handleSave}
                            className="flex-1 py-3 rounded-lg bg-primary active:opacity-90"
                            disabled={saving || loading}
                        >
                            <Text className="text-center font-semibold text-white">
                                {saving ? 'Saving...' : 'Save Changes'}
                            </Text>
                        </Pressable>
                    </View>
                </View>
        </SafeAreaView>
    );
}
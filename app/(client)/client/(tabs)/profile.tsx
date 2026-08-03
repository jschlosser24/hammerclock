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

import {ActivityIndicator, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLocalSearchParams, useRouter} from 'expo-router';
import {useEffect, useState} from 'react';
import {useClient} from '@/hooks/useClient';
import {useJobType} from '@/hooks/useJobType';
import {useClientJobType} from '@/hooks/useClientJobType';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from "@/components/Footer";
import {Client} from '@/lib/types';
import {Ionicons} from '@expo/vector-icons';
import {formatTaxPercent, parseNumericValue, sanitizeTaxRateInput} from '@/lib/taxUtils';


// Format phone number to (XXX) XXX-XXXX format
const formatPhoneNumber = (value: string): string => {
    const cleaned = value.replace(/\D/g, '');
    if (cleaned.length === 0) return '';
    if (cleaned.length <= 3) return cleaned;
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
};

// Validate email format
const isValidEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
};

export default function Profile() {
    const router = useRouter();
    const {id} = useLocalSearchParams<{ id: string }>();
    const {client, loading, error, fetchClientById, updateClient, deleteClient, isReady} = useClient();
    const {jobTypes, loading: jobTypesLoading} = useJobType();
    const {overrides, fetchOverrides, upsertOverride, deleteOverride} = useClientJobType();
    const {showSnackbar} = useSnackbar();
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState<Partial<Client> | null>(null);
    const [editingOverrideId, setEditingOverrideId] = useState<string | null>(null);
    const [editingPrices, setEditingPrices] = useState<{ [jobTypeId: string]: string }>({});
    const [editingTaxRates, setEditingTaxRates] = useState<{ [jobTypeId: string]: string }>({});

    useEffect(() => {
        // Wait for Supabase client to be ready before fetching
        if (!id || !isReady) {
            return;
        }
        fetchClientById(id);
        fetchOverrides(id);
    }, [id, isReady, fetchClientById, fetchOverrides]);

    // Update formData when client changes
    useEffect(() => {
        if (client) {
            setFormData(client);
        }
    }, [client]);

    // Initialize editing prices with current overrides
    useEffect(() => {
        const priceMap: { [jobTypeId: string]: string } = {};
        const taxRateMap: { [jobTypeId: string]: string } = {};
        overrides.forEach((override) => {
            priceMap[override.job_type_id] = override.price;
            taxRateMap[override.job_type_id] = override.tax_rate != null ? formatTaxPercent(override.tax_rate) : '';
        });
        setEditingPrices(priceMap);
        setEditingTaxRates(taxRateMap);
    }, [overrides]);

    const handleSave = async () => {
        if (!client) {
            showSnackbar('No client data to save', 'warning');
            return;
        }

        if (!client.first_name || !client.last_name) {
            showSnackbar('First name and last name are required', 'warning');
            return;
        }

        if (client.email && !isValidEmail(client.email)) {
            showSnackbar('Please enter a valid email address', 'warning');
            return;
        }

        if (client.alt_email && !isValidEmail(client.alt_email)) {
            showSnackbar('Please enter a valid alternate email address', 'warning');
            return;
        }

        try {
            setSaving(true);
            await updateClient(id!, {
                first_name: client.first_name,
                last_name: client.last_name,
                email: client.email,
                phone: client.phone,
                city: client.city,
                state: client.state,
                zip: client.zip,
                first_street: client.first_street,
                second_street: client.second_street,
                alt_email: client.alt_email,
                updated_at: new Date().toISOString(),
            });
            showSnackbar('Client updated successfully!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleSaveOverride = async (jobTypeId: string) => {
        try {
            if (!id) {
                showSnackbar('Client ID is missing', 'warning');
                return;
            }
            setSaving(true);
            const price = editingPrices[jobTypeId];
            if (!price || isNaN(parseFloat(price))) {
                showSnackbar('Please enter a valid price', 'warning');
                return;
            }
            const taxRate = parseNumericValue(editingTaxRates[jobTypeId]);
            if (taxRate != null && (taxRate < 0 || taxRate > 100)) {
                showSnackbar('Tax rate must be between 0 and 100', 'warning');
                return;
            }
            await upsertOverride(id, jobTypeId, price, taxRate ?? null);
            setEditingOverrideId(null);
            showSnackbar('Job type override saved!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteOverride = async (overrideId: string) => {
        if (!confirm('Are you sure you want to delete this price override?')) {
            return;
        }

        try {
            setSaving(true);
            await deleteOverride(overrideId);
            showSnackbar('Price override deleted!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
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
            await deleteClient(id!);
            router.push('/(tabs)/clients');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handlePriceChange = (jobTypeId: string, text: string) => {
        // Remove any non-numeric characters except decimal point
        let cleaned = text.replace(/[^0-9.]/g, '');

        // Only allow one decimal point
        const parts = cleaned.split('.');
        if (parts.length > 2) {
            cleaned = parts[0] + '.' + parts.slice(1).join('');
        }

        // Limit to 2 decimal places
        if (parts.length === 2 && parts[1].length > 2) {
            cleaned = parts[0] + '.' + parts[1].substring(0, 2);
        }

        // Don't allow starting with multiple zeros unless followed by decimal
        if (cleaned.length > 1 && cleaned[0] === '0' && cleaned[1] !== '.') {
            cleaned = cleaned.substring(1);
        }

        setEditingPrices({...editingPrices, [jobTypeId]: cleaned});
    };

    const handleTaxRateChange = (jobTypeId: string, text: string) => {
        setEditingTaxRates({...editingTaxRates, [jobTypeId]: sanitizeTaxRateInput(text)});
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large"/>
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

    if (!client) {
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
                <View
                    className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark">
                    <View className="flex-row items-center justify-between">
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                            Edit Client
                        </Text>
                        <Pressable
                            onPress={handleDelete}
                            className="px-4 py-2 rounded-lg bg-red-500/10 active:opacity-80"
                            disabled={saving || loading}
                        >
                            <Text className="text-red-500 font-semibold">Delete</Text>
                        </Pressable>
                    </View>
                </View>

                {/* Two-Column Content */}
                <ScrollView className="flex-1" contentContainerStyle={{flexGrow: 1}}>
                    <View className="flex-row flex-1">
                        {/* Left Column: Client Info */}
                        <View className="flex-1 px-6 py-6 border-r border-border dark:border-border-dark flex-col">
                            <Text className="text-xl font-bold text-foreground dark:text-foreground-dark mb-6">
                                Client Information
                            </Text>

                            {/* Form Fields Container */}
                            <View className="flex-1">
                                {/* Name Row */}
                                <View className="flex-row gap-2 mb-4">
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            First Name
                                        </Text>
                                        <TextInput
                                            placeholder="First Name"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.first_name || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, first_name: text})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Last Name
                                        </Text>
                                        <TextInput
                                            placeholder="Last Name"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.last_name || ''}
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
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Email
                                        </Text>
                                        <TextInput
                                            placeholder="Email"
                                            placeholderTextColor="#9ca3af"
                                            keyboardType="email-address"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.email || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, email: text})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Alt Email
                                        </Text>
                                        <TextInput
                                            placeholder="Alt Email"
                                            placeholderTextColor="#9ca3af"
                                            keyboardType="email-address"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.alt_email || ''}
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
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Phone
                                        </Text>
                                        <TextInput
                                            placeholder="Phone"
                                            placeholderTextColor="#9ca3af"
                                            keyboardType="phone-pad"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.phone || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, phone: formatPhoneNumber(text)})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1"></View>
                                </View>

                                {/*First Street/Second Street Row*/}
                                <View className="flex-row gap-2 mb-4">
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            First Street
                                        </Text>
                                        <TextInput
                                            placeholder="First Street"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.first_street || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, first_street: text})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Second Street
                                        </Text>
                                        <TextInput
                                            placeholder="Second Street"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.second_street || ''}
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
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            City
                                        </Text>
                                        <TextInput
                                            placeholder="City"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.city || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, city: text})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            State
                                        </Text>
                                        <TextInput
                                            placeholder="State"
                                            placeholderTextColor="#9ca3af"
                                            maxLength={2}
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.state || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, state: text.toUpperCase()})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                    <View className="flex-1">
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                            Zip
                                        </Text>
                                        <TextInput
                                            placeholder="Zip"
                                            placeholderTextColor="#9ca3af"
                                            keyboardType="number-pad"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                            value={formData?.zip || ''}
                                            onChangeText={(text) =>
                                                setFormData({...formData, zip: text})
                                            }
                                            editable={!saving && !loading}
                                        />
                                    </View>
                                </View>
                            </View>

                            {/* Save Button */}
                            <View className="gap-3 mt-6 pt-6">
                                <Pressable
                                    onPress={handleSave}
                                    className="py-3 rounded-lg bg-primary active:opacity-90"
                                    disabled={saving || loading}
                                >
                                    <Text className="text-center font-semibold text-white">
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>

                        {/* Right Column: Job Type Overrides */}
                        <View className="flex-1 px-6 py-6">
                            <Text className="text-xl font-bold text-foreground dark:text-foreground-dark mb-6">
                                Job Type Pricing Overrides
                            </Text>

                            {jobTypesLoading ? (
                                <View className="py-8 items-center">
                                    <ActivityIndicator size="small"/>
                                </View>
                            ) : jobTypes.length === 0 ? (
                                <View className="py-8 items-center">
                                    <Text className="text-muted-foreground dark:text-muted-foreground-dark text-sm">
                                        No job types available
                                    </Text>
                                </View>
                            ) : (
                                <View className="gap-3">
                                    {jobTypes.map((jobType) => {
                                        const override = overrides.find((o) => o.job_type_id === jobType.id);
                                        const isEditing = editingOverrideId === jobType.id;
                                        const currentPrice = editingPrices[jobType.id] || override?.price || '';
                                        const currentTaxRate = editingTaxRates[jobType.id] || '';
                                        const defaultPrice = (typeof jobType.default_price === 'string'
                                            ? parseFloat(jobType.default_price)
                                            : jobType.default_price).toFixed(2);
                                        const defaultTaxRate = formatTaxPercent(jobType.tax_rate ?? 0);

                                        return (
                                            <View
                                                key={jobType.id}
                                                className="p-4 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark"
                                            >
                                                <View className="flex-row items-center justify-between mb-2">
                                                    <Text
                                                        className="text-foreground dark:text-foreground-dark font-semibold">
                                                        {jobType.name}
                                                    </Text>
                                                    {override && (
                                                        <Text className="text-xs text-blue-500 font-semibold">
                                                            Custom
                                                        </Text>
                                                    )}
                                                </View>

                                                <View className="flex-row items-center gap-2 mb-3">
                                                    <Text
                                                        className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                                                        Default:
                                                        ${defaultPrice} {(jobType.payment_type?.trim() || '').toLowerCase() === 'hourly' ? '/hour' : 'One-Time'}
                                                    </Text>
                                                    <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                                                        Tax: {defaultTaxRate}%
                                                    </Text>
                                                    {override && (
                                                        <View className="flex-row items-center gap-2">
                                                            <Text className="text-sm font-semibold text-blue-500">
                                                                Custom: ${parseFloat(override.price).toFixed(2)}
                                                            </Text>
                                                            <Text className="text-sm font-semibold text-blue-500">
                                                                Tax: {formatTaxPercent(override.tax_rate ?? jobType.tax_rate ?? 0)}%
                                                            </Text>
                                                            <Text
                                                                className={`text-sm font-semibold ${(jobType.payment_type?.trim() || '').toLowerCase() === 'hourly' ? 'text-blue-500' : 'text-primary'}`}>
                                                                {(jobType.payment_type?.trim() || '').toLowerCase() === 'hourly' ? '/hour' : 'One-Time'}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>
                                                {isEditing ? (
                                                    <View className="gap-2">
                                                        <View className="flex-row gap-2">
                                                            <View className="flex-1">
                                                                <TextInput
                                                                    placeholder="Enter price"
                                                                    placeholderTextColor="#9ca3af"
                                                                    keyboardType="decimal-pad"
                                                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                                                    value={currentPrice}
                                                                    onChangeText={(text) =>
                                                                        handlePriceChange(jobType.id, text)
                                                                    }
                                                                    editable={!saving}
                                                                />
                                                            </View>
                                                            <View className="w-32">
                                                                <TextInput
                                                                    placeholder="Tax %"
                                                                    placeholderTextColor="#9ca3af"
                                                                    keyboardType="decimal-pad"
                                                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                                                    value={currentTaxRate}
                                                                    onChangeText={(text) =>
                                                                        handleTaxRateChange(jobType.id, text)
                                                                    }
                                                                    editable={!saving}
                                                                />
                                                            </View>
                                                        </View>
                                                        <View className="flex-row gap-2">
                                                            <Pressable
                                                                onPress={() => handleSaveOverride(jobType.id)}
                                                                className={`px-3 py-2 rounded-lg bg-green-500 active:opacity-80 ${saving || !currentPrice.trim() ? 'opacity-50' : ''}`}
                                                                disabled={saving}
                                                            >
                                                                <Ionicons name="checkmark" size={20} color="#f1f5f9"/>
                                                            </Pressable>
                                                            <Pressable
                                                                onPress={() => {
                                                                    setEditingOverrideId(null);
                                                                    setEditingPrices({
                                                                        ...editingPrices,
                                                                        [jobType.id]: override?.price || '',
                                                                    });
                                                                    setEditingTaxRates({
                                                                        ...editingTaxRates,
                                                                        [jobType.id]: override?.tax_rate != null ? formatTaxPercent(override.tax_rate) : '',
                                                                    });
                                                                }}
                                                                className={`px-3 py-2 rounded-lg bg-gray-500/20 active:opacity-80 ${saving || !currentPrice.trim() ? 'opacity-50' : ''}`}
                                                                disabled={saving}
                                                            >
                                                                <Ionicons
                                                                    name="close"
                                                                    size={20}
                                                                    color="#f1f5f9"
                                                                />
                                                            </Pressable>
                                                        </View>
                                                    </View>
                                                ) : (
                                                    <View className="flex-row gap-2">
                                                        <Pressable
                                                            onPress={() => {
                                                                setEditingOverrideId(jobType.id);
                                                                if (!editingPrices[jobType.id]) {
                                                                    setEditingPrices({
                                                                        ...editingPrices,
                                                                        [jobType.id]: override?.price || '',
                                                                    });
                                                                }
                                                                if (!(jobType.id in editingTaxRates)) {
                                                                    setEditingTaxRates({
                                                                        ...editingTaxRates,
                                                                        [jobType.id]: override?.tax_rate != null ? formatTaxPercent(override.tax_rate) : '',
                                                                    });
                                                                }
                                                            }}
                                                            className="flex-1 px-3 py-2 rounded-lg bg-blue-500/20 active:opacity-80"
                                                            disabled={saving}
                                                        >
                                                            <Text className="text-center text-blue-500 font-semibold">
                                                                {override ? 'Edit' : 'Add Override'}
                                                            </Text>
                                                        </Pressable>
                                                        {override && (
                                                            <Pressable
                                                                onPress={() =>
                                                                    handleDeleteOverride(override.id)
                                                                }
                                                                className="flex-1 px-3 py-2 rounded-lg bg-gray-500/20 active:opacity-80"
                                                                disabled={saving}
                                                            >
                                                                <Text
                                                                    className="text-center text-foreground dark:text-muted-foreground-dark font-semibold">
                                                                    Reset to Default
                                                                </Text>
                                                            </Pressable>
                                                        )}
                                                    </View>
                                                )}
                                            </View>
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    </View>
                </ScrollView>
            </View>
            <Footer/>
        </SafeAreaView>
    );
}

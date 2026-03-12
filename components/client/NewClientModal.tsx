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

import {Modal, Pressable, Text, TextInput, View} from 'react-native';
import {useState} from 'react';
import {useAuth} from '@clerk/clerk-expo';
import {useColorScheme} from '@/components/useColorScheme';
import {useClient} from '@/hooks/useClient';
import {useSnackbar} from '@/lib/SnackbarContext';
import {ClientInsert} from "@/lib/types";

interface NewClientModalProps {
    visible: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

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

export default function NewClientModal({visible, onClose, onSuccess}: NewClientModalProps) {
    const {userId} = useAuth();
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {insertClient, isReady} = useClient();
    const {showSnackbar} = useSnackbar();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState<ClientInsert>({
        clerk_id: userId || '',
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        city: '',
        state: '',
        zip: '',
        first_street: '',
        second_street: '',
        alt_email: '',
    });

    const handleSave = async () => {
        if (!isReady) {
            showSnackbar('Please wait for the app to initialize', 'warning');
            return;
        }

        if (!formData.first_name || !formData.last_name) {
            showSnackbar('First name and last name are required', 'warning');
            return;
        }

        if (formData.email && !isValidEmail(formData.email)) {
            showSnackbar('Please enter a valid email address', 'warning');
            return;
        }

        if (formData.alt_email && !isValidEmail(formData.alt_email)) {
            showSnackbar('Please enter a valid alternate email address', 'warning');
            return;
        }

        formData.created_at = new Date().toISOString();

        try {
            setLoading(true);
            await insertClient(formData);

            // Reset form
            setFormData({
                clerk_id: userId || '',
                first_name: '',
                last_name: '',
                email: '',
                phone: '',
                city: '',
                state: '',
                zip: '',
                first_street: '',
                second_street: '',
                alt_email: '',
            });

            onSuccess?.();
            onClose();
        } catch (err: any) {
            showSnackbar(err.message, 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        if (!loading) {
            onClose();
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleClose}
        >
            <View style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                  className={`flex-1 items-center justify-center px-4 ${isDark ? 'dark' : ''}`}>
                {/* Popup Container */}
                <View
                    className="w-full max-w-md bg-card dark:bg-card-dark rounded-2xl shadow-2xl overflow-hidden border border-border dark:border-border-dark">
                    {/* Header */}
                    <View
                        className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark flex-row items-center justify-between">
                        <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                            New Client
                        </Text>
                        <Pressable
                            onPress={handleClose}
                            className="p-2 active:opacity-70"
                            disabled={loading}
                        >
                            <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">✕</Text>
                        </Pressable>
                    </View>

                    {/* Form Content */}
                    <View className="px-6 py-4">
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                        setFormData({...formData, phone: formatPhoneNumber(text)})
                                    }
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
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
                                    editable={!loading}
                                />
                            </View>
                        </View>
                    </View>

                    {/* Footer Buttons */}
                    <View
                        className="flex-row gap-3 px-6 py-4 bg-background dark:bg-background-dark border-t border-border dark:border-border-dark">
                        <Pressable
                            onPress={handleClose}
                            className="flex-1 py-3 rounded-lg bg-muted/20 active:opacity-80"
                            disabled={loading}
                        >
                            <Text className="text-center font-semibold text-foreground dark:text-foreground-dark">
                                Cancel
                            </Text>
                        </Pressable>
                        <Pressable
                            onPress={handleSave}
                            className="flex-1 py-3 rounded-lg bg-primary active:opacity-90"
                            disabled={loading}
                        >
                            <Text className="text-center font-semibold text-foreground dark:text-foreground-dark">
                                {loading ? 'Saving...' : 'Save'}
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}


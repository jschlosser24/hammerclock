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

import {Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {useEffect, useState} from 'react';
import {useColorScheme} from '@/components/useColorScheme';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Ionicons} from '@expo/vector-icons';
import {JobType, WorkLog} from '@/lib/types';

interface EditTodoModalProps {
    visible: boolean;
    workLog: WorkLog | null;
    jobType: JobType | null;
    onClose: () => void;
    onSave: (updatedLog: Partial<WorkLog>) => Promise<void>;
    loading: boolean;
}

export default function EditTodoModal({visible, workLog, jobType, onClose, onSave, loading}: EditTodoModalProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();
    const [hours, setHours] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (workLog && jobType && visible) {
            setHours((workLog.hours?.toString()) ?? '');
            setNotes(workLog.notes ?? '');
        }
    }, [workLog, jobType, visible]);

    const handleSave = async () => {
        if (!workLog || !jobType) return;

        try {
            setSaving(true);
            const updates: Partial<WorkLog> = {
                updated_at: new Date().toISOString(),
            };

            // Update hours if it's an hourly job
            if (jobType.payment_type === 'hourly' && hours) {
                updates.hours = parseFloat(hours);
            }

            // Update notes
            if (notes !== undefined) {
                updates.notes = notes || null;
            }

            await onSave(updates);
            showSnackbar('Job updated successfully!', 'success');
            onClose();
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Failed to save job';
            showSnackbar(`Error: ${errorMessage}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    // Don't render anything if the modal is not visible
    if (!visible) {
        return null;
    }

    // Don't show error modal, just don't render if data is missing
    if (!workLog || !jobType) {
        return null;
    }

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <View className="flex-1 bg-black/50 items-center justify-center px-4">
                <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} w-full rounded-2xl p-6 max-w-md`}>
                    <View className="flex-row items-center justify-between mb-6">
                        <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                            Edit Job
                        </Text>
                        <Pressable onPress={onClose}>
                            <Ionicons name="close" size={24} color={isDark ? '#f1f5f9' : '#0f172a'}/>
                        </Pressable>
                    </View>

                    <ScrollView>
                        {/* Job Type Display */}
                        <View className="mb-4">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                  className="text-sm font-semibold mb-2">
                                Job Type
                            </Text>
                            <View className={`px-3 py-2 rounded-lg ${isDark ? 'bg-background-dark' : 'bg-background'}`}>
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm">
                                    {jobType.name}
                                </Text>
                            </View>
                        </View>

                        {/* Job Price Display */}
                        <View className="mb-4">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                  className="text-sm font-semibold mb-2">
                                Price
                            </Text>
                            <View className={`px-3 py-2 rounded-lg ${isDark ? 'bg-background-dark' : 'bg-background'}`}>
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-sm">
                                    ${jobType.default_price}
                                    {jobType.payment_type === 'hourly' ? ' per hour' : ''}
                                </Text>
                            </View>
                        </View>

                        {/* Hours Input (only for hourly) */}
                        {jobType.payment_type === 'hourly' && (
                            <View className="mb-4">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-sm font-semibold mb-2">
                                    Hours
                                </Text>
                                <TextInput
                                    placeholder="Enter hours"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    keyboardType="decimal-pad"
                                    className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                    value={hours}
                                    onChangeText={setHours}
                                    editable={!saving}
                                />
                            </View>
                        )}

                        {/* Notes Input */}
                        <View className="mb-6">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                  className="text-sm font-semibold mb-2">
                                Notes
                            </Text>
                            <TextInput
                                placeholder="Add notes (optional)"
                                placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                className={`px-3 py-2 rounded-lg border min-h-20 ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                value={notes}
                                onChangeText={setNotes}
                                editable={!saving}
                                multiline={true}
                            />
                        </View>

                        {/* Action Buttons */}
                        <View className="flex-row gap-3">
                            <Pressable
                                onPress={onClose}
                                className={`flex-1 px-4 py-3 rounded-lg border active:opacity-80 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                disabled={saving}
                            >
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-center font-semibold">
                                    Cancel
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={handleSave}
                                className="flex-1 px-4 py-3 rounded-lg bg-primary active:opacity-90"
                                disabled={saving}
                            >
                                <Text className="text-center text-white font-semibold">
                                    {saving ? 'Saving...' : 'Save'}
                                </Text>
                            </Pressable>
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}


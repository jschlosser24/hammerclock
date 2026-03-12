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

import React from 'react';
import {Modal, Pressable, Text, View} from 'react-native';
import {useColorScheme} from '@/components/useColorScheme';

interface ConfirmationDialogProps {
    visible: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmText?: string;
    cancelText?: string;
    variant?: 'default' | 'destructive';
}

export default function ConfirmationDialog({
                                               visible,
                                               title,
                                               message,
                                               onConfirm,
                                               onCancel,
                                               confirmText = 'Confirm',
                                               cancelText = 'Cancel',
                                               variant = 'default',
                                           }: ConfirmationDialogProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onCancel}
        >
            <View className={`flex-1 justify-center items-center bg-black/50 px-4 ${isDark ? 'dark' : ''}`}>
                <View
                    className="w-full max-w-md bg-card dark:bg-card-dark rounded-2xl shadow-2xl overflow-hidden border border-border dark:border-border-dark">
                    {/* Header */}
                    <View
                        className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark">
                        <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                            {title}
                        </Text>
                    </View>

                    {/* Message Content */}
                    <View className="px-6 py-4">
                        <Text className="text-muted-foreground dark:text-muted-dark">
                            {message}
                        </Text>
                    </View>

                    {/* Action Buttons */}
                    <View
                        className="flex-row gap-3 px-6 py-4 bg-background dark:bg-background-dark border-t border-border dark:border-border-dark">
                        <Pressable
                            onPress={onCancel}
                            className="flex-1 py-3 rounded-lg bg-muted/20 active:opacity-80"
                        >
                            <Text className="text-center font-semibold text-foreground dark:text-foreground-dark">
                                {cancelText}
                            </Text>
                        </Pressable>

                        <Pressable
                            onPress={onConfirm}
                            className={`flex-1 py-3 rounded-lg active:opacity-90 ${
                                variant === 'destructive'
                                    ? 'bg-destructive'
                                    : 'bg-primary'
                            }`}
                        >
                            <Text className="text-center font-semibold text-foreground dark:text-foreground-dark">
                                {confirmText}
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}


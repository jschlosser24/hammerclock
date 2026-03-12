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

import {Animated, Platform, Pressable, Text, View} from 'react-native';
import {useEffect, useRef, useState} from 'react';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';

export type SnackbarType = 'success' | 'error' | 'info' | 'warning';

export interface SnackbarMessage {
    id: string;
    message: string;
    type: SnackbarType;
    duration?: number;
}

interface SnackbarProps {
    message: SnackbarMessage | null;
    onDismiss: () => void;
}

const getColorConfig = (type: SnackbarType, isDark: boolean) => {
    switch (type) {
        case 'success':
            return {
                bg: isDark ? '#065f46' : '#ecfdf5',
                text: isDark ? '#d1fae5' : '#047857',
                icon: '#10b981',
                border: isDark ? '#047857' : '#a7f3d0',
            };
        case 'error':
            return {
                bg: isDark ? '#7f1d1d' : '#fef2f2',
                text: isDark ? '#fecaca' : '#dc2626',
                icon: '#ef4444',
                border: isDark ? '#991b1b' : '#fecaca',
            };
        case 'warning':
            return {
                bg: isDark ? '#78350f' : '#fffbeb',
                text: isDark ? '#fde68a' : '#b45309',
                icon: '#f59e0b',
                border: isDark ? '#92400e' : '#fcd34d',
            };
        case 'info':
        default:
            return {
                bg: isDark ? '#0c2d48' : '#eff6ff',
                text: isDark ? '#bae6fd' : '#0284c7',
                icon: '#3b82f6',
                border: isDark ? '#0f4a8a' : '#bfdbfe',
            };
    }
};

const getIcon = (type: SnackbarType): any => {
    switch (type) {
        case 'success':
            return 'checkmark-circle';
        case 'error':
            return 'alert-circle';
        case 'warning':
            return 'warning';
        case 'info':
        default:
            return 'information-circle';
    }
};

export function Snackbar({message, onDismiss}: SnackbarProps) {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const slideAnim = useRef(new Animated.Value(0)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (message) {
            setVisible(true);
            Animated.parallel([
                Animated.timing(slideAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: Platform.OS !== 'web',
                }),
                Animated.timing(opacityAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: Platform.OS !== 'web',
                }),
            ]).start();

            const timer = setTimeout(() => {
                handleDismiss();
            }, message.duration || 4000);

            return () => clearTimeout(timer);
        }
    }, [message]);

    const handleDismiss = () => {
        Animated.parallel([
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 300,
                useNativeDriver: Platform.OS !== 'web',
            }),
            Animated.timing(opacityAnim, {
                toValue: 0,
                duration: 300,
                useNativeDriver: Platform.OS !== 'web',
            }),
        ]).start(() => {
            setVisible(false);
            onDismiss();
        });
    };

    if (!visible || !message) {
        return null;
    }

    const colors = getColorConfig(message.type, isDark);
    const translateY = slideAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [100, 0],
    });

    return (
        <Animated.View
            style={{
                opacity: opacityAnim,
                transform: Platform.OS !== 'web' ? [{translateY}] : undefined,
                position: 'absolute',
                bottom: 20,
                left: 0,
                right: 0,
                zIndex: 99999,
                alignItems: 'center',
                paddingHorizontal: 16,
            }}
            pointerEvents="box-none"
        >
            <View
                style={{
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                    maxWidth: 500,
                    width: '100%',
                }}
                className="rounded-lg border p-4 flex-row items-center justify-between"
            >
                <View className="flex-row items-center gap-3 flex-1">
                    <Ionicons
                        name={getIcon(message.type)}
                        size={20}
                        color={colors.icon}
                    />
                    <Text
                        style={{color: colors.text}}
                        className="text-sm font-medium flex-1"
                        numberOfLines={2}
                    >
                        {message.message}
                    </Text>
                </View>
                <Pressable onPress={handleDismiss} className="ml-2">
                    <Ionicons
                        name="close"
                        size={20}
                        color={colors.text}
                    />
                </Pressable>
            </View>
        </Animated.View>
    );
}


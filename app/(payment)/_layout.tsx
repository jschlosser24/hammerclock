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

import {DarkTheme, DefaultTheme, ThemeProvider} from '@react-navigation/native';
import {Slot} from 'expo-router';
import {View} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import {useColorScheme} from '@/components/useColorScheme';

export default function PaymentLayout() {
    const colorScheme = useColorScheme();

    return (
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <SafeAreaProvider>
                <View className={`flex-1 bg-white dark:bg-slate-900 ${colorScheme === 'dark' ? 'dark' : ''}`}>
                    <Slot/>
                </View>
            </SafeAreaProvider>
        </ThemeProvider>
    );
}

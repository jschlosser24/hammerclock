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

import {Link, Stack} from 'expo-router';
import {Text, View} from 'react-native';

export default function NotFoundScreen() {
    return (
        <>
            <Stack.Screen options={{title: 'Oops!'}}/>
            <View className="flex-1 items-center justify-center p-5 bg-background dark:bg-background-dark">
                <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                    This screen doesn't exist.
                </Text>

                <Link href="/(tabs)/dashboard" className="mt-4 py-4 px-6 rounded-lg bg-primary active:opacity-80">
                    <Text className="text-base text-foreground dark:text-foreground-dark font-semibold">
                        Go to dashboard!
                    </Text>
                </Link>
            </View>
        </>
    );
}

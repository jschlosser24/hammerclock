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

import {Platform, Text, View} from 'react-native';

export function Footer() {
    // Only show footer on web, not on mobile
    // Mobile users see it via the app UI (nav bars, etc.)
    if (Platform.OS !== 'web') {
        return null;
    }

    return (
        <View
            className="px-6 py-4 border-t border-border dark:border-border-dark bg-background dark:bg-background-dark">
            <Text className="text-xs text-muted-foreground dark:text-muted-foreground-dark text-center">
                © {new Date().getFullYear()} Hammer & Clock. All rights reserved.
            </Text>
        </View>
    );
}


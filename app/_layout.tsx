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

import FontAwesome from '@expo/vector-icons/FontAwesome';
import {DarkTheme, DefaultTheme, ThemeProvider} from '@react-navigation/native';
import {useFonts} from 'expo-font';
import {Slot, useRouter, useSegments} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {useEffect} from 'react';
import 'react-native-reanimated';
import "../global.css"

import {useColorScheme} from '@/components/useColorScheme';
import {ClerkProvider, SignedIn, SignedOut} from "@clerk/clerk-expo";
import {tokenCache} from '@clerk/clerk-expo/token-cache'
import {Pressable, Text, View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {SupabaseAuthSync} from "@/lib/SupabaseAuthSync";
import {SnackbarProvider, useSnackbar} from "@/lib/SnackbarContext";
import {Snackbar} from "@/components/Snackbar";


export {
    // Catch any errors thrown by the Layout component.
    ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
    // Ensure that reloading on `/modal` keeps a back button present.
    initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

function SnackbarRenderer() {
    const {currentMessage, dismissSnackbar} = useSnackbar();
    return <Snackbar message={currentMessage} onDismiss={dismissSnackbar}/>;
}

export default function RootLayout() {
    const segments = useSegments();

    useEffect(() => {
        // Simple auth redirect logic
        const inPublicGroup = segments[0] === '(auth)' || segments[0] === '(payment)';

        // Hide splash after a bit (or on auth load)
        setTimeout(() => SplashScreen.hideAsync(), 1500);
    }, [segments]);

    const [loaded, error] = useFonts({
        SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
        ...FontAwesome.font,
    });

    // Expo Router uses Error Boundaries to catch errors in the navigation tree.
    useEffect(() => {
        if (error) throw error;
    }, [error]);

    useEffect(() => {
        if (loaded) {
            SplashScreen.hideAsync();
        }
    }, [loaded]);

    if (!loaded) {
        return null;
    }

    return <RootLayoutNav/>;
}

function RootLayoutNav() {
    const colorScheme = useColorScheme();
    const segments = useSegments();
    const inPublicGroup = segments[0] === '(auth)' || segments[0] === '(payment)';
    const router = useRouter();

    return (
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
            <SnackbarProvider>
                <View className={`flex-1 ${colorScheme === 'dark' ? 'dark' : ''}`}>
                    <ClerkProvider tokenCache={tokenCache}>
                        <SupabaseAuthSync>
                            {inPublicGroup ? (
                                // Auth routes - always render them
                                <Slot/>
                            ) : (
                                // App routes - only show signed-in
                                <>
                                    <SignedIn>
                                        <Slot/>
                                    </SignedIn>
                                    <SignedOut>
                                        {/* Landing/auth card for unsigned users */}
                                        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
                                            <View className="flex-1 items-center justify-center px-6 py-12">
                                                {/* Card container */}
                                                <View
                                                    className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-700">
                                                    {/* Header */}
                                                    <View className="px-8 pt-10 pb-6 bg-primary/10 dark:bg-primary/20">
                                                        <Text
                                                            className="text-3xl font-bold text-center text-primary dark:text-primary-light">
                                                            Hammer & Clock
                                                        </Text>
                                                        <Text
                                                            className="text-center text-gray-600 dark:text-gray-300 mt-3 text-lg">
                                                            Track time. Bill clients. Get paid.
                                                        </Text>
                                                    </View>

                                                    {/* Buttons area */}
                                                    <View className="p-8 space-y-6">
                                                        <Pressable
                                                            onPress={() => router.push('/(auth)/sign-in')}
                                                            className="bg-primary py-5 rounded-xl items-center shadow-md active:opacity-90 transition-opacity hover:bg-primary-hover"
                                                        >
                                                            <Text
                                                                className="text-foreground dark:text-foreground-dark text-xl font-semibold">
                                                                Sign In
                                                            </Text>
                                                        </Pressable>

                                                        <Pressable
                                                            onPress={() => router.push('/(auth)/sign-up')}
                                                            className="border-2 border-primary py-5 rounded-xl items-center bg-transparent active:bg-primary/10 transition-colors hover:bg-primary-hover/10"
                                                        >
                                                            <Text
                                                                className="text-primary dark:text-primary-light text-xl font-semibold">
                                                                Create Account
                                                            </Text>
                                                        </Pressable>

                                                        {/* Optional: guest / demo link */}
                                                        <Text
                                                            className="text-center text-gray-500 dark:text-gray-400 text-sm mt-4">
                                                            Or continue as guest (coming soon)
                                                        </Text>
                                                    </View>
                                                </View>
                                            </View>
                                        </SafeAreaView>
                                    </SignedOut>
                                </>
                            )}
                        </SupabaseAuthSync>
                    </ClerkProvider>
                    <SnackbarRenderer/>
                </View>
            </SnackbarProvider>
        </ThemeProvider>
    );
}

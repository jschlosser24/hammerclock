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

// app/(auth)/sign-in.tsx
import {useSignIn} from '@clerk/clerk-expo';
import type {EmailCodeFactor} from '@clerk/types';
import {Link, useRouter} from 'expo-router';
import * as React from 'react';
import {Pressable, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons'; // for Google icon

export default function SignInScreen() {
    const {signIn, setActive, isLoaded} = useSignIn();
    const router = useRouter();

    const [emailAddress, setEmailAddress] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [code, setCode] = React.useState('');
    const [showEmailCode, setShowEmailCode] = React.useState(false);

    // Google Sign-In handler
    const onGoogleSignInPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            await signIn.authenticateWithRedirect({
                strategy: 'oauth_google',
                redirectUrl: '/(auth)/sso-callback', // Clerk auto-creates this route
                redirectUrlComplete: '/(tabs)/dashboard',
            });
        } catch (err) {
            console.error('Google sign-in error:', JSON.stringify(err, null, 2));
        }
    }, [isLoaded, signIn]);

    const onSignInPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            const signInAttempt = await signIn.create({
                identifier: emailAddress,
                password,
            });

            if (signInAttempt.status === 'complete') {
                await setActive({
                    session: signInAttempt.createdSessionId,
                    navigate: async ({session}) => {
                        if (session?.currentTask) {
                            return;
                        }
                        router.replace('/(tabs)/dashboard');
                    },
                });
            } else if (signInAttempt.status === 'needs_second_factor') {
                const emailCodeFactor = signInAttempt.supportedSecondFactors?.find(
                    (factor): factor is EmailCodeFactor => factor.strategy === 'email_code',
                );

                if (emailCodeFactor) {
                    await signIn.prepareSecondFactor({
                        strategy: 'email_code',
                        emailAddressId: emailCodeFactor.emailAddressId,
                    });
                    setShowEmailCode(true);
                }
            } else {
                console.error(JSON.stringify(signInAttempt, null, 2));
            }
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
        }
    }, [isLoaded, signIn, setActive, router, emailAddress, password]);

    const onVerifyPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            const signInAttempt = await signIn.attemptSecondFactor({
                strategy: 'email_code',
                code,
            });

            if (signInAttempt.status === 'complete') {
                await setActive({
                    session: signInAttempt.createdSessionId,
                    navigate: async ({session}) => {
                        if (session?.currentTask) {
                            return;
                        }
                        router.replace('/(tabs)/dashboard');
                    },
                });
            } else {
                console.error(JSON.stringify(signInAttempt, null, 2));
            }
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
        }
    }, [isLoaded, signIn, setActive, router, code]);

    // Verification code screen
    if (showEmailCode) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
                <View className="flex-1 items-center justify-center px-6">
                    <View
                        className="w-full max-w-md bg-card dark:bg-card-dark rounded-3xl shadow-2xl p-8 border border-border dark:border-border-dark">
                        <Text className="text-2xl font-bold text-center text-foreground dark:text-foreground-dark mb-4">
                            Verify Your Email
                        </Text>
                        <Text className="text-center text-muted-foreground dark:text-muted-foreground-dark mb-6">
                            Enter the code sent to your email
                        </Text>

                        <TextInput
                            className="w-full bg-input dark:bg-input-dark border border-input dark:border-input-dark rounded-xl px-4 py-4 text-lg text-foreground dark:text-foreground-dark placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/30 mb-6"
                            value={code}
                            placeholder="Verification code"
                            placeholderTextColor="#9ca3af"
                            onChangeText={setCode}
                            keyboardType="numeric"
                            autoFocus
                        />

                        <Pressable
                            className="bg-primary py-4 rounded-xl items-center shadow-md active:opacity-90 transition-opacity"
                            onPress={onVerifyPress}
                        >
                            <Text className="text-foreground dark:text-foreground-dark text-lg font-semibold">Verify
                                Code</Text>
                        </Pressable>
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    // Main sign-in form
    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <View className="flex-1 items-center justify-center px-6">
                <View
                    className="w-full max-w-md bg-card dark:bg-card-dark rounded-3xl shadow-2xl p-8 border border-border dark:border-border-dark">
                    {/* Header */}
                    <Text className="text-3xl font-bold text-center text-foreground dark:text-foreground-dark mb-2">
                        Hammer & Clock
                    </Text>
                    <Text className="text-center text-muted-foreground dark:text-muted-foreground-dark text-lg mb-8">
                        Welcome back
                    </Text>

                    {/* Google Sign In */}
                    <Pressable
                        className="flex-row items-center justify-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 py-4 rounded-xl mb-6 shadow-sm active:opacity-90 transition-opacity"
                        onPress={onGoogleSignInPress}
                    >
                        <Ionicons name="logo-google" size={20} color="#4285F4" style={{marginRight: 12}}/>
                        <Text className="text-foreground dark:text-foreground-dark text-lg font-medium">
                            Continue with Google
                        </Text>
                    </Pressable>

                    {/* Divider */}
                    <View className="flex-row items-center mb-6">
                        <View className="flex-1 h-px bg-gray-300 dark:bg-gray-600"/>
                        <Text className="mx-4 text-muted-foreground dark:text-muted-foreground-dark text-sm">or</Text>
                        <View className="flex-1 h-px bg-gray-300 dark:bg-gray-600"/>
                    </View>

                    {/* Email */}
                    <Text className="text-sm font-medium text-foreground dark:text-foreground-dark mb-2">
                        Email
                    </Text>
                    <TextInput
                        className="w-full bg-input dark:bg-input-dark border border-input dark:border-input-dark rounded-xl px-4 py-4 text-base text-foreground dark:text-foreground-dark placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/30 mb-6"
                        autoCapitalize="none"
                        value={emailAddress}
                        placeholder="you@example.com"
                        placeholderTextColor="#9ca3af"
                        onChangeText={setEmailAddress}
                        keyboardType="email-address"
                        autoCorrect={false}
                    />

                    {/* Password */}
                    <Text className="text-sm font-medium text-foreground dark:text-foreground-dark mb-2">
                        Password
                    </Text>
                    <TextInput
                        className="w-full bg-input dark:bg-input-dark border border-input dark:border-input-dark rounded-xl px-4 py-4 text-base text-foreground dark:text-foreground-dark placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/30 mb-8"
                        value={password}
                        placeholder="••••••••"
                        placeholderTextColor="#9ca3af"
                        secureTextEntry
                        onChangeText={setPassword}
                    />

                    {/* Email Sign In Button */}
                    <Pressable
                        className={`bg-primary py-4 rounded-xl items-center shadow-md transition-all ${
                            !emailAddress || !password ? 'opacity-60' : 'active:opacity-90 hover:bg-primary-hover'
                        }`}
                        onPress={onSignInPress}
                        disabled={!emailAddress || !password}
                    >
                        <Text className="text-foreground dark:text-foreground-dark text-lg font-semibold">Sign In</Text>
                    </Pressable>

                    {/* Sign Up link */}
                    <View className="flex-row justify-center mt-6">
                        <Text className="text-muted-foreground dark:text-muted-foreground-dark">
                            Don't have an account?{' '}
                        </Text>
                        <Link href="/(auth)/sign-up">
                            <Text className="text-primary font-medium">Sign up</Text>
                        </Link>
                    </View>
                </View>
            </View>
        </SafeAreaView>
    );
}
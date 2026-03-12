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

import {useSignUp} from '@clerk/clerk-expo';
import {Link, useRouter} from 'expo-router';
import * as React from 'react';
import {Pressable, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons'; // for Google icon

export default function SignUpScreen() {
    const {isLoaded, signUp, setActive} = useSignUp();
    const router = useRouter();

    const [emailAddress, setEmailAddress] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [code, setCode] = React.useState('');
    const [pendingVerification, setPendingVerification] = React.useState(false);

    // Google Sign-Up handler (redirect flow)
    const onGoogleSignUpPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            await signUp.authenticateWithRedirect({
                strategy: 'oauth_google',
                redirectUrl: '/(auth)/sso-callback', // Clerk handles this automatically
                redirectUrlComplete: '/(tabs)/dashboard',
            });
        } catch (err) {
            // Google sign-up error handled by Clerk
        }
    }, [isLoaded, signUp]);

    // Handle sign-up submission
    const onSignUpPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            await signUp.create({
                emailAddress,
                password,
            });

            await signUp.prepareEmailAddressVerification({strategy: 'email_code'});
            setPendingVerification(true);
        } catch (err) {
            // Sign-up error handled by Clerk UI
        }
    }, [isLoaded, signUp, emailAddress, password]);

    // Handle verification code submission
    const onVerifyPress = React.useCallback(async () => {
        if (!isLoaded) return;

        try {
            const signUpAttempt = await signUp.attemptEmailAddressVerification({code});

            if (signUpAttempt.status === 'complete') {
                // Set the active session and navigate to dashboard
                // User creation will be handled by the dashboard component
                await setActive({
                    session: signUpAttempt.createdSessionId,
                    navigate: async ({session}) => {
                        if (session?.currentTask) {
                            return;
                        }
                        router.replace('/(tabs)/dashboard');
                    },
                });
            }
        } catch (err) {
            // Verification error handled by Clerk UI
        }
    }, [isLoaded, signUp, code, setActive, router]);

    // Verification code screen
    if (pendingVerification) {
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

    // Main sign-up form
    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <View className="flex-1 items-center justify-center px-6">
                <View
                    className="w-full max-w-md bg-card dark:bg-card-dark rounded-3xl shadow-2xl p-8 border border-border dark:border-border-dark">
                    {/* Header */}
                    <Text className="text-3xl font-bold text-center text-foreground dark:text-foreground-dark mb-2">
                        Create Account
                    </Text>
                    <Text className="text-center text-muted-foreground dark:text-muted-foreground-dark text-lg mb-8">
                        Get started with Hammer & Clock
                    </Text>

                    {/* Google Sign Up */}
                    <Pressable
                        className="flex-row items-center justify-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 py-4 rounded-xl mb-6 shadow-sm active:opacity-90 transition-opacity"
                        onPress={onGoogleSignUpPress}
                    >
                        <Ionicons name="logo-google" size={20} color="#4285F4" style={{marginRight: 12}}/>
                        <Text className="text-foreground dark:text-foreground-dark text-lg font-medium">
                            Sign up with Google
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

                    {/* Sign Up Button */}
                    <Pressable
                        className={`bg-primary py-4 rounded-xl items-center shadow-md transition-all ${
                            !emailAddress || !password ? 'opacity-60' : 'active:opacity-90 hover:bg-primary-hover'
                        }`}
                        onPress={onSignUpPress}
                        disabled={!emailAddress || !password}
                    >
                        <Text className="text-foreground dark:text-foreground-dark text-lg font-semibold">Create
                            Account</Text>
                    </Pressable>

                    {/* Sign In link */}
                    <View className="flex-row justify-center mt-6">
                        <Text className="text-muted-foreground dark:text-muted-foreground-dark">
                            Already have an account?{' '}
                        </Text>
                        <Link href="/(auth)/sign-in">
                            <Text className="text-primary font-medium">Sign in</Text>
                        </Link>
                    </View>
                </View>
            </View>
        </SafeAreaView>
    );
}
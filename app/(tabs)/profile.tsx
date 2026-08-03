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

import {ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth, useUser as useClerkUser} from '@clerk/clerk-expo';
import {useEffect, useState} from "react";
import {useUser} from '@/hooks/useUser';
import {type JobType, useJobType} from '@/hooks/useJobType';
import {useSnackbar} from '@/lib/SnackbarContext';
import {User} from "@/lib/types";
import {Footer} from '@/components/Footer';
import {Ionicons} from '@expo/vector-icons';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {pickImage, uploadLogoToSupabase} from '@/lib/logoUpload';
import {formatTaxPercent, parseNumericValue, sanitizeTaxRateInput} from '@/lib/taxUtils';


export default function Profile() {
    const {userId} = useAuth();
    const clerkUser = useClerkUser().user;
    const {user, loading, error, fetchUser, updateUser, updateUserLogo, isReady} = useUser();
    const {jobTypes, loading: jobTypesLoading, insertJobType, updateJobType, deleteJobType} = useJobType();
    const {showSnackbar} = useSnackbar();
    const {client: supabase} = useSupabaseClient();
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState<Partial<User> | null>(null);
    const [logoUploading, setLogoUploading] = useState(false);

    // ...existing code...

    // Email change states
    const [showEmailChange, setShowEmailChange] = useState(false);
    const [newEmail, setNewEmail] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [showVerificationCode, setShowVerificationCode] = useState(false);
    const [emailChangeLoading, setEmailChangeLoading] = useState(false);
    const [emailChangeError, setEmailChangeError] = useState<string | null>(null);

    // Job type form states
    const [jobTypeName, setJobTypeName] = useState('');
    const [jobTypePrice, setJobTypePrice] = useState('');
    const [jobTypePaymentType, setJobTypePaymentType] = useState('one-time');
    const [jobTypeTaxRate, setJobTypeTaxRate] = useState('');
    const [editingJobType, setEditingJobType] = useState<JobType | null>(null);
    const [jobTypeSaving, setJobTypeSaving] = useState(false);

    useEffect(() => {
        // Wait for Supabase client to be ready with JWT token before fetching
        if (userId && isReady) {
            fetchUser(userId);
        }
    }, [userId, isReady, fetchUser]);

    useEffect(() => {
        if (user) {
            setFormData(user);
            setNewEmail(user.email || '');
        }
    }, [user]);

    const handleSave = async () => {
        if (!user) {
            showSnackbar('No user data to save', 'warning');
            return;
        }

        if (!formData?.first_name || !formData?.last_name) {
            showSnackbar('First name and last name are required', 'warning');
            return;
        }

        try {
            setSaving(true);
            await updateUser(userId!, {
                first_name: formData.first_name,
                last_name: formData.last_name,
                email: formData.email,
                updated_at: new Date().toISOString(),
            });
            showSnackbar('Profile updated successfully!', 'success');
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    // Handle requesting email change verification code
    const handleRequestEmailChange = async () => {
        if (!newEmail || newEmail === user?.email) {
            showSnackbar('Please enter a different email address', 'warning');
            return;
        }

        if (!clerkUser) {
            showSnackbar('User information not available', 'warning');
            return;
        }

        try {
            setEmailChangeLoading(true);
            setEmailChangeError(null);

            // Create the new email address
            // This will trigger a verification email to be sent to the new email
            const emailAddress = await clerkUser.createEmailAddress({
                email: newEmail,
            });

            // Prepare verification (this is needed before attempting verification)
            await emailAddress.prepareVerification({
                strategy: 'email_code',
            });

            // If we get here, the email was created and verification was prepared
            setShowVerificationCode(true);
        } catch (err: any) {
            console.error('Error requesting email change:', err);

            // All users (OAuth or password) get 403 if they haven't verified recently
            // For now, show the same error to all users
            if (err.status === 403 || err.message?.includes('additional verification')) {
                setEmailChangeError('For security, please sign in again to change your email address.');
            } else {
                setEmailChangeError(err.message || 'Failed to request email change');
            }
        } finally {
            setEmailChangeLoading(false);
        }
    };

    // Handle verifying email change
    const handleVerifyEmailChange = async () => {
        if (!verificationCode) {
            showSnackbar('Please enter the verification code', 'warning');
            return;
        }

        if (!clerkUser) {
            showSnackbar('User information not available', 'warning');
            return;
        }

        try {
            setEmailChangeLoading(true);
            setEmailChangeError(null);

            // Find the unverified email address that was just created
            const unverifiedEmail = clerkUser.emailAddresses.find(
                (email) => email.emailAddress === newEmail && (!email.verification?.status || email.verification.status === 'unverified')
            );

            if (!unverifiedEmail) {
                setEmailChangeError('Email address not found. Please try again.');
                return;
            }

            // Verify the new email with the code
            const verifyResult = await unverifiedEmail.attemptVerification({
                code: verificationCode,
            });

            if (verifyResult.verification?.status === 'verified') {
                // Set the new email as primary by updating the user
                await clerkUser.update({
                    primaryEmailAddressId: unverifiedEmail.id,
                });

                // Update database with new email
                await updateUser(userId!, {
                    email: newEmail,
                    updated_at: new Date().toISOString(),
                });

                // Reset states
                setShowEmailChange(false);
                setShowVerificationCode(false);
                setNewEmail('');
                setVerificationCode('');
                setFormData({...formData, email: newEmail});

                showSnackbar('Email changed successfully!', 'success');
            } else {
                setEmailChangeError('Verification failed. Please try again.');
            }
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
            setEmailChangeError(err.message || 'Failed to verify email');
        } finally {
            setEmailChangeLoading(false);
        }
    };

    // Handle adding or updating job type
    const handleSaveJobType = async () => {
        if (!jobTypeName.trim()) {
            showSnackbar('Job type name is required', 'warning');
            return;
        }

        const price = parseFloat(jobTypePrice);
        if (isNaN(price) || price < 0) {
            showSnackbar('Please enter a valid price', 'warning');
            return;
        }

        const parsedTaxRate = parseNumericValue(jobTypeTaxRate);
        if (parsedTaxRate != null && (parsedTaxRate < 0 || parsedTaxRate > 100)) {
            showSnackbar('Tax rate must be between 0 and 100', 'warning');
            return;
        }

        try {
            setJobTypeSaving(true);

            if (editingJobType) {
                // Update existing job type
                await updateJobType(editingJobType.id, {
                    name: jobTypeName.trim(),
                    default_price: price.toString(),
                    payment_type: jobTypePaymentType,
                    tax_rate: parsedTaxRate ?? null,
                    updated_at: new Date().toISOString(),
                });
            } else {
                // Create new job type
                await insertJobType({
                    clerk_id: userId!,
                    name: jobTypeName.trim(),
                    default_price: price.toString(),
                    payment_type: jobTypePaymentType,
                    tax_rate: parsedTaxRate ?? null,
                });
            }

            // Reset form
            setJobTypeName('');
            setJobTypePrice('');
            setJobTypePaymentType('one-time');
            setJobTypeTaxRate('');
            setEditingJobType(null);
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setJobTypeSaving(false);
        }
    };

    // Handle editing a job type
    const handleEditJobType = (jobType: JobType) => {
        setEditingJobType(jobType);
        setJobTypeName(jobType.name);
        setJobTypePrice(jobType.default_price.toString());
        setJobTypePaymentType(jobType.payment_type);
        setJobTypeTaxRate(jobType.tax_rate != null ? formatTaxPercent(jobType.tax_rate) : '');
    };

    // Handle canceling edit
    const handleCancelEdit = () => {
        setEditingJobType(null);
        setJobTypeName('');
        setJobTypePrice('');
        setJobTypePaymentType('one-time');
        setJobTypeTaxRate('');
    };

    // Handle price input to only allow valid dollar amounts
    const handlePriceChange = (text: string) => {
        // Remove any non-numeric characters except decimal point
        let cleaned = text.replace(/[^0-9.]/g, '');

        // Only allow one decimal point
        const parts = cleaned.split('.');
        if (parts.length > 2) {
            cleaned = parts[0] + '.' + parts.slice(1).join('');
        }

        // Limit to 2 decimal places
        if (parts.length === 2 && parts[1].length > 2) {
            cleaned = parts[0] + '.' + parts[1].substring(0, 2);
        }

        // Don't allow starting with multiple zeros unless followed by decimal
        if (cleaned.length > 1 && cleaned[0] === '0' && cleaned[1] !== '.') {
            cleaned = cleaned.substring(1);
        }

        setJobTypePrice(cleaned);
    };

    // Handle deleting a job type
    const handleDeleteJobType = async (id: string) => {
        if (!confirm('Are you sure you want to delete this job type?')) {
            return;
        }

        try {
            await deleteJobType(id);
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        }
    };

    // Handle logo upload
    const handleLogoUpload = async () => {
        try {
            if (!userId) {
                showSnackbar('User ID not available', 'error');
                return;
            }

            setLogoUploading(true);
            const image = await pickImage();

            if (!image) {
                setLogoUploading(false);
                return; // User cancelled
            }

            const logoUrl = await uploadLogoToSupabase(image.uri, userId, supabase);
            await updateUserLogo(userId, logoUrl);
            showSnackbar('Logo uploaded successfully!', 'success');
        } catch (err: any) {
            console.error('Logo upload error:', err);
            showSnackbar(`Failed to upload logo: ${(err as Error).message}`, 'error');
        } finally {
            setLogoUploading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large"/>
                </View>
            </SafeAreaView>
        );
    }

    if (error) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center p-4">
                    <Text className="text-red-500 text-center">{error}</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!user || !formData) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
                <View className="flex-1 items-center justify-center p-4">
                    <Text className="text-foreground dark:text-foreground-dark text-center">No user data
                        available</Text>
                </View>
            </SafeAreaView>
        );
    }


    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            <ScrollView
                className="flex-1"
                contentContainerStyle={{flexGrow: 1}}
                keyboardShouldPersistTaps="handled"
            >
                <View className="flex-row flex-1">
                    <View className="flex-1 px-6 py-6 border-r border-border dark:border-border-dark">
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark mb-6">
                            User Profile
                        </Text>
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
                                    value={formData.first_name ?? ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, first_name: text})
                                    }
                                    editable={!saving && !loading}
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
                                    value={formData.last_name ?? ''}
                                    onChangeText={(text) =>
                                        setFormData({...formData, last_name: text})
                                    }
                                    editable={!saving && !loading}
                                />
                            </View>
                        </View>

                        {/* Email Section */}
                        <View className="mb-6">
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-1">
                                Email
                            </Text>
                            <View className="flex-row gap-2">
                                <View className="flex-1">
                                    <TextInput
                                        placeholder="Email"
                                        placeholderTextColor="#9ca3af"
                                        className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                        value={formData.email ?? ''}
                                        editable={false}
                                    />
                                </View>
                                <Pressable
                                    onPress={() => setShowEmailChange(!showEmailChange)}
                                    className="px-4 py-2 rounded-lg bg-blue-500/20 active:opacity-90"
                                >
                                    <Text className="text-blue-500 font-semibold">Change</Text>
                                </Pressable>
                            </View>
                        </View>

                        {/* Email Change Form */}
                        {showEmailChange && (
                            <View className="mb-6 p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
                                <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-2">
                                    New Email Address
                                </Text>
                                <TextInput
                                    placeholder="Enter new email"
                                    placeholderTextColor="#9ca3af"
                                    className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark mb-3"
                                    value={newEmail}
                                    onChangeText={setNewEmail}
                                    keyboardType="email-address"
                                    editable={!emailChangeLoading}
                                />

                                {!showVerificationCode ? (
                                    <>
                                        {emailChangeError && (
                                            <Text className="text-red-500 text-sm mb-2">{emailChangeError}</Text>
                                        )}
                                        <Pressable
                                            onPress={handleRequestEmailChange}
                                            className="py-2 rounded-lg bg-blue-500 active:opacity-90"
                                            disabled={emailChangeLoading}
                                        >
                                            <Text className="text-center text-white font-semibold">
                                                {emailChangeLoading ? 'Sending code...' : 'Send Verification Code'}
                                            </Text>
                                        </Pressable>
                                    </>
                                ) : (
                                    <>
                                        <Text
                                            className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-2">
                                            Verification Code
                                        </Text>
                                        <TextInput
                                            placeholder="Enter 6-digit code"
                                            placeholderTextColor="#9ca3af"
                                            className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark mb-3"
                                            value={verificationCode}
                                            onChangeText={setVerificationCode}
                                            maxLength={6}
                                            keyboardType="number-pad"
                                            editable={!emailChangeLoading}
                                        />

                                        {emailChangeError && (
                                            <Text className="text-red-500 text-sm mb-2">{emailChangeError}</Text>
                                        )}

                                        <View className="flex-row gap-2">
                                            <Pressable
                                                onPress={() => {
                                                    setShowVerificationCode(false);
                                                    setVerificationCode('');
                                                    setEmailChangeError(null);
                                                }}
                                                className="flex-1 py-2 rounded-lg bg-gray-500/20 active:opacity-90"
                                                disabled={emailChangeLoading}
                                            >
                                                <Text className="text-center text-gray-500 font-semibold">Cancel</Text>
                                            </Pressable>
                                            <Pressable
                                                onPress={handleVerifyEmailChange}
                                                className="flex-1 py-2 rounded-lg bg-green-500 active:opacity-90"
                                                disabled={emailChangeLoading}
                                            >
                                                <Text className="text-center text-white font-semibold">
                                                    {emailChangeLoading ? 'Verifying...' : 'Verify & Change'}
                                                </Text>
                                            </Pressable>
                                        </View>
                                    </>
                                )}
                            </View>
                        )}

                        {/* Save Profile Button */}
                        <View className="flex-row gap-3 mt-6 pb-6 border-b border-border dark:border-border-dark">
                            <Pressable
                                onPress={handleSave}
                                className="flex-1 py-3 rounded-lg bg-primary active:opacity-90"
                                disabled={saving || loading}
                            >
                                <Text className="text-center font-semibold text-white">
                                    {saving ? 'Saving...' : 'Save Changes'}
                                </Text>
                            </Pressable>
                        </View>

                        {/* Company Logo Section */}
                        <View className="mb-6">
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-2">
                                Company Logo
                            </Text>
                            <View className="bg-muted/10 rounded-lg p-4 mb-3">
                                {user?.company_logo_url ? (
                                    <Image
                                        source={{uri: user.company_logo_url}}
                                        style={{width: '100%', height: 100}}
                                        resizeMode="contain"
                                    />
                                ) : (
                                    <View className="items-center justify-center h-24 bg-muted/20 rounded">
                                        <Ionicons name="image" size={40} color="#9ca3af"/>
                                        <Text className="text-sm text-muted dark:text-muted-dark mt-2">
                                            No logo uploaded
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <Pressable
                                onPress={handleLogoUpload}
                                disabled={logoUploading}
                                className="py-3 rounded-lg bg-blue-500 active:opacity-90 disabled:opacity-50"
                            >
                                <View className="flex-row items-center justify-center gap-2">
                                    <Ionicons name="cloud-upload" size={18} color="#fff"/>
                                    <Text className="text-center text-white font-semibold">
                                        {logoUploading ? 'Uploading...' : 'Upload Logo'}
                                    </Text>
                                </View>
                            </Pressable>
                        </View>
                    </View>
                    <View className="flex-1 px-6 py-6">
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark mb-6">
                            Job Types
                        </Text>

                        {/* Job Type Form */}
                        <View
                            className="mb-6 p-4 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark">
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-3">
                                {editingJobType ? 'Edit Job Type' : 'Add New Job Type'}
                            </Text>

                            <View className="flex-row gap-2 mb-3">
                                <View className="flex-1">
                                    <Text
                                        className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                        Job Type Name
                                    </Text>
                                    <TextInput
                                        placeholder="e.g., Lawn Mowing"
                                        placeholderTextColor="#9ca3af"
                                        className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                        value={jobTypeName}
                                        onChangeText={setJobTypeName}
                                        editable={!jobTypeSaving}
                                    />
                                </View>

                                <View className="w-32">
                                    <Text
                                        className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                        Price ($)
                                    </Text>
                                    <TextInput
                                        placeholder="50.00"
                                        placeholderTextColor="#9ca3af"
                                        className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                        value={jobTypePrice}
                                        onChangeText={handlePriceChange}
                                        keyboardType="decimal-pad"
                                        editable={!jobTypeSaving}
                                    />
                                </View>
                                <View className="w-32">
                                    <Text
                                        className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-1">
                                        Tax Rate (%)
                                    </Text>
                                    <TextInput
                                        placeholder="0.00"
                                        placeholderTextColor="#9ca3af"
                                        className="px-3 py-2 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded-lg border border-border dark:border-border-dark"
                                        value={jobTypeTaxRate}
                                        onChangeText={(text) => setJobTypeTaxRate(sanitizeTaxRateInput(text))}
                                        keyboardType="decimal-pad"
                                        editable={!jobTypeSaving}
                                    />
                                </View>
                            </View>

                            {/* Payment Type Selection */}
                            <View className="mb-3">
                                <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-2">
                                    Payment Type
                                </Text>
                                <View className="flex-row gap-4">
                                    <Pressable
                                        onPress={() => setJobTypePaymentType('one-time')}
                                        className="flex-row items-center gap-2"
                                        disabled={jobTypeSaving}
                                    >
                                        <View
                                            className={`w-5 h-5 rounded-full border-2 ${jobTypePaymentType === 'one-time' ? 'bg-primary border-primary' : 'border-border dark:border-border-dark'}`}>
                                            {jobTypePaymentType === 'one-time' && (
                                                <View
                                                    className="w-full h-full rounded-full bg-primary items-center justify-center">
                                                    <Ionicons name="checkmark" size={12} color="white"/>
                                                </View>
                                            )}
                                        </View>
                                        <Text
                                            className="text-sm text-foreground dark:text-foreground-dark">One-Time</Text>
                                    </Pressable>
                                    <Pressable
                                        onPress={() => setJobTypePaymentType('hourly')}
                                        className="flex-row items-center gap-2"
                                        disabled={jobTypeSaving}
                                    >
                                        <View
                                            className={`w-5 h-5 rounded-full border-2 ${jobTypePaymentType === 'hourly' ? 'bg-primary border-primary' : 'border-border dark:border-border-dark'}`}>
                                            {jobTypePaymentType === 'hourly' && (
                                                <View
                                                    className="w-full h-full rounded-full bg-primary items-center justify-center">
                                                    <Ionicons name="checkmark" size={12} color="white"/>
                                                </View>
                                            )}
                                        </View>
                                        <Text
                                            className="text-sm text-foreground dark:text-foreground-dark">Hourly</Text>
                                    </Pressable>
                                </View>
                            </View>

                            <View className="flex-row gap-2">
                                {editingJobType && (
                                    <Pressable
                                        onPress={handleCancelEdit}
                                        className="flex-1 py-2 rounded-lg bg-muted/20 active:opacity-80"
                                        disabled={jobTypeSaving}
                                    >
                                        <Text
                                            className="text-center font-semibold text-foreground dark:text-muted-foreground-dark">Cancel</Text>
                                    </Pressable>
                                )}
                                <Pressable
                                    onPress={handleSaveJobType}
                                    className={`flex-1 py-2 rounded-lg bg-primary active:opacity-90 ${(jobTypeSaving || !jobTypeName.trim() || !jobTypePrice.trim()) ? 'opacity-50' : ''}`}
                                    disabled={jobTypeSaving || !jobTypeName.trim() || !jobTypePrice.trim()}
                                >
                                    <Text className="text-center text-white font-semibold">
                                        {jobTypeSaving ? 'Saving...' : editingJobType ? 'Update' : 'Add Job Type'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>

                        {/* Job Types List */}
                        <View>
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-3">
                                Your Job Types
                            </Text>

                            {jobTypesLoading ? (
                                <View className="py-8 items-center">
                                    <ActivityIndicator size="small"/>
                                </View>
                            ) : jobTypes.length === 0 ? (
                                <View className="py-8 items-center">
                                    <Text className="text-muted-foreground dark:text-muted-foreground-dark text-sm">
                                        No job types yet. Add one above!
                                    </Text>
                                </View>
                            ) : (
                                <View className="gap-2">
                                    {jobTypes.map((jobType) => (
                                        <View
                                            key={jobType.id}
                                            className="flex-row items-center justify-between p-3 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark"
                                        >
                                            <View className="flex-1 flex-row items-center gap-3">
                                                <Text
                                                    className="text-foreground dark:text-foreground-dark font-semibold">
                                                    {jobType.name}
                                                </Text>
                                                <Text
                                                    className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                                                    ${parseFloat(jobType.default_price).toFixed(2)}
                                                </Text>
                                                <View>
                                                    <Text
                                                        className={`text-xs font-semibold ${jobType.payment_type === 'hourly' ? 'text-blue-500' : 'text-primary'}`}>
                                                        {jobType.payment_type === 'hourly' ? '/hour' : 'One-Time'}
                                                    </Text>
                                                    <Text
                                                        className="text-xs text-muted-foreground dark:text-muted-foreground-dark">
                                                        Tax {formatTaxPercent(jobType.tax_rate ?? 0)}%
                                                    </Text>
                                                </View>
                                            </View>
                                            <View className="flex-row gap-2">
                                                <Pressable
                                                    onPress={() => handleEditJobType(jobType)}
                                                    className="p-2 rounded-lg bg-blue-500/20 active:opacity-90"
                                                >
                                                    <Ionicons name="pencil" size={18} color="#3b82f6"/>
                                                </Pressable>
                                                <Pressable
                                                    onPress={() => handleDeleteJobType(jobType.id)}
                                                    className="p-2 rounded-lg bg-red-500/20 active:opacity-90"
                                                >
                                                    <Ionicons name="trash" size={18} color="#ef4444"/>
                                                </Pressable>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>
                    </View>
                </View>
            </ScrollView>
            <Footer/>
        </SafeAreaView>
    );
}
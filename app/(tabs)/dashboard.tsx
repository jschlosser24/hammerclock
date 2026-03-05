import {ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth, useUser as useClerkUser} from '@clerk/clerk-expo';
import {useUser} from '@/hooks/useUser';
import {useEffect, useRef} from 'react';
import {Footer} from '@/components/Footer';

export default function Dashboard() {
    const {userId} = useAuth();
    const {user: clerkUser} = useClerkUser();
    const {insertUser, isReady} = useUser();
    const userCreationAttempted = useRef(false);

    // Create user in database on first login (handles both email and Google sign-up)
    useEffect(() => {
        const createUserIfNeeded = async () => {
            // Wait for Supabase client to be ready with JWT token
            if (!userId || !clerkUser || !isReady || userCreationAttempted.current) return;

            userCreationAttempted.current = true;

            const primaryEmail = clerkUser.primaryEmailAddress?.emailAddress;
            if (!primaryEmail) return;

            try {
                await insertUser({
                    clerk_id: userId,
                    email: primaryEmail,
                    first_name: clerkUser.firstName || undefined,
                    last_name: clerkUser.lastName || undefined,
                });
            } catch (error) {
                console.error('Failed to create user in database:', error);
                // Reset so it can be retried if needed
                userCreationAttempted.current = false;
            }
        };

        createUserIfNeeded();
    }, [userId, clerkUser, isReady, insertUser]);

    return (
        <SafeAreaView className="flex-1 bg-gray-100 dark:bg-gray-900" edges={['top']}>
            <ScrollView className="flex-1" contentContainerStyle={{flexGrow: 1}}>
                <View className="flex-1 items-center justify-center">
                    <Text className="text-3xl font-bold text-primary dark:text-primary-light">
                        Hammer & Clock Dashboard – Styles Working!
                    </Text>
                    <View className="mt-8 w-64 h-64 bg-emerald-500 rounded-2xl shadow-lg"/>
                </View>
            </ScrollView>
            <Footer/>
        </SafeAreaView>
    );
}
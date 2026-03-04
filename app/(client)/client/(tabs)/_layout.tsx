import {Tabs} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {SignOutButton} from "@/components/SignOutButton";
import {SafeAreaView} from 'react-native-safe-area-context';
import {Platform, Text, View, Pressable} from 'react-native';
import {useColorScheme} from "@/components/useColorScheme";
import {getTailwindColor} from "@/lib/colors";
import {useRouter, useLocalSearchParams} from 'expo-router';


export default function ClientLayout() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const isWeb = Platform.OS === 'web';
    const router = useRouter();
    const {id} = useLocalSearchParams<{ id: string }>();

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            {/* Custom header above tabs */}
            <View
                className="flex-row items-center justify-between px-4 py-3 bg-card dark:bg-card-dark border-b border-border dark:border-border-dark">
                <View className="flex-1 flex-row items-center gap-3">
                    <Text className="text-xl font-bold text-foreground dark:text-foreground-dark">
                        Hammer & Clock
                    </Text>
                    <Pressable
                        onPress={() => router.push('/(tabs)/clients')}
                        className="px-3 py-2 rounded-lg bg-muted/20 active:opacity-80"
                    >
                        <Text className="text-foreground dark:text-foreground-dark font-semibold">Home</Text>
                    </Pressable>
                </View>
                <SignOutButton/>
            </View>
            <Tabs
                screenOptions={{
                    tabBarActiveTintColor: getTailwindColor('primary'),
                    tabBarStyle: {
                        backgroundColor: isDark ? getTailwindColor('card.dark') : getTailwindColor('card'),
                    },
                    tabBarInactiveTintColor: isDark ? getTailwindColor('muted.dark') : getTailwindColor('muted'),
                    tabBarPosition: isWeb ? 'top' : 'bottom',
                    headerShown: false,
                }}
            >
                <Tabs.Screen
                    name="profile"
                    options={{
                        title: 'Profile',
                        tabBarIcon: ({color}) => <Ionicons name="person" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/profile',
                            params: {id}
                        } : null,
                    }}
                />
                <Tabs.Screen
                    name="work"
                    options={{
                        title: 'Work',
                        tabBarIcon: ({color}) => <Ionicons name="briefcase" size={24} color={color}/>,
                        href: id ? {
                            pathname: '/(client)/client/(tabs)/work',
                            params: {id}
                        } : null,
                    }}
                />
            </Tabs>
        </SafeAreaView>
    );
}




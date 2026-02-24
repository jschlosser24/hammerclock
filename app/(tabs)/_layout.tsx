import {Tabs} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {getTailwindColor} from '@/lib/colors';
import {Platform, View} from 'react-native';

export default function AppLayout() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const isWeb = Platform.OS === 'web';

    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: getTailwindColor('primary'),
                tabBarStyle: {
                    backgroundColor: isDark ? getTailwindColor('card.dark') : getTailwindColor('card'),
                },
                tabBarInactiveTintColor: isDark ? getTailwindColor('muted.dark') : getTailwindColor('muted'),
                tabBarPosition: isWeb ? 'top' : 'bottom',
                headerStyle: {
                    backgroundColor: isDark ? getTailwindColor('card.dark') : getTailwindColor('card'),
                },
                headerTintColor: isDark ? getTailwindColor('foreground.dark') : getTailwindColor('foreground'),
            }}
        >
            <Tabs.Screen
                name="dashboard"
                options={{
                    title: 'Dashboard',
                    tabBarIcon: ({color}) => <Ionicons name="grid" size={24} color={color}/>,
                }}
            />
            <Tabs.Screen
                name="clients"
                options={{
                    title: 'Clients',
                    tabBarIcon: ({color}) => <Ionicons name="people" size={24} color={color}/>,
                }}
            />
            {/* Add Clients, Jobs, Invoices tabs */}
        </Tabs>
    );
}
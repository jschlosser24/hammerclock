// e.g. app/(app)/dashboard.tsx
import { View, Text } from 'react-native';

export default function Dashboard() {
    return (
        <View className="flex-1 items-center justify-center bg-gray-100 dark:bg-gray-900">
            <Text className="text-3xl font-bold text-primary dark:text-primary-light">
                Hammer & Clock Dashboard – Styles Working!
            </Text>
            <View className="mt-8 w-64 h-64 bg-emerald-500 rounded-2xl shadow-lg" />
        </View>
    );
}
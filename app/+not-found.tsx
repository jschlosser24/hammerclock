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

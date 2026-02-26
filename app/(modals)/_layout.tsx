import {Slot} from 'expo-router';

export default function ModalsLayout() {
    return (
        <Slot
            screenOptions={{
                presentation: 'modal',
                headerShown: false,
            }}
        />
    );
}


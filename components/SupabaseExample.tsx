import { useSupabaseClient } from '@/lib/useSupabaseClient';
import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';

/**
 * Example component showing how to use Supabase with Clerk authentication
 * The useSupabaseClient hook automatically includes the Clerk JWT token
 */
export function SupabaseExample() {
    const supabase = useSupabaseClient();
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true);

                // Example: Fetch data from a table called 'clients'
                // The Clerk JWT is automatically included in the request
                const { data, error } = await supabase
                    .from('clients')
                    .select('*');

                if (error) throw error;

                setData(data || []);
            } catch (err: any) {
                console.error('Error fetching data:', err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }

        fetchData();
    }, [supabase]);

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="large" />
            </View>
        );
    }

    if (error) {
        return (
            <View className="flex-1 items-center justify-center p-4">
                <Text className="text-red-500 text-center">{error}</Text>
            </View>
        );
    }

    return (
        <View className="flex-1 p-4">
            <Text className="text-xl font-bold mb-4">Clients</Text>
            {data.map((item) => (
                <Text key={item.id} className="mb-2">{JSON.stringify(item)}</Text>
            ))}
        </View>
    );
}


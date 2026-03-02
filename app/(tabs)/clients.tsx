import {ActivityIndicator, Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useRouter, useFocusEffect} from 'expo-router';
import {useSupabaseClient} from "@/lib/useSupabaseClient";
import {useEffect, useState, useCallback} from "react";
import {Database} from '@/lib/database.types';
import {DataTable} from "@/components/utils/DataTable";
import Entypo from '@expo/vector-icons/Entypo';
import {useColorScheme} from "@/components/useColorScheme";
import ConfirmationDialog from '@/components/utils/ConfirmationDialog';
import NewClientModal from '@/components/client/NewClientModal';
import {ColumnSort, ColumnDef} from '@tanstack/react-table';

type Client = Database['public']['Tables']['clients']['Row'];

const INITIAL_SORT: ColumnSort[] = [
    {
        id: 'first_name',
        desc: false,
    },
];

export default function Clients() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const router = useRouter();
    const supabase = useSupabaseClient();
    const [data, setData] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [showConfirm, setShowConfirm] = useState(false);
    const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
    const [showNewClientModal, setShowNewClientModal] = useState(false);
    const [sortingState, setSortingState] = useState<ColumnSort[]>(INITIAL_SORT);

    // Reset sorting every time the route is focused
    useFocusEffect(
        useCallback(() => {
            setSortingState(INITIAL_SORT);
        }, [])
    );

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            // Don't close if clicking on the dots button or inside the menu
            if (!target.closest('button[type="button"]') || target.closest('.actions-menu')) {
                setOpenMenuId(null);
            }
        };

        if (openMenuId !== null) {
            document.addEventListener('click', handleClickOutside);
            return () => document.removeEventListener('click', handleClickOutside);
        }
    }, [openMenuId]);

    const handleDelete = async (id: string) => {
        try {
            const { error } = await supabase
                .from('clients')
                .delete()
                .eq('id', id);

            if (error) throw error;

            // Refresh the data after successful deletion
            await fetchData();
        } catch (err: any) {
            console.error('Error deleting client:', err);
            alert(err.message);
        }
    }

    const columns: ColumnDef<Client>[] = [
        {
            accessorKey: 'first_name',
            header: 'First Name',
            cell: ({row}: { row: { original: Client } }) => row.original.first_name,
        },
        {
            accessorKey: 'last_name',
            header: 'Last Name',
            cell: ({row}: { row: { original: Client } }) => row.original.last_name,
        },
        {
            accessorKey: 'email',
            header: 'Email',
            enableSorting: false,
            cell: ({row}: { row: { original: Client } }) => row.original.email,
        },
        {
            accessorKey: 'phone',
            header: 'Phone',
            enableSorting: false,
            cell: ({row}: { row: { original: Client } }) => row.original.phone,
        },
        {
            accessorKey: 'address',
            header: 'Address',
            enableSorting: false,
            cell: ({row}: { row: { original: Client } }) =>
                `${row.original.first_street}${row.original.second_street ? ' ' + row.original.second_street : ''}${row.original.city ? ', ' + row.original.city : ''}${row.original.state ? ', ' + row.original.state : ''}${row.original.zip ? ' ' + row.original.zip : ''}`,
        },
        {
            accessorKey: 'actions',
            header: 'Actions',
            enableSorting: false,
            cell: ({row}: { row: { original: Client } }) => {
                const isOpen = openMenuId === row.original.id;

                return (
                    <div className="relative">
                        <button
                            type="button"
                            className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/30 dark:hover:bg-muted-dark/30"
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpenMenuId(isOpen ? null : row.original.id);
                            }}
                        >
                            <Entypo  name="dots-three-vertical" size={24} color={isDark ? '#f1f5f9' : '#0f172a'} />
                        </button>
                        {isOpen && (
                            <div
                                className="actions-menu absolute right-0 mt-2 w-32 rounded-lg border border-border dark:border-border-dark bg-card dark:bg-card-dark shadow-lg z-10"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <button
                                    type="button"
                                    className="w-full px-3 py-2 text-left text-sm text-foreground dark:text-foreground-dark hover:bg-muted/40 dark:hover:bg-muted-dark/40"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        event.preventDefault();
                                        router.push({
                                            pathname: '/(client)/client/[id]',
                                            params: { id: row.original.id }
                                        });
                                    }}
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    className="w-full px-3 py-2 text-left text-sm text-red-500 hover:bg-red-500/10"
                                    onClick={() => {
                                        setOpenMenuId(null);
                                        setClientToDelete(row.original);
                                        setShowConfirm(true);
                                    }
                                    }
                                >
                                    Delete
                                </button>
                            </div>
                        )}
                    </div>
                );
            },
        },
    ];

    const fetchData = async () => {
        try {
            setLoading(true);

            const {data, error} = await supabase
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
    };

    useEffect(() => {
        fetchData();
    }, [supabase]);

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

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            <NewClientModal
                visible={showNewClientModal}
                onClose={() => setShowNewClientModal(false)}
                onSuccess={() => fetchData()}
            />
            <ConfirmationDialog
                visible={showConfirm && clientToDelete !== null}
                title="Delete Client"
                message={`Are you sure you want to delete this client (${clientToDelete?.first_name} ${clientToDelete?.last_name})? This action cannot be undone.`}
                onConfirm={async () => {
                    if (clientToDelete) {
                        await handleDelete(clientToDelete.id);
                    }
                    setShowConfirm(false);
                    setClientToDelete(null);
                }}
                onCancel={() => {
                    setShowConfirm(false);
                    setClientToDelete(null);
                }}
                confirmText="Delete"
                cancelText="Cancel"
                variant="destructive"
            />
            <View className="flex-1">
                <View className="flex-row items-center justify-between px-4 py-3">
                    <Text className="text-xl font-bold mb-4 text-foreground dark:text-foreground-dark">Clients</Text>
                    <Pressable
                        className="w-32 h-8 rounded-full bg-primary items-center justify-center"
                        onPress={() => setShowNewClientModal(true)}
                    >
                        <Text className="text-foreground dark:text-foreground-dark font-semibold text-center">
                            + New Client
                        </Text>
                    </Pressable>
                </View>
                <DataTable
                    columns={columns}
                    data={data}
                    sorting={sortingState}
                    onSortingChange={setSortingState}
                />
            </View>
        </SafeAreaView>
    );
}
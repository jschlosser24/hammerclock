import {ActivityIndicator, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useFocusEffect, useRouter} from 'expo-router';
import {useCallback, useEffect, useState} from "react";
import {Database} from '@/lib/database.types';
import {DataTable} from "@/components/utils/DataTable";
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from "@/components/useColorScheme";
import ConfirmationDialog from '@/components/utils/ConfirmationDialog';
import NewClientModal from '@/components/client/NewClientModal';
import {ColumnDef, ColumnSort} from '@tanstack/react-table';
import {useClient} from '@/hooks/useClient';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from '@/components/Footer';

type Client = Database['public']['Tables']['client']['Row'];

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
    const {data, loading, error, fetchData, deleteClient, isReady} = useClient();
    const {showSnackbar} = useSnackbar();
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [showConfirm, setShowConfirm] = useState(false);
    const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
    const [showNewClientModal, setShowNewClientModal] = useState(false);
    const [sortingState, setSortingState] = useState<ColumnSort[]>(INITIAL_SORT);
    const [filterValue, setFilterValue] = useState('');

    // Filter data based on search value
    const filteredData = data.filter((client) => {
        if (!filterValue.trim()) return true;

        const searchLower = filterValue.toLowerCase();
        const fullName = `${client.first_name} ${client.last_name}`.toLowerCase();
        const address = `${client.first_street || ''}${client.second_street ? ' ' + client.second_street : ''}${client.city ? ', ' + client.city : ''}${client.state ? ', ' + client.state : ''}${client.zip ? ' ' + client.zip : ''}`.toLowerCase();

        return (
            fullName.includes(searchLower) ||
            client.first_name?.toLowerCase().includes(searchLower) ||
            client.last_name?.toLowerCase().includes(searchLower) ||
            client.phone?.includes(searchLower) ||
            client.email?.toLowerCase().includes(searchLower) ||
            address.includes(searchLower)
        );
    });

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
            await deleteClient(id);
        } catch (err: any) {
            showSnackbar(err.message, 'error');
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
                            <Ionicons name="ellipsis-vertical" size={24} color={isDark ? '#f1f5f9' : '#0f172a'}/>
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
                                            pathname: '/(client)/client/(tabs)/profile',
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
            <ScrollView className="flex-1" contentContainerStyle={{flexGrow: 1}}>
                <View className="flex-1">
                    {/* Header and Filter Section - All on One Line */}
                    <View className="px-4 py-3 flex-row items-center justify-between gap-3">
                        {/* Left side: Title and Filter */}
                        <View className="flex-row items-center gap-3 flex-1">
                            <Text
                                className="text-xl font-bold text-foreground dark:text-foreground-dark whitespace-nowrap">
                                Clients
                            </Text>

                            {/* Filter Input */}
                            <View
                                className="flex-0 w-1/2 flex-row items-center gap-2 bg-input dark:bg-input-dark rounded-lg border border-border dark:border-border-dark px-3 py-2">
                                <Ionicons name="search" size={20} color={isDark ? '#94a3b8' : '#64748b'}/>
                                <TextInput
                                    placeholder="Filter by Name, Email, Phone, or Address"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    className="flex-1 text-foreground dark:text-foreground-dark"
                                    value={filterValue}
                                    onChangeText={setFilterValue}
                                />
                                {filterValue.length > 0 && (
                                    <Pressable
                                        onPress={() => setFilterValue('')}
                                        className="p-1"
                                    >
                                        <Ionicons name="close" size={20} color={isDark ? '#94a3b8' : '#64748b'}/>
                                    </Pressable>
                                )}
                            </View>
                        </View>

                        {/* Right side: New Client Button */}
                        <Pressable
                            className="w-32 h-8 rounded-full bg-primary items-center justify-center whitespace-nowrap"
                            onPress={() => setShowNewClientModal(true)}
                        >
                            <Text className="text-foreground dark:text-foreground-dark font-semibold text-center">
                                New Client
                            </Text>
                        </Pressable>
                    </View>

                    <DataTable
                        columns={columns}
                        data={filteredData}
                        sorting={sortingState}
                        onSortingChange={setSortingState}
                    />
                </View>
            </ScrollView>
            <Footer/>
        </SafeAreaView>
    );
}
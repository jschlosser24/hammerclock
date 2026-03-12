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

import {ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useEffect, useState} from 'react';
import {useLocalSearchParams} from 'expo-router';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {useSupabaseClient} from '@/lib/useSupabaseClient';
import {DataTable} from '@/components/utils/DataTable';
import {ColumnDef, ColumnSort} from '@tanstack/react-table';
import ConfirmationDialog from '@/components/utils/ConfirmationDialog';

interface Material {
    id: string;
    client_id: string;
    item_name: string;
    unit_price: number;
    quantity: number;
    is_paid: boolean;
    created_at: string;
    updated_at: string;
}

export default function ClientItemized() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();
    const {client: supabase, isReady} = useSupabaseClient();
    const {id: clientId} = useLocalSearchParams<{ id: string }>();

    const [materials, setMaterials] = useState<Material[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [itemName, setItemName] = useState('');
    const [unitPrice, setUnitPrice] = useState('');
    const [quantity, setQuantity] = useState('');
    const [saving, setSaving] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
    const [sortingState, setSortingState] = useState<ColumnSort[]>([]);

    // Fetch materials for this specific client
    useEffect(() => {
        if (!isReady || !clientId) return;
        fetchMaterials();
    }, [isReady, clientId]);

    const fetchMaterials = async () => {
        try {
            setLoading(true);
            const {data, error} = await supabase
                .from('material_items')
                .select('*')
                .eq('client_id', clientId)
                .order('created_at', {ascending: false});

            if (error) throw error;
            setMaterials(data || []);
        } catch (err: any) {
            showSnackbar(`Error loading items: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (material?: Material) => {
        if (material) {
            setIsEditing(true);
            setEditingId(material.id);
            setItemName(material.item_name);
            setUnitPrice(material.unit_price.toString());
            setQuantity(material.quantity.toString());
        } else {
            setIsEditing(false);
            setEditingId(null);
            setItemName('');
            setUnitPrice('');
            setQuantity('');
        }
        setShowModal(true);
    };

    const handleSaveMaterial = async () => {
        if (!itemName.trim() || !unitPrice || !quantity) {
            showSnackbar('Please fill in all fields', 'warning');
            return;
        }

        const price = parseFloat(unitPrice);
        const qty = parseFloat(quantity);

        if (price < 0 || qty < 0) {
            showSnackbar('Price and quantity must be positive', 'warning');
            return;
        }

        try {
            setSaving(true);

            if (isEditing && editingId) {
                // Update existing material
                const {error} = await supabase
                    .from('material_items')
                    .update({
                        item_name: itemName.trim(),
                        unit_price: price,
                        quantity: qty,
                        updated_at: new Date().toISOString(),
                    })
                    .eq('id', editingId);

                if (error) throw error;
                showSnackbar('Item updated!', 'success');
            } else {
                // Create new material
                const {error} = await supabase
                    .from('material_items')
                    .insert([{
                        client_id: clientId,
                        item_name: itemName.trim(),
                        unit_price: price,
                        quantity: qty,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                    }]);

                if (error) throw error;
                showSnackbar('Item added!', 'success');
            }

            setShowModal(false);
            await fetchMaterials();
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteMaterial = async (id: string) => {
        try {
            setSaving(true);
            const {error} = await supabase
                .from('material_items')
                .delete()
                .eq('id', id);

            if (error) throw error;
            showSnackbar('Item deleted!', 'success');
            setShowConfirm(false);
            setMaterialToDelete(null);
            await fetchMaterials();
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const calculateTotal = () => {
        return materials.reduce((total, m) => total + (m.unit_price * m.quantity), 0);
    };

    const calculatePaidTotal = () => {
        return materials
            .filter(m => m.is_paid)
            .reduce((total, m) => total + (m.unit_price * m.quantity), 0);
    };

    const handleTogglePaid = async (id: string, currentPaidStatus: boolean) => {
        try {
            setSaving(true);
            const {error} = await supabase
                .from('material_items')
                .update({
                    is_paid: !currentPaidStatus,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', id);

            if (error) throw error;
            await fetchMaterials();
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const columns: ColumnDef<Material>[] = [
        {
            accessorKey: 'item_name',
            header: 'Item Name',
            cell: ({row}: { row: { original: Material } }) => row.original.item_name,
        },
        {
            accessorKey: 'is_paid',
            header: 'Status',
            enableSorting: false,
            cell: ({row}: { row: { original: Material } }) => {
                const material = row.original;

                return (
                    <View className="flex-row items-center gap-2">
                        <Pressable
                            onPress={() => handleTogglePaid(material.id, material.is_paid)}
                            disabled={saving}
                            className="flex-row items-center gap-1 px-2 py-1 rounded"
                        >
                            <Ionicons
                                name={material.is_paid ? "checkbox" : "square-outline"}
                                size={18}
                                color={material.is_paid ? '#10b981' : isDark ? '#94a3b8' : '#64748b'}
                            />
                            <Text
                                className={material.is_paid ? 'text-green-500' : isDark ? 'text-gray-400' : 'text-gray-500'}>
                                {material.is_paid ? 'Paid' : 'Unpaid'}
                            </Text>
                        </Pressable>
                    </View>
                );
            },
        },
        {
            accessorKey: 'quantity',
            header: 'Quantity',
            enableSorting: false,
            cell: ({row}: { row: { original: Material } }) => row.original.quantity,
        },
        {
            accessorKey: 'unit_price',
            header: 'Unit Price',
            enableSorting: false,
            cell: ({row}: { row: { original: Material } }) => `$${row.original.unit_price.toFixed(2)}`,
        },
        {
            accessorKey: 'total',
            header: 'Total',
            enableSorting: false,
            cell: ({row}: { row: { original: Material } }) => {
                const total = row.original.unit_price * row.original.quantity;
                return `$${total.toFixed(2)}`;
            },
        },
        {
            accessorKey: 'actions',
            header: 'Actions',
            enableSorting: false,
            cell: ({row}: { row: { original: Material } }) => {
                return (
                    <View className="flex-row gap-2">
                        <Pressable
                            onPress={() => handleOpenModal(row.original)}
                            className="p-2 rounded-lg bg-blue-500/20 active:opacity-80"
                            disabled={saving}
                        >
                            <Ionicons name="pencil" size={16} color="#3b82f6"/>
                        </Pressable>
                        <Pressable
                            onPress={() => {
                                setMaterialToDelete(row.original);
                                setShowConfirm(true);
                            }}
                            className="p-2 rounded-lg bg-red-500/20 active:opacity-80"
                            disabled={saving}
                        >
                            <Ionicons name="trash" size={16} color="#ef4444"/>
                        </Pressable>
                    </View>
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

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top', 'bottom']}>
            <ConfirmationDialog
                visible={showConfirm && materialToDelete !== null}
                title="Delete Item"
                message={`Are you sure you want to delete "${materialToDelete?.item_name}"? This action cannot be undone.`}
                onConfirm={async () => {
                    if (materialToDelete) {
                        await handleDeleteMaterial(materialToDelete.id);
                    }
                }}
                onCancel={() => {
                    setShowConfirm(false);
                    setMaterialToDelete(null);
                }}
                confirmText="Delete"
                cancelText="Cancel"
                variant="destructive"
            />
            <ScrollView className="flex-1" contentContainerStyle={{flexGrow: 1}}>
                <View className="flex-1">
                    {/* Header Section */}
                    <View
                        className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                                Materials
                            </Text>
                            <View className="flex-row items-center gap-4">
                                {/* Totals */}
                                <View>
                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-lg mb-1">
                                        Paid:{' '}
                                        <Text style={{color: '#10b981'}} className="font-bold">
                                            ${calculatePaidTotal().toFixed(2)}
                                        </Text>
                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}>
                                            {' / '}
                                        </Text>
                                        <Text style={{color: isDark ? '#3b82f6' : '#2563eb'}} className="font-bold">
                                            ${calculateTotal().toFixed(2)}
                                        </Text>
                                    </Text>
                                </View>
                                {/* Add Item Button */}
                                <Pressable
                                    onPress={() => handleOpenModal()}
                                    className="px-4 py-2 rounded-lg bg-primary active:opacity-90"
                                >
                                    <Text className="text-white font-semibold">Add Item</Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>

                    {/* Table */}
                    {materials.length === 0 ? (
                        <View className="flex-1 items-center justify-center py-12">
                            <Ionicons name="cube-outline" size={48} color={isDark ? '#64748b' : '#9ca3af'}/>
                            <Text className="text-muted-foreground dark:text-muted-foreground-dark mt-4 text-center">
                                No items tracked yet.{'\n'}Add items to track material costs.
                            </Text>
                        </View>
                    ) : (
                        <DataTable
                            columns={columns}
                            data={materials}
                            sorting={sortingState}
                            onSortingChange={setSortingState}
                        />
                    )}
                </View>
            </ScrollView>

            {/* Add/Edit Item Modal */}
            <Modal
                visible={showModal}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setShowModal(false)}
            >
                <View className="flex-1 bg-black/50 items-center justify-center px-4">
                    <View className={`${isDark ? 'bg-card-dark' : 'bg-card'} w-full rounded-2xl p-6 max-w-md`}>
                        <View className="flex-row items-center justify-between mb-6">
                            <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-xl font-bold">
                                {isEditing ? 'Edit Item' : 'Add Item'}
                            </Text>
                            <Pressable onPress={() => setShowModal(false)}>
                                <Ionicons name="close" size={24} color={isDark ? '#f1f5f9' : '#0f172a'}/>
                            </Pressable>
                        </View>

                        <ScrollView>
                            {/* Item Name */}
                            <View className="mb-4">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-sm font-semibold mb-2">
                                    Item Name
                                </Text>
                                <TextInput
                                    placeholder="e.g., Mulch, Pavers, Wood, Nails"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                    value={itemName}
                                    onChangeText={setItemName}
                                    editable={!saving}
                                />
                            </View>

                            {/* Unit Price */}
                            <View className="mb-4">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-sm font-semibold mb-2">
                                    Unit Price
                                </Text>
                                <View className="flex-row items-center gap-2">
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}} className="text-lg">
                                        $
                                    </Text>
                                    <TextInput
                                        placeholder="0.00"
                                        placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                        keyboardType="decimal-pad"
                                        className={`flex-1 px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                        value={unitPrice}
                                        onChangeText={setUnitPrice}
                                        editable={!saving}
                                    />
                                </View>
                            </View>

                            {/* Quantity */}
                            <View className="mb-6">
                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                      className="text-sm font-semibold mb-2">
                                    Quantity
                                </Text>
                                <TextInput
                                    placeholder="0"
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    keyboardType="decimal-pad"
                                    className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                    value={quantity}
                                    onChangeText={setQuantity}
                                    editable={!saving}
                                />
                            </View>

                            {/* Total Preview */}
                            {unitPrice && quantity && (
                                <View className="mb-6 p-3 bg-primary/10 dark:bg-primary/20 rounded-lg">
                                    <Text style={{color: isDark ? '#94a3b8' : '#64748b'}} className="text-sm mb-1">
                                        Total Cost
                                    </Text>
                                    <Text
                                        style={{color: isDark ? '#10b981' : '#059669'}}
                                        className="text-2xl font-bold"
                                    >
                                        ${(parseFloat(unitPrice) * parseFloat(quantity)).toFixed(2)}
                                    </Text>
                                </View>
                            )}

                            {/* Action Buttons */}
                            <View className="flex-row gap-3">
                                <Pressable
                                    onPress={() => setShowModal(false)}
                                    className={`flex-1 px-4 py-3 rounded-lg border active:opacity-80 ${isDark ? 'border-border-dark' : 'border-border'}`}
                                    disabled={saving}
                                >
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-center font-semibold">
                                        Cancel
                                    </Text>
                                </Pressable>
                                <Pressable
                                    onPress={handleSaveMaterial}
                                    className="flex-1 px-4 py-3 rounded-lg bg-primary active:opacity-90"
                                    disabled={saving}
                                >
                                    <Text className="text-center text-white font-semibold">
                                        {saving ? 'Saving...' : 'Save'}
                                    </Text>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}


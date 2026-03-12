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

import {ActivityIndicator, Modal, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useEffect, useState} from 'react';
import {useClient} from '@/hooks/useClient';
import {useSnackbar} from '@/lib/SnackbarContext';
import {Footer} from '@/components/Footer';
import {Ionicons} from '@expo/vector-icons';
import {useColorScheme} from '@/components/useColorScheme';
import {useSupabaseClient} from '@/lib/useSupabaseClient';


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

export default function Itemized() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {showSnackbar} = useSnackbar();
    const {client: supabase, isReady} = useSupabaseClient();

    const {data: clients, loading: clientsLoading, isReady: clientsReady} = useClient();

    const [materials, setMaterials] = useState<Material[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedClient, setSelectedClient] = useState<string | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [itemName, setItemName] = useState('');
    const [unitPrice, setUnitPrice] = useState('');
    const [quantity, setQuantity] = useState('');
    const [saving, setSaving] = useState(false);
    const [clientSearchQuery, setClientSearchQuery] = useState('');
    const [showClientSuggestions, setShowClientSuggestions] = useState(false);
    const [filterClientId, setFilterClientId] = useState<string | null>(null);

    // Fetch materials from database
    useEffect(() => {
        if (!isReady) return;
        fetchMaterials();
    }, [isReady]);

    const fetchMaterials = async () => {
        try {
            setLoading(true);
            const {data, error} = await supabase
                .from('material_items')
                .select('*')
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
            setSelectedClient(material.client_id);
            setItemName(material.item_name);
            setUnitPrice(material.unit_price.toString());
            setQuantity(material.quantity.toString());
        } else {
            setIsEditing(false);
            setEditingId(null);
            setSelectedClient(filterClientId); // Use filtered client as default
            setItemName('');
            setUnitPrice('');
            setQuantity('');
        }
        setClientSearchQuery('');
        setShowClientSuggestions(false);
        setShowModal(true);
    };

    const handleSaveMaterial = async () => {
        if (!selectedClient || !itemName.trim() || !unitPrice || !quantity) {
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
                        client_id: selectedClient,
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
        if (!confirm('Are you sure you want to delete this item?')) {
            return;
        }

        try {
            setSaving(true);
            const {error} = await supabase
                .from('material_items')
                .delete()
                .eq('id', id);

            if (error) throw error;
            showSnackbar('Item deleted!', 'success');
            await fetchMaterials();
        } catch (err: any) {
            showSnackbar(`Error: ${err.message}`, 'error');
        } finally {
            setSaving(false);
        }
    };

    const getClientName = (clientId: string) => {
        const client = clients.find(c => c.id === clientId);
        return client ? `${client.first_name} ${client.last_name}` : 'Unknown Client';
    };

    // Group materials by client
    const groupedByClient = () => {
        const grouped: { [key: string]: Material[] } = {};
        const materialsToGroup = filterClientId
            ? materials.filter(m => m.client_id === filterClientId)
            : materials;

        materialsToGroup.forEach((material) => {
            if (!grouped[material.client_id]) {
                grouped[material.client_id] = [];
            }
            grouped[material.client_id].push(material);
        });
        return grouped;
    };

    const calculateClientTotal = (clientId: string) => {
        return materials
            .filter(m => m.client_id === clientId)
            .reduce((total, m) => total + (m.unit_price * m.quantity), 0);
    };

    const calculateClientPaidTotal = (clientId: string) => {
        return materials
            .filter(m => m.client_id === clientId && m.is_paid)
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

    const getFilteredClients = () => {
        if (!clientSearchQuery.trim()) return clients;
        const query = clientSearchQuery.toLowerCase();
        return clients.filter(client =>
            `${client.first_name} ${client.last_name}`.toLowerCase().includes(query) ||
            client.first_name.toLowerCase().includes(query) ||
            client.last_name.toLowerCase().includes(query)
        );
    };

    if (clientsLoading || loading) {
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
            <View className="flex-1">
                {/* Header with Client Search */}
                <View
                    className="px-6 py-4 bg-primary/10 dark:bg-primary/20 border-b border-border dark:border-border-dark"
                    style={{zIndex: 1}}>
                    <View className="flex-row items-center justify-between gap-3">
                        {/* Title */}
                        <Text className="text-2xl font-bold text-foreground dark:text-foreground-dark">
                            Itemized Materials
                        </Text>

                        {/* Filter Search and Add Button (Right side) */}
                        <View className="flex-row items-center gap-2" style={{zIndex: 10}}>
                            {/* Filter Search */}
                            <View className="relative w-80" style={{zIndex: 20}}>
                                <TextInput
                                    placeholder="Filter..."
                                    placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                    className={`px-3 py-1.5 rounded-lg border text-sm ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                    value={clientSearchQuery || (filterClientId ? getClientName(filterClientId) : '')}
                                    onChangeText={(text) => {
                                        setClientSearchQuery(text);
                                        if (!text.trim()) {
                                            setFilterClientId(null);
                                        }
                                        setShowClientSuggestions(true);
                                    }}
                                    onFocus={() => setShowClientSuggestions(true)}
                                    editable={!saving}
                                />

                                {filterClientId && (
                                    <Pressable
                                        onPress={() => {
                                            setFilterClientId(null);
                                            setClientSearchQuery('');
                                        }}
                                        className="absolute right-2 top-2 z-10"
                                    >
                                        <Ionicons name="close" size={20} color={isDark ? '#10b981' : '#0f172a'}/>
                                    </Pressable>
                                )}

                                {/* Autocomplete Suggestions */}
                                {showClientSuggestions && clientSearchQuery.length > 0 && getFilteredClients().length > 0 && !filterClientId && (
                                    <View style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        right: 0,
                                        marginTop: 4,
                                        zIndex: 1000,
                                        maxHeight: 300,
                                        backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                        borderColor: isDark ? '#334155' : '#e2e8f0',
                                        borderWidth: 1,
                                        borderRadius: 8,
                                    }}>
                                        {getFilteredClients().slice(0, 10).map((client, index) => (
                                            <Pressable
                                                key={client.id}
                                                onPress={() => {
                                                    setFilterClientId(client.id);
                                                    setClientSearchQuery('');
                                                    setShowClientSuggestions(false);
                                                }}
                                                style={{
                                                    paddingHorizontal: 12,
                                                    paddingVertical: 12,
                                                    borderBottomColor: isDark ? '#334155' : '#e2e8f0',
                                                    borderBottomWidth: index !== Math.min(9, getFilteredClients().length - 1) ? 1 : 0,
                                                }}
                                            >
                                                <Text style={{color: isDark ? '#f1f5f9' : '#0f172a', fontSize: 14}}>
                                                    {client.first_name} {client.last_name}
                                                </Text>
                                            </Pressable>
                                        ))}
                                    </View>
                                )}

                                {/* No Results Message */}
                                {showClientSuggestions && clientSearchQuery.length > 0 && getFilteredClients().length === 0 && !filterClientId && (
                                    <View style={{
                                        position: 'absolute',
                                        top: '100%',
                                        left: 0,
                                        right: 0,
                                        marginTop: 4,
                                        zIndex: 1000,
                                        paddingHorizontal: 12,
                                        paddingVertical: 12,
                                        backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                        borderColor: isDark ? '#334155' : '#e2e8f0',
                                        borderWidth: 1,
                                        borderRadius: 8,
                                    }}>
                                        <Text style={{color: isDark ? '#94a3b8' : '#64748b', fontSize: 12}}>
                                            No match
                                        </Text>
                                    </View>
                                )}
                            </View>

                            {/* Add Item Button */}
                            <Pressable
                                onPress={() => handleOpenModal()}
                                className="px-4 py-1.5 rounded-lg bg-primary active:opacity-90"
                            >
                                <Text className="text-white font-semibold text-sm">Add Item</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>

                {/* Content */}
                <ScrollView className="flex-1" contentContainerStyle={Platform.OS === 'web' ? {flexGrow: 1} : {}}>
                    {Object.entries(groupedByClient()).length === 0 ? (
                        <View className="flex-1 items-center justify-center py-12">
                            <Ionicons name="cube-outline" size={48} color={isDark ? '#64748b' : '#9ca3af'}/>
                            <Text className="text-muted-foreground dark:text-muted-foreground-dark mt-4 text-center">
                                No items tracked yet.{'\n'}Add items to track material costs.
                            </Text>
                        </View>
                    ) : (
                        <View className="px-4 py-6"
                              style={Platform.OS === 'web' ? {maxWidth: 1000, alignSelf: 'center', width: '100%'} : {}}>
                            {Object.entries(groupedByClient())
                                .sort(([clientIdA], [clientIdB]) => {
                                    const nameA = getClientName(clientIdA).toLowerCase();
                                    const nameB = getClientName(clientIdB).toLowerCase();
                                    return nameA.localeCompare(nameB);
                                })
                                .map(([clientId, clientMaterials]) => (
                                    <View
                                        key={clientId}
                                        className="mb-6 p-4 bg-card dark:bg-card-dark rounded-lg border border-border dark:border-border-dark"
                                    >
                                        {/* Client Header */}
                                        <View
                                            className="mb-4 pb-3 border-b border-border dark:border-border-dark flex-row items-center justify-between">
                                            <Text style={{color: isDark ? '#10b981' : '#059669'}}
                                                  className="text-lg font-bold">
                                                {getClientName(clientId)}
                                            </Text>
                                            <View className="flex-row items-center gap-3">
                                                <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                      className="text-lg">
                                                    Paid:
                                                </Text>
                                                <Text style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                      className="text-lg font-bold">
                                                    ${calculateClientPaidTotal(clientId).toFixed(2)} /
                                                </Text>
                                                <Text style={{color: isDark ? '#10b981' : '#059669'}}
                                                      className="text-lg font-bold">
                                                    ${calculateClientTotal(clientId).toFixed(2)}
                                                </Text>
                                            </View>
                                        </View>

                                        {/* Items List */}
                                        <View className="gap-3">
                                            {clientMaterials.map((material) => (
                                                <View
                                                    key={material.id}
                                                    className="p-3 bg-background dark:bg-background-dark rounded border border-border dark:border-border-dark"
                                                >
                                                    <View className="flex-row items-center justify-between mb-2">
                                                        <View className="flex-row items-center gap-2 flex-1">
                                                            <Text
                                                                style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                                                className="font-semibold text-lg"
                                                            >
                                                                {material.item_name}
                                                            </Text>
                                                            <Text
                                                                style={{color: isDark ? '#94a3b8' : '#64748b'}}
                                                                className="text-sm"
                                                            >
                                                                ${material.unit_price.toFixed(2)} × {material.quantity} =&nbsp;
                                                            </Text>
                                                            <Text
                                                                style={{color: isDark ? '#10b981' : '#059669'}}
                                                                className="text-base font-semibold"
                                                            >
                                                                ${(material.unit_price * material.quantity).toFixed(2)}
                                                            </Text>
                                                        </View>
                                                        <View className="flex-row items-center gap-2">
                                                            <Pressable
                                                                onPress={() => handleTogglePaid(material.id, material.is_paid)}
                                                                className={`px-2 py-1 rounded flex-row items-center gap-1 ${material.is_paid ? 'bg-green-500/20' : 'bg-gray-500/20'}`}
                                                                disabled={saving}
                                                            >
                                                                <Ionicons
                                                                    name={material.is_paid ? "checkbox" : "square-outline"}
                                                                    size={16}
                                                                    color={material.is_paid ? '#10b981' : isDark ? '#94a3b8' : '#64748b'}
                                                                />
                                                                <Text
                                                                    className={`font-semibold text-xs ${material.is_paid ? 'text-green-500' : isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                                    {material.is_paid ? 'Paid' : 'Unpaid'}
                                                                </Text>
                                                            </Pressable>
                                                            <Pressable
                                                                onPress={() => handleOpenModal(material)}
                                                                className="p-2 rounded bg-blue-500/20 active:opacity-80"
                                                                disabled={saving}
                                                            >
                                                                <Ionicons name="pencil" size={16} color="#3b82f6"/>
                                                            </Pressable>
                                                            <Pressable
                                                                onPress={() => handleDeleteMaterial(material.id)}
                                                                className="p-2 rounded bg-red-500/20 active:opacity-80"
                                                                disabled={saving}
                                                            >
                                                                <Ionicons name="trash" size={16} color="#ef4444"/>
                                                            </Pressable>
                                                        </View>
                                                    </View>
                                                </View>
                                            ))}
                                        </View>
                                    </View>
                                ))}
                        </View>
                    )}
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
                                {/* Client Selection */}
                                <View className="mb-4" style={{zIndex: 100}}>
                                    <Text style={{color: isDark ? '#f1f5f9' : '#0f172a'}}
                                          className="text-sm font-semibold mb-2">
                                        Client
                                    </Text>
                                    <View style={{position: 'relative'}}>
                                        <TextInput
                                            placeholder="Search clients..."
                                            placeholderTextColor={isDark ? '#64748b' : '#9ca3af'}
                                            className={`px-3 py-2 rounded-lg border ${isDark ? 'bg-input-dark text-foreground-dark border-border-dark' : 'bg-input text-foreground border-border'}`}
                                            value={selectedClient ? getClientName(selectedClient) : clientSearchQuery}
                                            onChangeText={(text) => {
                                                if (selectedClient) {
                                                    setSelectedClient(null);
                                                    setClientSearchQuery('');
                                                    setShowClientSuggestions(true);
                                                } else {
                                                    setClientSearchQuery(text);
                                                    setShowClientSuggestions(true);
                                                }
                                            }}
                                            onFocus={() => !selectedClient && setShowClientSuggestions(true)}
                                            editable={!saving}
                                        />

                                        {selectedClient && (
                                            <Pressable
                                                onPress={() => {
                                                    setSelectedClient(null);
                                                    setClientSearchQuery('');
                                                    setShowClientSuggestions(false);
                                                }}
                                                className="absolute right-2 top-2"
                                            >
                                                <Ionicons name="close" size={20}
                                                          color={isDark ? '#10b981' : '#0f172a'}/>
                                            </Pressable>
                                        )}

                                        {/* Autocomplete Suggestions */}
                                        {showClientSuggestions && clientSearchQuery.length > 0 && getFilteredClients().length > 0 && !selectedClient && (
                                            <View style={{
                                                position: 'absolute',
                                                top: '100%',
                                                left: 0,
                                                right: 0,
                                                marginTop: 4,
                                                zIndex: 10000,
                                                maxHeight: 300,
                                                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                                borderColor: isDark ? '#334155' : '#e2e8f0',
                                                borderWidth: 1,
                                                borderRadius: 8,
                                            }}>
                                                {getFilteredClients().map((client, index) => (
                                                    <Pressable
                                                        key={client.id}
                                                        onPress={() => {
                                                            setSelectedClient(client.id);
                                                            setClientSearchQuery('');
                                                            setShowClientSuggestions(false);
                                                        }}
                                                        style={{
                                                            paddingHorizontal: 12,
                                                            paddingVertical: 12,
                                                            borderBottomColor: isDark ? '#334155' : '#e2e8f0',
                                                            borderBottomWidth: index !== getFilteredClients().length - 1 ? 1 : 0,
                                                        }}
                                                    >
                                                        <Text style={{
                                                            color: isDark ? '#f1f5f9' : '#0f172a',
                                                            fontSize: 14
                                                        }}>
                                                            {client.first_name} {client.last_name}
                                                        </Text>
                                                    </Pressable>
                                                ))}
                                            </View>
                                        )}

                                        {/* No Results Message */}
                                        {showClientSuggestions && clientSearchQuery.length > 0 && getFilteredClients().length === 0 && !selectedClient && (
                                            <View style={{
                                                position: 'absolute',
                                                top: '100%',
                                                left: 0,
                                                right: 0,
                                                marginTop: 4,
                                                zIndex: 10000,
                                                paddingHorizontal: 12,
                                                paddingVertical: 12,
                                                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                                                borderColor: isDark ? '#334155' : '#e2e8f0',
                                                borderWidth: 1,
                                                borderRadius: 8,
                                            }}>
                                                <Text style={{color: isDark ? '#94a3b8' : '#64748b', fontSize: 12}}>
                                                    No match
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                </View>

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
            </View>
            <Footer/>
        </SafeAreaView>
    );
}


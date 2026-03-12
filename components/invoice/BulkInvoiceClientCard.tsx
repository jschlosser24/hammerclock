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

import React, {useState} from 'react';
import {Pressable, Text, TextInput, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {Client, MaterialItem} from '@/lib/types';
import {InvoiceItem} from '@/hooks/useInvoice';
import {WorkLogWithJobType} from '@/hooks/useBulkInvoice';


interface BulkInvoiceClientCardProps {
    client: Client;
    workLogs: WorkLogWithJobType[];
    materialItems: MaterialItem[];
    invoiceItems: InvoiceItem[];
    isSelected: boolean;
    selectedWorkLogs: Set<string>;
    selectedMaterials: Set<string>;
    materialPartialPayments: Record<string, number>;
    onClientToggle: (clientId: string) => void;
    onWorkLogToggle: (clientId: string, workLogId: string) => void;
    onMaterialToggle: (clientId: string, materialId: string) => void;
    onMaterialPartialPaymentChange: (materialId: string, amount: number) => void;
    onSelectAllItems: (
        clientId: string,
        workLogIds: string[],
        materialIds: string[]
    ) => void;
    onDeselectAllItems: (clientId: string) => void;
}

export function BulkInvoiceClientCard({
                                          client,
                                          workLogs,
                                          materialItems,
                                          invoiceItems,
                                          isSelected,
                                          selectedWorkLogs,
                                          selectedMaterials,
                                          materialPartialPayments,
                                          onClientToggle,
                                          onWorkLogToggle,
                                          onMaterialToggle,
                                          onMaterialPartialPaymentChange,
                                          onSelectAllItems,
                                          onDeselectAllItems,
                                      }: BulkInvoiceClientCardProps) {
    const [expanded, setExpanded] = useState(false);
    const [selectAllWorkLogs, setSelectAllWorkLogs] = useState(false);
    const [selectAllMaterials, setSelectAllMaterials] = useState(false);

    // Auto-select all items when client is selected, deselect when unselected
    React.useEffect(() => {
        if (isSelected) {
            setExpanded(true);
            // Select all work logs
            workLogs.forEach((log) => {
                if (!selectedWorkLogs.has(log.id)) {
                    onWorkLogToggle(client.id, log.id);
                }
            });
            // Select all materials
            materialItems.forEach((item) => {
                if (!selectedMaterials.has(item.id)) {
                    onMaterialToggle(client.id, item.id);
                }
            });
            setSelectAllWorkLogs(true);
            setSelectAllMaterials(true);
        } else {
            setExpanded(false);
            // Deselect all work logs
            workLogs.forEach((log) => {
                if (selectedWorkLogs.has(log.id)) {
                    onWorkLogToggle(client.id, log.id);
                }
            });
            // Deselect all materials
            materialItems.forEach((item) => {
                if (selectedMaterials.has(item.id)) {
                    onMaterialToggle(client.id, item.id);
                }
            });
            setSelectAllWorkLogs(false);
            setSelectAllMaterials(false);
        }
    }, [isSelected]);

    const handleSelectAllWorkLogs = () => {
        if (!selectAllWorkLogs) {
            const ids = workLogs.map((log) => log.id);
            ids.forEach((id) => {
                if (!selectedWorkLogs.has(id)) {
                    onWorkLogToggle(client.id, id);
                }
            });
            setSelectAllWorkLogs(true);
        } else {
            workLogs.forEach((log) => {
                if (selectedWorkLogs.has(log.id)) {
                    onWorkLogToggle(client.id, log.id);
                }
            });
            setSelectAllWorkLogs(false);
        }
    };

    const handleSelectAllMaterials = () => {
        if (!selectAllMaterials) {
            const ids = materialItems.map((item) => item.id);
            ids.forEach((id) => {
                if (!selectedMaterials.has(id)) {
                    onMaterialToggle(client.id, id);
                }
            });
            setSelectAllMaterials(true);
        } else {
            materialItems.forEach((item) => {
                if (selectedMaterials.has(item.id)) {
                    onMaterialToggle(client.id, item.id);
                }
            });
            setSelectAllMaterials(false);
        }
    };

    const totalAmount = invoiceItems.reduce((sum, item) => sum + item.total, 0);
    const selectedItemCount = selectedWorkLogs.size + selectedMaterials.size;
    const hasItems = workLogs.length > 0 || materialItems.length > 0;

    return (
        <View
            className="bg-card dark:bg-card-dark rounded-lg mb-3 overflow-hidden border border-border dark:border-border-dark">
            {/* Client Header */}
            <Pressable
                onPress={() => onClientToggle(client.id)}
                className="flex-row items-center p-4 bg-muted/10"
            >
                <View
                    className={`w-5 h-5 rounded border-2 mr-3 ${
                        isSelected ? 'bg-primary border-primary' : 'border-gray-300'
                    }`}
                />
                <View className="flex-1">
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                        {client.first_name} {client.last_name}
                    </Text>
                    {hasItems && (
                        <Text className="text-xs text-muted dark:text-muted-dark mt-1">
                            {selectedItemCount} of {workLogs.length + materialItems.length} items selected
                        </Text>
                    )}
                </View>
                {hasItems && isSelected && (
                    <Pressable
                        onPress={() => setExpanded(!expanded)}
                        className="p-2 rounded-lg active:opacity-70"
                    >
                        <Ionicons
                            name={expanded ? 'chevron-up' : 'chevron-down'}
                            size={24}
                            color={isSelected ? '#059669' : '#999'}
                        />
                    </Pressable>
                )}
            </Pressable>

            {/* Client Details when Expanded */}
            {expanded && isSelected && hasItems && (
                <View className="border-t border-border dark:border-border-dark p-4">
                    {/* Work Logs Section */}
                    {workLogs.length > 0 && (
                        <View className="mb-4">
                            <View className="flex-row items-center justify-between mb-3">
                                <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                    Work Entries ({selectedWorkLogs.size}/{workLogs.length})
                                </Text>
                                <Pressable
                                    onPress={handleSelectAllWorkLogs}
                                    className="px-2 py-1 rounded bg-muted/20"
                                >
                                    <Text className="text-xs text-primary font-semibold">
                                        {selectAllWorkLogs ? 'Clear All' : 'Select All'}
                                    </Text>
                                </Pressable>
                            </View>
                            <View className="bg-muted/5 rounded">
                                {workLogs.map((log) => {
                                    const invoiceItem = invoiceItems.find(
                                        (item) => item.id === log.id && item.type === 'work'
                                    );
                                    const total = invoiceItem?.total || 0;
                                    const unitPrice = invoiceItem?.unit_price || 0;
                                    const quantity = invoiceItem?.quantity || 0;
                                    const paymentType = log.job_type?.payment_type;

                                    return (
                                        <Pressable
                                            key={log.id}
                                            onPress={() => onWorkLogToggle(client.id, log.id)}
                                            className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                        >
                                            <View
                                                className={`w-4 h-4 rounded border-2 mr-3 ${
                                                    selectedWorkLogs.has(log.id)
                                                        ? 'bg-primary border-primary'
                                                        : 'border-gray-300'
                                                }`}
                                            />
                                            <View className="flex-1">
                                                <Text
                                                    className="text-sm font-medium text-foreground dark:text-foreground-dark">
                                                    {log.job_type?.name || 'Unknown Job'}
                                                </Text>
                                                <Text className="text-xs text-muted dark:text-muted-dark">
                                                    {log.work_date}
                                                </Text>
                                            </View>
                                            <View className="flex-row items-center">
                                                <Text className="text-xs text-muted dark:text-muted-dark">
                                                    {paymentType === 'hourly'
                                                        ? quantity.toFixed(1) + ' hrs'
                                                        : 'one-time'}
                                                    &nbsp;x&nbsp;${unitPrice.toFixed(2)}&nbsp;=&nbsp;
                                                </Text>
                                                <Text
                                                    className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                                                    ${total.toFixed(2)}
                                                </Text>
                                            </View>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    )}

                    {/* Material Items & Partial Payments Container */}
                    {materialItems.length > 0 && (
                        <View className="flex-row gap-4 items-stretch">
                            {/* Material Items Section */}
                            <View className="flex-1">
                                <View className="flex-row items-center justify-between mb-3">
                                    <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                        Material Items ({selectedMaterials.size}/{materialItems.length})
                                    </Text>
                                    <Pressable
                                        onPress={handleSelectAllMaterials}
                                        className="px-2 py-1 rounded bg-muted/20"
                                    >
                                        <Text className="text-xs text-primary font-semibold">
                                            {selectAllMaterials ? 'Clear All' : 'Select All'}
                                        </Text>
                                    </Pressable>
                                </View>
                                <View className="bg-muted/5 rounded flex-1">
                                    {materialItems.map((item) => (
                                        <Pressable
                                            key={item.id}
                                            onPress={() => onMaterialToggle(client.id, item.id)}
                                            className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                        >
                                            <View
                                                className={`w-4 h-4 rounded border-2 mr-3 ${
                                                    selectedMaterials.has(item.id)
                                                        ? 'bg-primary border-primary'
                                                        : 'border-gray-300'
                                                }`}
                                            />
                                            <View className="flex-1">
                                                <Text
                                                    className="text-sm font-medium text-foreground dark:text-foreground-dark">
                                                    {item.item_name}
                                                </Text>
                                                <Text className="text-xs text-muted dark:text-muted-dark">
                                                    Qty: {item.quantity}
                                                </Text>
                                            </View>
                                            <View className="flex-row items-center">
                                                <Text className="text-xs text-muted dark:text-muted-dark">
                                                    {item.quantity}&nbsp;x&nbsp;${item.unit_price.toFixed(2)}&nbsp;=&nbsp;
                                                </Text>
                                                <Text
                                                    className="text-sm font-semibold text-foreground dark:text-foreground-dark">
                                                    ${(item.quantity * item.unit_price).toFixed(2)}
                                                </Text>
                                            </View>
                                        </Pressable>
                                    ))}
                                </View>
                            </View>

                            {/* Material Partial Payments */}
                            {selectedMaterials.size > 0 && (
                                <View className="flex-1 p-4 bg-muted/5 rounded">
                                    <Text
                                        className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-3">
                                        Partial Payments&nbsp;
                                        <Text
                                            className="text-xs font-semibold text-foreground dark:text-foreground-dark mb-3">
                                            (Optional)
                                        </Text>
                                    </Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark mb-3">
                                        Enter amount due for each item. Leave blank for full amount.
                                    </Text>
                                    {materialItems
                                        .filter((item) => selectedMaterials.has(item.id))
                                        .map((item) => (
                                            <View key={item.id}
                                                  className="mb-3 pb-3 border-b border-border dark:border-border-dark last:border-b-0">
                                                <View className="flex-row justify-between items-center mb-2">
                                                    <Text
                                                        className="flex-1 font-semibold text-foreground dark:text-foreground-dark text-sm">
                                                        {item.item_name}
                                                    </Text>
                                                    <Text className="text-xs text-muted dark:text-muted-dark">
                                                        Total: ${(item.quantity * item.unit_price).toFixed(2)}
                                                    </Text>
                                                </View>
                                                <View className="flex-row items-center gap-2">
                                                    <Text className="text-xs text-muted dark:text-muted-dark min-w-fit">Due:
                                                        $</Text>
                                                    <TextInput
                                                        value={materialPartialPayments[item.id]?.toString() || ''}
                                                        onChangeText={(text) => {
                                                            const cleaned = text.replace(/[^0-9.]/g, '');
                                                            const parts = cleaned.split('.');
                                                            if (parts.length <= 2) {
                                                                const formatted = parts.length === 2
                                                                    ? parts[0] + '.' + parts[1].substring(0, 2)
                                                                    : parts[0];
                                                                let amount = formatted === '' ? 0 : parseFloat(formatted);
                                                                const itemTotal = item.quantity * item.unit_price;
                                                                // Prevent amount from exceeding the total
                                                                if (amount > itemTotal) {
                                                                    amount = itemTotal;
                                                                }
                                                                onMaterialPartialPaymentChange(item.id, amount);
                                                            }
                                                        }}
                                                        placeholder="0.00"
                                                        keyboardType="decimal-pad"
                                                        className="flex-1 bg-input dark:bg-input-dark text-foreground dark:text-foreground-dark rounded border border-border dark:border-border-dark px-2 py-1 text-sm"
                                                    />
                                                    <Pressable
                                                        onPress={() => onMaterialPartialPaymentChange(item.id, 0)}
                                                        className="px-2 py-1 bg-muted/20 rounded active:opacity-70"
                                                    >
                                                        <Text
                                                            className="text-xs text-muted dark:text-muted-dark font-semibold">Clear</Text>
                                                    </Pressable>
                                                </View>
                                            </View>
                                        ))}
                                </View>
                            )}
                        </View>
                    )}

                    {/* Total for this client */}
                    <View
                        className="flex-row justify-between items-center mt-4 pt-4 border-t border-border dark:border-border-dark">
                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                            Client Total:
                        </Text>
                        <Text className="text-lg font-bold text-primary">
                            ${totalAmount.toFixed(2)}
                        </Text>
                    </View>
                </View>
            )}

            {/* No Items Message */}
            {!hasItems && (
                <View className="p-4">
                    <Text className="text-sm text-muted dark:text-muted-dark text-center">
                        No work entries or materials found for this date range
                    </Text>
                </View>
            )}
        </View>
    );
}


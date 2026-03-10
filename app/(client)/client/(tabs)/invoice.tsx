import React, {useEffect, useState} from 'react';
import {
    View,
    ScrollView,
    Text,
    Pressable,
    ActivityIndicator,
    Platform,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {useInvoice, InvoiceItem} from '@/hooks/useInvoice';
import {useInvoiceSelection} from '@/hooks/useInvoiceSelection';
import {useClient} from '@/hooks/useClient';
import {useUser} from '@/hooks/useUser';
import {useAuth} from '@clerk/clerk-expo';
import {
    generateInvoicePDF,
    downloadInvoicePDF,
    printInvoice,
    generateInvoiceNumber,
    generateDueDate,
    InvoiceFormat,
} from '@/lib/invoiceGenerator';
import {useSnackbar} from '@/lib/SnackbarContext';

export default function InvoiceTab() {
    const {id: clientId} = useLocalSearchParams<{ id: string }>();
    const {userId} = useAuth();
    const {showSnackbar} = useSnackbar();

    // Data fetching hooks
    const {client, isReady: clientReady, fetchClientById} = useClient();
    const {user, isReady: userReady, fetchUser} = useUser();
    const {workLogs, materialItems, loading, fetchInvoiceData, getInvoiceItems} =
        useInvoice();
    const {selectedWorkLogIds, selectedMaterialIds, toggleWorkLog, toggleMaterial} =
        useInvoiceSelection();

    // Local state
    const [startDate, setStartDate] = useState(
        new Date(new Date().setMonth(new Date().getMonth() - 1))
            .toISOString()
            .split('T')[0]
    );
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [selectedFormat, setSelectedFormat] = useState<InvoiceFormat>('format-b');
    const [isGenerating, setIsGenerating] = useState(false);
    const [selectAllWorkLogs, setSelectAllWorkLogs] = useState(true);
    const [selectAllMaterials, setSelectAllMaterials] = useState(true);
    const [invoiceItems, setInvoiceItems] = useState<InvoiceItem[]>([]);

    // Fetch client data when client ID changes
    useEffect(() => {
        if (!clientReady || !clientId) return;
        fetchClientById(clientId);
    }, [clientId, clientReady, fetchClientById]);

    // Fetch user data when userId changes
    useEffect(() => {
        if (!userReady || !userId) return;
        fetchUser(userId);
    }, [userId, userReady, fetchUser]);

    // Fetch invoice data when dates change
    useEffect(() => {
        if (!clientReady || !clientId) return;
        fetchInvoiceData(clientId, startDate, endDate);
    }, [startDate, endDate, clientId, clientReady, fetchInvoiceData]);

    // Compute invoice items with client-specific pricing
    useEffect(() => {
        const computeItems = async () => {
            const items = await getInvoiceItems(workLogs, materialItems, clientId);
            setInvoiceItems(items);
        };
        computeItems();
    }, [workLogs, materialItems, clientId, getInvoiceItems]);

    // Auto-select all items when data is loaded
    useEffect(() => {
        if (selectAllWorkLogs && workLogs.length > 0) {
            const allIds = workLogs.map((log) => log.id);
            allIds.forEach((id) => {
                if (!selectedWorkLogIds.has(id)) {
                    toggleWorkLog(id);
                }
            });
        }
    }, [workLogs, selectAllWorkLogs]);

    useEffect(() => {
        if (selectAllMaterials && materialItems.length > 0) {
            const allIds = materialItems.map((item) => item.id);
            allIds.forEach((id) => {
                if (!selectedMaterialIds.has(id)) {
                    toggleMaterial(id);
                }
            });
        }
    }, [materialItems, selectAllMaterials]);

    const handleGenerateInvoice = async (actionType: 'download' | 'print') => {
        try {
            if (!client || !user || !clientId) {
                showSnackbar('Missing client or user data', 'error');
                return;
            }

            if (selectedWorkLogIds.size === 0 && selectedMaterialIds.size === 0) {
                showSnackbar('Please select at least one item to include in the invoice', 'error');
                return;
            }

            setIsGenerating(true);

            // Filter selected items from precomputed invoice items
            const selectedItems = invoiceItems.filter(
                (item) =>
                    (item.type === 'work' && selectedWorkLogIds.has(item.id)) ||
                    (item.type === 'material' && selectedMaterialIds.has(item.id))
            );

            const total = selectedItems.reduce((sum, item) => sum + item.total, 0);

            // Generate invoice metadata
            const invoiceNumber = generateInvoiceNumber(client.last_name + client.first_name, endDate);
            const dueDate = generateDueDate(endDate);

            // Generate PDF
            const pdfBlob = await generateInvoicePDF({
                client,
                user,
                items: selectedItems,
                total,
                invoiceNumber,
                invoiceDate: endDate,
                dueDate,
                format: selectedFormat,
            });

            // Perform action
            if (actionType === 'download') {
                await downloadInvoicePDF(
                    pdfBlob,
                    invoiceNumber
                );
                showSnackbar('Invoice downloaded successfully', 'success');
            } else if (actionType === 'print') {
                await printInvoice(pdfBlob);
            }
        } catch (error) {
            console.error('Invoice generation error:', error);
            showSnackbar(`Failed to generate invoice: ${(error as Error).message}`, 'error');
        } finally {
            setIsGenerating(false);
        }
    };

    if (!clientReady || !userReady) {
        return (
            <SafeAreaView className="flex-1 bg-background dark:bg-background-dark items-center justify-center">
                <ActivityIndicator size="large"/>
            </SafeAreaView>
        );
    }

    const selectedItems = invoiceItems.filter(
        (item) =>
            (item.type === 'work' && selectedWorkLogIds.has(item.id)) ||
            (item.type === 'material' && selectedMaterialIds.has(item.id))
    );
    const selectedTotal = selectedItems.reduce((sum, item) => sum + item.total, 0);


    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark">
            <ScrollView className="flex-1" contentContainerStyle={{paddingBottom: 20}}>
                {/* Date Range Selection */}
                <View className="p-4">
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                        Invoice Period
                    </Text>
                    <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                        <View className="mb-3">
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-2">
                                Start Date
                            </Text>
                            <Pressable className="bg-muted/20 rounded p-3">
                                <Text className="text-foreground dark:text-foreground-dark">
                                    {new Date(startDate).toLocaleDateString()}
                                </Text>
                            </Pressable>
                        </View>
                        <View>
                            <Text className="text-sm font-semibold text-foreground dark:text-foreground-dark mb-2">
                                End Date
                            </Text>
                            <Pressable className="bg-muted/20 rounded p-3">
                                <Text className="text-foreground dark:text-foreground-dark">
                                    {new Date(endDate).toLocaleDateString()}
                                </Text>
                            </Pressable>
                        </View>
                    </View>

                    {/* Format Selection */}
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                        Invoice Format
                    </Text>
                    <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                        <Pressable
                            onPress={() => setSelectedFormat('format-b')}
                            className="flex-row items-center p-3 mb-2 rounded border-2 border-primary"
                        >
                            <View
                                className={`w-5 h-5 rounded border-2 mr-3 ${
                                    selectedFormat === 'format-b'
                                        ? 'bg-primary border-primary'
                                        : 'border-gray-300'
                                }`}
                            />
                            <View className="flex-1">
                                <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                    Professional Format
                                </Text>
                                <Text className="text-xs text-muted dark:text-muted-dark">
                                    Detailed layout with client info
                                </Text>
                            </View>
                        </Pressable>
                        <Pressable
                            onPress={() => setSelectedFormat('format-a')}
                            className="flex-row items-center p-3 rounded border-2 border-border dark:border-border-dark"
                        >
                            <View
                                className={`w-5 h-5 rounded border-2 mr-3 ${
                                    selectedFormat === 'format-a'
                                        ? 'bg-primary border-primary'
                                        : 'border-gray-300'
                                }`}
                            />
                            <View className="flex-1">
                                <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                    Classic Format
                                </Text>
                                <Text className="text-xs text-muted dark:text-muted-dark">
                                    Simple and clean layout
                                </Text>
                            </View>
                        </Pressable>
                    </View>

                    {/* Work Logs Section */}
                    {workLogs.length > 0 && (
                        <>
                            <View className="flex-row items-center justify-between mb-4">
                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                    Work Entries
                                </Text>
                                <Pressable
                                    onPress={() => setSelectAllWorkLogs(!selectAllWorkLogs)}
                                    className="flex-row items-center"
                                >
                                    <Text className="text-xs text-primary mr-2">
                                        {selectAllWorkLogs ? 'Deselect All' : 'Select All'}
                                    </Text>
                                </Pressable>
                            </View>
                            <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                                {workLogs.map((log) => {
                                    // Find the corresponding invoice item to get the correct pricing
                                    const invoiceItem = invoiceItems.find((item) => item.id === log.id && item.type === 'work');
                                    const total = invoiceItem?.total || 0;
                                    const unitPrice = invoiceItem?.unit_price || 0;
                                    const paymentType = log.job_type?.payment_type;
                                    const quantity = invoiceItem?.quantity || 0;

                                    return (
                                        <Pressable
                                            key={log.id}
                                            onPress={() => toggleWorkLog(log.id)}
                                            className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                        >
                                            <View
                                                className={`w-5 h-5 rounded border-2 mr-3 ${
                                                    selectedWorkLogIds.has(log.id)
                                                        ? 'bg-primary border-primary'
                                                        : 'border-gray-300'
                                                }`}
                                            />
                                            <Text
                                                className="flex-1 font-semibold text-foreground dark:text-foreground-dark">
                                                {log.job_type?.name || 'Unknown Job'} ({log.work_date})
                                            </Text>
                                            <View className="flex-row items-center">
                                                <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                    {paymentType === 'hourly' ? quantity.toFixed(1) + ' hrs' : 'one-time'}&nbsp;x&nbsp;
                                                </Text>
                                                <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                    ${unitPrice.toFixed(2)}&nbsp;=&nbsp;
                                                </Text>
                                                <Text
                                                    className="font-semibold text-foreground dark:text-foreground-dark text-right">
                                                    ${total.toFixed(2)}
                                                </Text>
                                            </View>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </>
                    )}

                    {/* Material Items Section */}
                    {materialItems.length > 0 && (
                        <>
                            <View className="flex-row items-center justify-between mb-4">
                                <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                    Material Items
                                </Text>
                                <Pressable
                                    onPress={() => setSelectAllMaterials(!selectAllMaterials)}
                                    className="flex-row items-center"
                                >
                                    <Text className="text-xs text-primary mr-2">
                                        {selectAllMaterials ? 'Deselect All' : 'Select All'}
                                    </Text>
                                </Pressable>
                            </View>
                            <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                                {materialItems.map((item) => (
                                    <Pressable
                                        key={item.id}
                                        onPress={() => toggleMaterial(item.id)}
                                        className="flex-row items-center p-3 border-b border-border dark:border-border-dark last:border-b-0"
                                    >
                                        <View
                                            className={`w-5 h-5 rounded border-2 mr-3 ${
                                                selectedMaterialIds.has(item.id)
                                                    ? 'bg-primary border-primary'
                                                    : 'border-gray-300'
                                            }`}
                                        />
                                        <Text
                                            className="flex-1 font-semibold text-foreground dark:text-foreground-dark">
                                            {item.item_name}
                                        </Text>
                                        <View className="flex-row items-center">
                                            <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                {item.quantity}&nbsp;x&nbsp;
                                            </Text>
                                            <Text className="text-xs text-muted dark:text-muted-dark text-right">
                                                ${item.unit_price.toFixed(2)}&nbsp;=&nbsp;
                                            </Text>
                                            <Text
                                                className="font-semibold text-foreground dark:text-foreground-dark text-right">
                                                ${(item.quantity * item.unit_price).toFixed(2)}
                                            </Text>
                                        </View>
                                    </Pressable>
                                ))}
                            </View>
                        </>
                    )}

                    {/* Summary */}
                    <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                        <View className="flex-row justify-between items-center mb-3">
                            <Text className="text-sm text-muted dark:text-muted-dark">
                                Selected Items:
                            </Text>
                            <Text className="font-bold text-foreground dark:text-foreground-dark">
                                {selectedItems.length}
                            </Text>
                        </View>
                        <View
                            className="flex-row justify-between items-center border-t border-border dark:border-border-dark pt-3">
                            <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                Total:
                            </Text>
                            <Text className="text-lg font-bold text-primary">
                                ${selectedTotal.toFixed(2)}
                            </Text>
                        </View>
                    </View>

                    {/* Action Buttons */}
                    <Pressable
                        onPress={() => handleGenerateInvoice('print')}
                        disabled={isGenerating}
                        className="bg-primary rounded-lg p-4 flex-row items-center justify-center disabled:opacity-50"
                    >
                        {isGenerating ? (
                            <ActivityIndicator color="#fff"/>
                        ) : (
                            <>
                                <Ionicons
                                    name="print"
                                    size={20}
                                    color="#fff"
                                    style={{marginRight: 8}}
                                />
                                <Text className="text-white font-bold text-base">
                                    Print / Save as PDF
                                </Text>
                            </>
                        )}
                    </Pressable>

                    {/* Empty State */}
                    {workLogs.length === 0 && materialItems.length === 0 && (
                        <View className="bg-card dark:bg-card-dark rounded-lg p-8 items-center">
                            <Ionicons
                                name="document"
                                size={48}
                                color="#ccc"
                                style={{marginBottom: 16}}
                            />
                            <Text className="text-center text-muted dark:text-muted-dark">
                                No work entries or materials found for this date range
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}



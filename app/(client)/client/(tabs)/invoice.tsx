import React, {useEffect, useState} from 'react';
import {
    View,
    ScrollView,
    Text,
    Pressable,
    ActivityIndicator,
    Platform,
    Modal,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLocalSearchParams} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {Calendar} from 'react-native-calendars';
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
import {useColorScheme} from '@/components/useColorScheme';
import {formatDateDisplay} from '@/lib/dateUtils';

export default function InvoiceTab() {
    const {id: clientId} = useLocalSearchParams<{ id: string }>();
    const {userId} = useAuth();
    const {showSnackbar} = useSnackbar();
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';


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
    const [showStartDatePicker, setShowStartDatePicker] = useState(false);
    const [showEndDatePicker, setShowEndDatePicker] = useState(false);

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
                    <View className="flex-row gap-3 mb-6">
                        {/* Start Date Picker */}
                        <Pressable
                            onPress={() => setShowStartDatePicker(true)}
                            className="flex-1 bg-card dark:bg-card-dark rounded-lg p-4 border border-border dark:border-border-dark active:opacity-70"
                        >
                            <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-2">
                                Start Date
                            </Text>
                            <View className="flex-row items-center justify-between">
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {formatDateDisplay(startDate)}
                                </Text>
                                <Ionicons
                                    name="calendar"
                                    size={20}
                                    color="#059669"
                                />
                            </View>
                        </Pressable>

                        {/* End Date Picker */}
                        <Pressable
                            onPress={() => setShowEndDatePicker(true)}
                            className="flex-1 bg-card dark:bg-card-dark rounded-lg p-4 border border-border dark:border-border-dark active:opacity-70"
                        >
                            <Text className="text-xs font-semibold text-muted dark:text-muted-dark mb-2">
                                End Date
                            </Text>
                            <View className="flex-row items-center justify-between">
                                <Text className="text-foreground dark:text-foreground-dark font-semibold">
                                    {formatDateDisplay(endDate)}
                                </Text>
                                <Ionicons
                                    name="calendar"
                                    size={20}
                                    color="#059669"
                                />
                            </View>
                        </Pressable>
                    </View>

                    {/* Start Date Picker Modal */}
                    <Modal
                        visible={showStartDatePicker}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowStartDatePicker(false)}
                    >
                        <Pressable
                            onPress={() => setShowStartDatePicker(false)}
                            className="flex-1 bg-black/50 items-center justify-center"
                            style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                        >
                            <Pressable
                                onPress={(e) => e.stopPropagation()}
                                className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                                style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                            >
                                <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                                    Select Start Date
                                </Text>
                                <Calendar
                                    current={startDate}
                                    onDayPress={(day) => {
                                        setStartDate(day.dateString);
                                        setShowStartDatePicker(false);
                                    }}
                                    markedDates={{
                                        [startDate]: {
                                            selected: true,
                                            selectedColor: '#059669',
                                            selectedTextColor: '#ffffff',
                                        }
                                    }}
                                    theme={isDark ? {
                                        backgroundColor: '#1e293b',
                                        calendarBackground: '#1e293b',
                                        textSectionTitleColor: '#f1f5f9',
                                        textSectionTitleDisabledColor: '#64748b',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#f1f5f9',
                                        textDisabledColor: '#64748b',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#64748b',
                                        monthTextColor: '#f1f5f9',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    } : {
                                        backgroundColor: '#ffffff',
                                        calendarBackground: '#ffffff',
                                        textSectionTitleColor: '#0f172a',
                                        textSectionTitleDisabledColor: '#d1d5db',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#0f172a',
                                        textDisabledColor: '#d1d5db',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#d1d5db',
                                        monthTextColor: '#0f172a',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    }}
                                />
                                <Pressable
                                    onPress={() => setShowStartDatePicker(false)}
                                    className="mt-4 bg-primary rounded-lg p-3 items-center"
                                >
                                    <Text className="text-white font-semibold">Done</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>

                    {/* End Date Picker Modal */}
                    <Modal
                        visible={showEndDatePicker}
                        transparent
                        animationType="fade"
                        onRequestClose={() => setShowEndDatePicker(false)}
                    >
                        <Pressable
                            onPress={() => setShowEndDatePicker(false)}
                            className="flex-1 bg-black/50 items-center justify-center"
                            style={{backgroundColor: 'rgba(0, 0, 0, 0.5)'}}
                        >
                            <Pressable
                                onPress={(e) => e.stopPropagation()}
                                className={`rounded-lg p-4 m-4 w-80 ${isDark ? 'bg-gray-800' : 'bg-white'}`}
                                style={{backgroundColor: isDark ? '#1f2937' : '#ffffff'}}
                            >
                                <Text className={`text-lg font-bold mb-4 ${isDark ? 'text-white' : 'text-foreground'}`}>
                                    Select End Date
                                </Text>
                                <Calendar
                                    current={endDate}
                                    onDayPress={(day) => {
                                        setEndDate(day.dateString);
                                        setShowEndDatePicker(false);
                                    }}
                                    markedDates={{
                                        [endDate]: {
                                            selected: true,
                                            selectedColor: '#059669',
                                            selectedTextColor: '#ffffff',
                                        }
                                    }}
                                    theme={isDark ? {
                                        backgroundColor: '#1e293b',
                                        calendarBackground: '#1e293b',
                                        textSectionTitleColor: '#f1f5f9',
                                        textSectionTitleDisabledColor: '#64748b',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#f1f5f9',
                                        textDisabledColor: '#64748b',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#64748b',
                                        monthTextColor: '#f1f5f9',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    } : {
                                        backgroundColor: '#ffffff',
                                        calendarBackground: '#ffffff',
                                        textSectionTitleColor: '#0f172a',
                                        textSectionTitleDisabledColor: '#d1d5db',
                                        selectedDayBackgroundColor: '#059669',
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: '#10b981',
                                        dayTextColor: '#0f172a',
                                        textDisabledColor: '#d1d5db',
                                        dotColor: '#10b981',
                                        selectedDotColor: '#ffffff',
                                        arrowColor: '#059669',
                                        disabledArrowColor: '#d1d5db',
                                        monthTextColor: '#0f172a',
                                        indicatorColor: '#059669',
                                        textDayFontFamily: 'System',
                                        textMonthFontFamily: 'System',
                                        textDayHeaderFontFamily: 'System',
                                        textDayFontSize: 16,
                                        textMonthFontSize: 16,
                                        textDayHeaderFontSize: 13,
                                    }}
                                />
                                <Pressable
                                    onPress={() => setShowEndDatePicker(false)}
                                    className="mt-4 bg-primary rounded-lg p-3 items-center"
                                >
                                    <Text className="text-white font-semibold">Done</Text>
                                </Pressable>
                            </Pressable>
                        </Pressable>
                    </Modal>

                    {/* Format Selection */}
                    <Text className="text-lg font-bold text-foreground dark:text-foreground-dark mb-4">
                        Invoice Format
                    </Text>
                    <View className="bg-card dark:bg-card-dark rounded-lg p-4 mb-4">
                        {/* Professional Format */}
                        <Pressable
                            onPress={() => setSelectedFormat('format-b')}
                            className={`flex-row items-center p-3 mb-4 rounded border-2 active:opacity-70 ${
                                selectedFormat === 'format-b'
                                    ? 'border-primary'
                                    : 'border-border dark:border-border-dark'
                            }`}
                        >
                            <View className="flex-1">
                                <View className="flex-row items-center mb-2">
                                    <View
                                        className={`w-5 h-5 rounded border-2 mr-3 ${
                                            selectedFormat === 'format-b'
                                                ? 'bg-primary border-primary'
                                                : 'border-gray-300'
                                        }`}
                                    />
                                    <View>
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                            Professional Format
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark">
                                            Detailed layout with client info
                                        </Text>
                                    </View>
                                </View>
                            </View>
                            {/* Preview */}
                            <View
                                className="w-32 h-40 bg-muted/10 dark:bg-muted/20 rounded border border-border dark:border-border-dark p-2 ml-4">
                                {/* Mock Header */}
                                <View className="mb-1 pb-1 border-b border-border dark:border-border-dark">
                                    <Text
                                        className="text-xs font-bold text-foreground dark:text-foreground-dark">INVOICE</Text>
                                </View>
                                {/* Mock Company */}
                                <View className="mb-2">
                                    <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">Your
                                        Company</Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark">123 Main St</Text>
                                </View>
                                {/* Mock Bill To */}
                                <View className="mb-2">
                                    <Text className="text-xs font-semibold text-foreground dark:text-foreground-dark">Bill
                                        To:</Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark">Client Name</Text>
                                </View>
                                {/* Mock Items */}
                                <View className="flex-1 mb-1 pb-1 border-t border-border dark:border-border-dark">
                                    <Text className="text-xs text-muted dark:text-muted-dark">Description... $100</Text>
                                </View>
                                {/* Mock Total */}
                                <View className="pt-1 border-t border-border dark:border-border-dark">
                                    <Text className="text-xs font-bold text-foreground dark:text-foreground-dark">Total:
                                        $100.00</Text>
                                </View>
                            </View>
                        </Pressable>

                        {/* Classic Format */}
                        <Pressable
                            onPress={() => setSelectedFormat('format-a')}
                            className={`flex-row items-center p-3 rounded border-2 active:opacity-70 ${
                                selectedFormat === 'format-a'
                                    ? 'border-primary'
                                    : 'border-border dark:border-border-dark'
                            }`}
                        >
                            <View className="flex-1">
                                <View className="flex-row items-center mb-2">
                                    <View
                                        className={`w-5 h-5 rounded border-2 mr-3 ${
                                            selectedFormat === 'format-a'
                                                ? 'bg-primary border-primary'
                                                : 'border-gray-300'
                                        }`}
                                    />
                                    <View>
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                            Classic Format
                                        </Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark">
                                            Simple and clean layout
                                        </Text>
                                    </View>
                                </View>
                            </View>
                            {/* Preview */}
                            <View
                                className="w-32 h-40 bg-muted/10 dark:bg-muted/20 rounded border border-border dark:border-border-dark p-2 ml-4">
                                {/* Mock Header */}
                                <View className="mb-2">
                                    <Text className="text-xs font-bold text-foreground dark:text-foreground-dark">INVOICE
                                        #001</Text>
                                    <Text className="text-xs text-muted dark:text-muted-dark">Due: 03/20/2026</Text>
                                </View>
                                {/* Mock Table Headers */}
                                <View
                                    className="mb-1 pb-1 border-b border-border dark:border-border-dark flex-row justify-between">
                                    <Text
                                        className="text-xs font-semibold text-foreground dark:text-foreground-dark">Item</Text>
                                    <Text
                                        className="text-xs font-semibold text-foreground dark:text-foreground-dark">Amt</Text>
                                </View>
                                {/* Mock Items */}
                                <View className="flex-1 mb-2">
                                    <View className="flex-row justify-between mb-1">
                                        <Text className="text-xs text-muted dark:text-muted-dark">Work Entry</Text>
                                        <Text className="text-xs text-muted dark:text-muted-dark">$100</Text>
                                    </View>
                                </View>
                                {/* Mock Total */}
                                <View className="pt-1 border-t border-border dark:border-border-dark">
                                    <View className="flex-row justify-between">
                                        <Text
                                            className="text-xs font-bold text-foreground dark:text-foreground-dark">Total:</Text>
                                        <Text
                                            className="text-xs font-bold text-foreground dark:text-foreground-dark">$100</Text>
                                    </View>
                                </View>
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
                                                {log.job_type?.name || 'Unknown Job'} ({formatDateDisplay(log.work_date)})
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



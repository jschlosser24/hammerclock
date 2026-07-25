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

import {Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth, useUser as useClerkUser} from '@clerk/clerk-expo';
import {useUser} from '@/hooks/useUser';
import {useEffect, useRef, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Footer} from '@/components/Footer';
import {useColorScheme} from '@/components/useColorScheme';
import {Ionicons} from '@expo/vector-icons';
import TodoCard from '@/components/dashboard/TodoCard';
import RevenueCard from '@/components/dashboard/RevenueCard';
import MonthlyRevenueCard from '@/components/dashboard/MonthlyRevenueCard';
import OverdueInvoicesCard from '@/components/dashboard/OverdueInvoicesCard';
import EditTodoModal from '@/components/dashboard/EditTodoModal';
import {useWorkLog} from '@/hooks/useWorkLog';
import {useJobType} from '@/hooks/useJobType';
import {WorkLog} from '@/lib/types';

type CardType = 'todo' | 'revenue' | 'monthlyRevenue' | 'overdueInvoices';

interface CardConfig {
    id: string;
    type: CardType;
    visible: boolean;
    order: number;
}

export default function Dashboard() {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    const {userId} = useAuth();
    const {user: clerkUser} = useClerkUser();
    const {insertUser, isReady} = useUser();
    const {workLogs, updateWorkLog, fetchWorkLogs, isReady: workLogsReady} = useWorkLog();
    const {jobTypes} = useJobType();
    const userCreationAttempted = useRef(false);
    const [showCardSettings, setShowCardSettings] = useState(false);
    const [cards, setCards] = useState<CardConfig[]>([
        {id: 'todo-1', type: 'todo', visible: true, order: 0},
        {id: 'revenue-1', type: 'revenue', visible: true, order: 1},
        {id: 'monthlyRevenue-1', type: 'monthlyRevenue', visible: true, order: 2},
        {id: 'overdueInvoices-1', type: 'overdueInvoices', visible: true, order: 3},
    ]);
    const [cardsLoaded, setCardsLoaded] = useState(false);
    const [editingLogId, setEditingLogId] = useState<string | null>(null);
    const [showEditModal, setShowEditModal] = useState(false);

    const STORAGE_KEY = 'dashboard_card_config';

    // Load saved card configuration from AsyncStorage on mount
    useEffect(() => {
        const loadCardConfig = async () => {
            try {
                const savedConfig = await AsyncStorage.getItem(STORAGE_KEY);
                if (savedConfig) {
                    setCards(JSON.parse(savedConfig));
                }
            } finally {
                setCardsLoaded(true);
            }
        };
        loadCardConfig();
    }, []);

    // Fetch work logs once when component mounts
    useEffect(() => {
        if (!workLogsReady) return;
        // Fetch all work logs so TodoCard can filter by selected date
        // Only run once on initial mount, not on every token refresh
        fetchWorkLogs('');
    }, [workLogsReady]);

    // Save card configuration to AsyncStorage whenever it changes
    useEffect(() => {
        if (!cardsLoaded) return; // Don't save during initial load

        const saveCardConfig = async () => {
            try {
                await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
            } catch (error) {
                // Silently fail if card config can't be saved
            }
        };
        saveCardConfig();
    }, [cards, cardsLoaded]);

    // Create user in database on first login
    useEffect(() => {
        const createUserIfNeeded = async () => {
            if (!userId || !clerkUser || !isReady || userCreationAttempted.current) return;
            userCreationAttempted.current = true;
            const primaryEmail = clerkUser.primaryEmailAddress?.emailAddress;
            if (!primaryEmail) return;
            try {
                await insertUser({
                    clerk_id: userId,
                    email: primaryEmail,
                    first_name: clerkUser.firstName || undefined,
                    last_name: clerkUser.lastName || undefined,
                });
            } catch (error) {
                // User creation failed, but user is already authenticated
                userCreationAttempted.current = false;
            }
        };
        createUserIfNeeded();
    }, [userId, clerkUser, isReady, insertUser]);

    const toggleCardVisibility = (cardId: string) => {
        setCards(cards.map(card => card.id === cardId ? {...card, visible: !card.visible} : card));
    };

    const moveCard = (cardId: string, direction: 'up' | 'down') => {
        const cardIndex = cards.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return;

        const newCards = [...cards];
        if (direction === 'up' && cardIndex > 0) {
            // Swap the cards
            [newCards[cardIndex], newCards[cardIndex - 1]] = [newCards[cardIndex - 1], newCards[cardIndex]];
            // Update order property
            newCards[cardIndex].order = cardIndex;
            newCards[cardIndex - 1].order = cardIndex - 1;
        } else if (direction === 'down' && cardIndex < cards.length - 1) {
            // Swap the cards
            [newCards[cardIndex], newCards[cardIndex + 1]] = [newCards[cardIndex + 1], newCards[cardIndex]];
            // Update order property
            newCards[cardIndex].order = cardIndex;
            newCards[cardIndex + 1].order = cardIndex + 1;
        }
        setCards(newCards);
    };

    const handleTodoEdit = (logId: string) => {
        setEditingLogId(logId);
        setShowEditModal(true);
    };

    const handleSaveEdit = async (updates: Partial<WorkLog>) => {
        if (!editingLogId) return;
        try {
            await updateWorkLog(editingLogId, updates as any);
            // Refresh all work logs
            await fetchWorkLogs('');
            setShowEditModal(false);
            setEditingLogId(null);
        } catch (error) {
            // Error is handled by snackbar in EditTodoModal
        }
    };

    const renderCard = (card: CardConfig) => {
        switch (card.type) {
            case 'todo':
                return <TodoCard key={card.id} onEdit={handleTodoEdit} workLogs={workLogs} jobTypes={jobTypes}/>;
            case 'revenue':
                return <RevenueCard key={card.id}/>;
            case 'monthlyRevenue':
                return <MonthlyRevenueCard key={card.id}/>;
            case 'overdueInvoices':
                return <OverdueInvoicesCard key={card.id}/>;
            default:
                return null;
        }
    };

    const visibleCards = cards.filter(card => card.visible).sort((a, b) => a.order - b.order);

    return (
        <SafeAreaView className="flex-1 bg-background dark:bg-background-dark" edges={['top']}>
            <ScrollView
                className="flex-1"
                contentContainerStyle={Platform.OS === 'web' ? {flexGrow: 1} : {flexGrow: 1}}
            >
                <View style={{
                    flex: 1,
                    paddingHorizontal: 16,
                    paddingVertical: 24,
                    gap: 16,
                    display: 'flex',
                    flexDirection: 'column'
                }}>
                    {/* Header */}
                    <View className="flex-row items-center justify-between mb-4">
                        <View>
                            <Text className="text-3xl font-bold text-foreground dark:text-foreground-dark">
                                Dashboard
                            </Text>
                            <Text className="text-sm text-muted-foreground dark:text-muted-foreground-dark">
                                Welcome back, {clerkUser?.firstName || 'User'}!
                            </Text>
                        </View>
                        <Pressable
                            onPress={() => setShowCardSettings(!showCardSettings)}
                            className="p-2 rounded-lg bg-primary active:opacity-80"
                        >
                            <Ionicons name="settings" size={24} color="white"/>
                        </Pressable>
                    </View>

                    {/* Card Settings */}
                    {showCardSettings && (
                        <View
                            className={`p-4 rounded-lg border gap-3 ${isDark ? 'bg-card-dark border-border-dark' : 'bg-card border-border'}`}>
                            <Text className="text-lg font-bold text-foreground dark:text-foreground-dark">
                                Customize Dashboard
                            </Text>
                            {cards.map((card, index) => (
                                <View key={card.id}
                                      className={`p-3 rounded-lg flex-row items-center justify-between ${isDark ? 'bg-background-dark' : 'bg-background'}`}>
                                    <View className="flex-1">
                                        <Text className="font-semibold text-foreground dark:text-foreground-dark">
                                            {card.type === 'todo' && "Today's To-Do"}
                                            {card.type === 'revenue' && "Revenue"}
                                            {card.type === 'monthlyRevenue' && "Monthly Revenue"}
                                            {card.type === 'overdueInvoices' && "Overdue Invoices"}
                                        </Text>
                                    </View>
                                    <View className="flex-row gap-2">
                                        <Pressable onPress={() => toggleCardVisibility(card.id)}
                                                   className={`p-2 rounded-lg ${card.visible ? 'bg-primary' : 'bg-gray-400/40'}`}>
                                            <Ionicons name={card.visible ? 'eye' : 'eye-off'} size={18}
                                                      color={card.visible ? 'white' : (isDark ? '#9ca3af' : '#6b7280')}/>
                                        </Pressable>
                                        <Pressable onPress={() => moveCard(card.id, 'up')} disabled={index === 0}
                                                   className={`p-2 rounded-lg ${index === 0 ? 'bg-gray-300/30' : 'bg-primary'}`}>
                                            <Ionicons name="chevron-up" size={18}
                                                      color={index === 0 ? (isDark ? '#6b7280' : '#9ca3af') : 'white'}/>
                                        </Pressable>
                                        <Pressable onPress={() => moveCard(card.id, 'down')}
                                                   disabled={index === cards.length - 1}
                                                   className={`p-2 rounded-lg ${index === cards.length - 1 ? 'bg-gray-300/30' : 'bg-primary'}`}>
                                            <Ionicons name="chevron-down" size={18}
                                                      color={index === cards.length - 1 ? (isDark ? '#6b7280' : '#9ca3af') : 'white'}/>
                                        </Pressable>
                                    </View>
                                </View>
                            ))}
                            <Pressable onPress={() => setShowCardSettings(false)}
                                       className="mt-2 px-4 py-2 rounded-lg bg-primary active:opacity-80">
                                <Text className="text-center text-white font-semibold">Done</Text>
                            </Pressable>
                        </View>
                    )}

                    {/* Cards Container */}
                    <View style={{
                        display: 'flex',
                        flexDirection: Platform.OS === 'web' ? 'row' : 'column',
                        flexWrap: Platform.OS === 'web' ? 'wrap' : 'nowrap',
                        gap: 16
                    }}>
                        {visibleCards.length === 0 ? (
                            <View className="items-center py-12 w-full">
                                <Text className="text-foreground dark:text-foreground-dark mb-2">No cards visible</Text>
                                <Pressable onPress={() => setShowCardSettings(true)}
                                           className="mt-4 px-4 py-2 rounded-lg bg-primary">
                                    <Text className="text-white font-semibold">Enable Cards</Text>
                                </Pressable>
                            </View>
                        ) : (
                            visibleCards.map(card => (
                                <View
                                    key={card.id}
                                    style={Platform.OS === 'web' ? {
                                        width: '49%',
                                        minWidth: 0
                                    } : {
                                        width: '100%'
                                    }}
                                >
                                    <View style={{flex: 1}}>
                                        {renderCard(card)}
                                    </View>
                                </View>
                            ))
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* Edit Todo Modal */}
            {(() => {
                const editingLog = editingLogId ? workLogs.find(log => log.id === editingLogId) : null;
                const editingJobType = editingLog
                    ? (jobTypes.find(j => j.id === editingLog.job_type_id) ?? null)
                    : null;
                return (
                    <EditTodoModal
                        visible={showEditModal}
                        workLog={editingLog || null}
                        jobType={editingJobType}
                        onClose={() => {
                            setShowEditModal(false);
                            setEditingLogId(null);
                        }}
                        onSave={handleSaveEdit}
                        loading={false}
                    />
                );
            })()}

            <Footer/>
        </SafeAreaView>
    );
}
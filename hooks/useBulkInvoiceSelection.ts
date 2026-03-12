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

import {useCallback, useState} from 'react';

interface UseBulkInvoiceSelectionReturn {
    selectedClientIds: Set<string>;
    selectedItemsByClient: Map<string, { workLogIds: Set<string>; materialIds: Set<string> }>;
    toggleClient: (clientId: string) => void;
    toggleClientWorkLog: (clientId: string, workLogId: string) => void;
    toggleClientMaterial: (clientId: string, materialId: string) => void;
    isClientSelected: (clientId: string) => boolean;
    isWorkLogSelected: (clientId: string, workLogId: string) => boolean;
    isMaterialSelected: (clientId: string, materialId: string) => boolean;
    selectAllItemsForClient: (clientId: string, workLogIds: string[], materialIds: string[]) => void;
    deselectAllItemsForClient: (clientId: string) => void;
    getSelectedWorkLogCount: (clientId: string) => number;
    getSelectedMaterialCount: (clientId: string) => number;
    selectAllClients: (clientIds: string[]) => void;
    deselectAllClients: () => void;
    reset: () => void;
}

/**
 * Custom hook for managing bulk invoice client and item selection
 * Tracks which clients are included and which items are selected per client
 */
export function useBulkInvoiceSelection(): UseBulkInvoiceSelectionReturn {
    const [selectedClientIds, setSelectedClientIds] = useState<Set<string>>(new Set());
    const [selectedItemsByClient, setSelectedItemsByClient] = useState<
        Map<string, { workLogIds: Set<string>; materialIds: Set<string> }>
    >(new Map());

    const toggleClient = useCallback((clientId: string) => {
        setSelectedClientIds((prev) => {
            const newSet = new Set(prev);
            if (newSet.has(clientId)) {
                newSet.delete(clientId);
                // Also remove this client's selected items
                setSelectedItemsByClient((itemsMap) => {
                    const newMap = new Map(itemsMap);
                    newMap.delete(clientId);
                    return newMap;
                });
            } else {
                newSet.add(clientId);
            }
            return newSet;
        });
    }, []);

    const toggleClientWorkLog = useCallback((clientId: string, workLogId: string) => {
        setSelectedItemsByClient((prev) => {
            const newMap = new Map(prev);
            const clientItems = newMap.get(clientId) || {workLogIds: new Set(), materialIds: new Set()};
            const newClientItems = {
                ...clientItems,
                workLogIds: new Set(clientItems.workLogIds),
            };

            if (newClientItems.workLogIds.has(workLogId)) {
                newClientItems.workLogIds.delete(workLogId);
            } else {
                newClientItems.workLogIds.add(workLogId);
            }

            newMap.set(clientId, newClientItems);
            return newMap;
        });
    }, []);

    const toggleClientMaterial = useCallback((clientId: string, materialId: string) => {
        setSelectedItemsByClient((prev) => {
            const newMap = new Map(prev);
            const clientItems = newMap.get(clientId) || {workLogIds: new Set(), materialIds: new Set()};
            const newClientItems = {
                ...clientItems,
                materialIds: new Set(clientItems.materialIds),
            };

            if (newClientItems.materialIds.has(materialId)) {
                newClientItems.materialIds.delete(materialId);
            } else {
                newClientItems.materialIds.add(materialId);
            }

            newMap.set(clientId, newClientItems);
            return newMap;
        });
    }, []);

    const isClientSelected = useCallback(
        (clientId: string) => selectedClientIds.has(clientId),
        [selectedClientIds]
    );

    const isWorkLogSelected = useCallback(
        (clientId: string, workLogId: string) => {
            const clientItems = selectedItemsByClient.get(clientId);
            return clientItems?.workLogIds.has(workLogId) || false;
        },
        [selectedItemsByClient]
    );

    const isMaterialSelected = useCallback(
        (clientId: string, materialId: string) => {
            const clientItems = selectedItemsByClient.get(clientId);
            return clientItems?.materialIds.has(materialId) || false;
        },
        [selectedItemsByClient]
    );

    const selectAllItemsForClient = useCallback(
        (clientId: string, workLogIds: string[], materialIds: string[]) => {
            setSelectedItemsByClient((prev) => {
                const newMap = new Map(prev);
                newMap.set(clientId, {
                    workLogIds: new Set(workLogIds),
                    materialIds: new Set(materialIds),
                });
                return newMap;
            });
        },
        []
    );

    const deselectAllItemsForClient = useCallback((clientId: string) => {
        setSelectedItemsByClient((prev) => {
            const newMap = new Map(prev);
            newMap.set(clientId, {
                workLogIds: new Set(),
                materialIds: new Set(),
            });
            return newMap;
        });
    }, []);

    const getSelectedWorkLogCount = useCallback(
        (clientId: string) => {
            return selectedItemsByClient.get(clientId)?.workLogIds.size || 0;
        },
        [selectedItemsByClient]
    );

    const getSelectedMaterialCount = useCallback(
        (clientId: string) => {
            return selectedItemsByClient.get(clientId)?.materialIds.size || 0;
        },
        [selectedItemsByClient]
    );

    const selectAllClients = useCallback((clientIds: string[]) => {
        setSelectedClientIds(new Set(clientIds));
    }, []);

    const deselectAllClients = useCallback(() => {
        setSelectedClientIds(new Set());
        setSelectedItemsByClient(new Map());
    }, []);

    const reset = useCallback(() => {
        setSelectedClientIds(new Set());
        setSelectedItemsByClient(new Map());
    }, []);

    return {
        selectedClientIds,
        selectedItemsByClient,
        toggleClient,
        toggleClientWorkLog,
        toggleClientMaterial,
        isClientSelected,
        isWorkLogSelected,
        isMaterialSelected,
        selectAllItemsForClient,
        deselectAllItemsForClient,
        getSelectedWorkLogCount,
        getSelectedMaterialCount,
        selectAllClients,
        deselectAllClients,
        reset,
    };
}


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

interface UseInvoiceSelectionReturn {
    selectedWorkLogIds: Set<string>;
    selectedMaterialIds: Set<string>;
    toggleWorkLog: (id: string) => void;
    toggleMaterial: (id: string) => void;
    selectAllWorkLogs: (ids: string[]) => void;
    selectAllMaterials: (ids: string[]) => void;
    deselectAllWorkLogs: () => void;
    deselectAllMaterials: () => void;
    isWorkLogSelected: (id: string) => boolean;
    isMaterialSelected: (id: string) => boolean;
    getSelectedWorkLogCount: () => number;
    getSelectedMaterialCount: () => number;
    reset: () => void;
}

/**
 * Custom hook for managing invoice item selection
 * Tracks which work logs and materials are included in the invoice
 */
export function useInvoiceSelection(): UseInvoiceSelectionReturn {
    const [selectedWorkLogIds, setSelectedWorkLogIds] = useState<Set<string>>(new Set());
    const [selectedMaterialIds, setSelectedMaterialIds] = useState<Set<string>>(new Set());

    const toggleWorkLog = useCallback((id: string) => {
        setSelectedWorkLogIds((prev) => {
            const newSet = new Set(prev);
            if (newSet.has(id)) {
                newSet.delete(id);
            } else {
                newSet.add(id);
            }
            return newSet;
        });
    }, []);

    const toggleMaterial = useCallback((id: string) => {
        setSelectedMaterialIds((prev) => {
            const newSet = new Set(prev);
            if (newSet.has(id)) {
                newSet.delete(id);
            } else {
                newSet.add(id);
            }
            return newSet;
        });
    }, []);

    const selectAllWorkLogs = useCallback((ids: string[]) => {
        setSelectedWorkLogIds(new Set(ids));
    }, []);

    const selectAllMaterials = useCallback((ids: string[]) => {
        setSelectedMaterialIds(new Set(ids));
    }, []);

    const deselectAllWorkLogs = useCallback(() => {
        setSelectedWorkLogIds(new Set());
    }, []);

    const deselectAllMaterials = useCallback(() => {
        setSelectedMaterialIds(new Set());
    }, []);

    const isWorkLogSelected = useCallback(
        (id: string) => selectedWorkLogIds.has(id),
        [selectedWorkLogIds]
    );

    const isMaterialSelected = useCallback(
        (id: string) => selectedMaterialIds.has(id),
        [selectedMaterialIds]
    );

    const getSelectedWorkLogCount = useCallback(
        () => selectedWorkLogIds.size,
        [selectedWorkLogIds]
    );

    const getSelectedMaterialCount = useCallback(
        () => selectedMaterialIds.size,
        [selectedMaterialIds]
    );

    const reset = useCallback(() => {
        setSelectedWorkLogIds(new Set());
        setSelectedMaterialIds(new Set());
    }, []);

    return {
        selectedWorkLogIds,
        selectedMaterialIds,
        toggleWorkLog,
        toggleMaterial,
        selectAllWorkLogs,
        selectAllMaterials,
        deselectAllWorkLogs,
        deselectAllMaterials,
        isWorkLogSelected,
        isMaterialSelected,
        getSelectedWorkLogCount,
        getSelectedMaterialCount,
        reset,
    };
}


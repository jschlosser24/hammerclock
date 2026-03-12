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

import React, {createContext, ReactNode, useCallback, useContext, useState} from 'react';
import {SnackbarMessage, SnackbarType} from '@/components/Snackbar';

interface SnackbarContextType {
    showSnackbar: (message: string, type?: SnackbarType, duration?: number) => void;
    currentMessage: SnackbarMessage | null;
    dismissSnackbar: () => void;
}

const SnackbarContext = createContext<SnackbarContextType | undefined>(undefined);

export function SnackbarProvider({children}: { children: ReactNode }) {
    const [currentMessage, setCurrentMessage] = useState<SnackbarMessage | null>(null);

    const showSnackbar = useCallback((message: string, type: SnackbarType = 'info', duration?: number) => {
        setCurrentMessage({
            id: `${Date.now()}`,
            message,
            type,
            duration,
        });
    }, []);

    const dismissSnackbar = useCallback(() => {
        setCurrentMessage(null);
    }, []);

    return (
        <SnackbarContext.Provider value={{showSnackbar, currentMessage, dismissSnackbar}}>
            {children}
        </SnackbarContext.Provider>
    );
}

export function useSnackbar() {
    const context = useContext(SnackbarContext);
    if (!context) {
        throw new Error('useSnackbar must be used within a SnackbarProvider');
    }
    return context;
}


import React, {createContext, useContext, useState, useCallback, ReactNode} from 'react';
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


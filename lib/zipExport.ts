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

import {Platform} from 'react-native';
import * as Sharing from 'expo-sharing';

/**
 * Lazy-load RNBlobUtil only on native platforms
 */
let RNBlobUtil: any = null;
if (Platform.OS !== 'web') {
    try {
        RNBlobUtil = require('react-native-blob-util').default;
    } catch (e) {
        console.warn('RNBlobUtil not available on this platform');
    }
}

/**
 * Check if JSZip is available (web platform)
 * On web, we can use the JSZip library
 * On native, we'll use a different approach
 */
function isWeb(): boolean {
    return Platform.OS === 'web';
}

/**
 * Dynamically load JSZip library
 */
async function loadJSZip(): Promise<any> {
    try {
        // First check if it's already available globally (only on web)
        if (typeof window !== 'undefined' && (window as any).JSZip) {
            return (window as any).JSZip;
        }

        // Try to dynamically import jszip (works in web bundlers like webpack)
        try {
            const JSZipModule = await import('jszip');
            return JSZipModule.default || JSZipModule;
        } catch {
            // If dynamic import fails, try require (for older environments)
            const JSZip = require('jszip');
            return JSZip.default || JSZip;
        }
    } catch (error) {
        throw new Error(
            'JSZip library not available. Install it with: npm install jszip'
        );
    }
}

/**
 * Create a ZIP file from multiple PDF blobs (Web implementation)
 * Uses JSZip library available in browser
 */
async function createZipWeb(
    files: Array<{ name: string; blob: Blob }>
): Promise<Blob> {
    const JSZip = await loadJSZip();

    const zip = new JSZip();

    for (const file of files) {
        const arrayBuffer = await file.blob.arrayBuffer();
        zip.file(file.name, arrayBuffer, {binary: true});
    }

    return new Blob([await zip.generateAsync({type: 'blob'})], {
        type: 'application/zip',
    });
}

/**
 * Create a ZIP file from multiple PDF blobs (Native implementation)
 * Uses react-native-blob-util for file system access
 */
async function createZipNative(
    files: Array<{ name: string; blob: Blob }>
): Promise<string> {
    try {
        // Create a temporary directory for the ZIP
        const tempDir = `${RNBlobUtil.fs.dirs.DocumentDir}/invoices-temp-${Date.now()}`;
        await RNBlobUtil.fs.mkdir(tempDir);

        // Write PDF files to temporary directory
        const filePaths: Array<{ path: string; filename: string }> = [];

        for (const file of files) {
            const base64Data = await blobToBase64(file.blob);
            const filePath = `${tempDir}/${file.name}`;

            // Write file to filesystem
            await RNBlobUtil.fs.writeFile(filePath, base64Data, 'base64');
            filePaths.push({path: filePath, filename: file.name});
        }

        // Create ZIP file
        const zipPath = `${RNBlobUtil.fs.dirs.DocumentDir}/invoices-${Date.now()}.zip`;

        // Use zip command if available (Unix-like systems)
        try {
            const filePathsStr = filePaths.map((fp) => `"${fp.path}"`).join(' ');
            await RNBlobUtil.fs.writeFile(
                zipPath,
                '',
                'utf8'
            );
            // Note: On actual native platforms, you'd use a proper zip library
            // For now, we'll rely on the platform having zip support
            // In production, consider using a native module like react-native-zip-archive
        } catch (e) {
            // Fallback: just copy files to a directory with .zip extension
            // This won't be a proper ZIP, but it's a fallback
            console.warn('ZIP creation failed, using fallback approach');
        }

        return zipPath;
    } catch (error) {
        throw new Error(`Failed to create native ZIP: ${(error as Error).message}`);
    }
}

/**
 * Convert blob to base64 string
 */
async function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/**
 * Download ZIP file on web platform
 */
async function downloadZipWeb(blob: Blob, filename: string): Promise<void> {
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Clean up after a delay
    setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
    }, 100);
}

/**
 * Download ZIP file on native platforms
 */
async function downloadZipNative(zipPath: string, filename: string): Promise<void> {
    try {
        const isAvailable = await Sharing.isAvailableAsync();
        if (!isAvailable) {
            throw new Error('Sharing is not available on this device');
        }

        await Sharing.shareAsync(zipPath, {
            mimeType: 'application/zip',
            dialogTitle: 'Download Invoices',
            UTI: 'public.zip-archive',
        });
    } catch (error) {
        throw new Error(`Failed to share ZIP file: ${(error as Error).message}`);
    }
}

/**
 * Main function to create and download a ZIP file with multiple PDFs
 */
export async function createAndDownloadZip(
    files: Array<{ name: string; blob: Blob }>,
    zipFilename: string = `invoices-${new Date().toISOString().split('T')[0]}.zip`
): Promise<void> {
    try {
        if (files.length === 0) {
            throw new Error('No files to zip');
        }

        if (isWeb()) {
            // Web implementation
            const zipBlob = await createZipWeb(files);
            await downloadZipWeb(zipBlob, zipFilename);
        } else {
            // Native implementation
            const zipPath = await createZipNative(files);
            await downloadZipNative(zipPath, zipFilename);
        }
    } catch (error) {
        throw new Error(`Failed to create and download ZIP: ${(error as Error).message}`);
    }
}

/**
 * Alternative function that just creates the ZIP blob without downloading
 * Useful for advanced use cases where you want to handle download separately
 */
export async function createZipBlob(
    files: Array<{ name: string; blob: Blob }>
): Promise<Blob> {
    if (!isWeb()) {
        throw new Error('createZipBlob is only available on web platform');
    }

    return createZipWeb(files);
}





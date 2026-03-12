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
import * as ImagePicker from 'expo-image-picker';

/**
 * Request permission to access image library
 */
export async function requestImageLibraryPermission(): Promise<boolean> {
    try {
        const {status} = await ImagePicker.requestMediaLibraryPermissionsAsync();
        return status === 'granted';
    } catch (error) {
        console.error('Error requesting image library permission:', error);
        return false;
    }
}

/**
 * Pick an image from device library
 */
export async function pickImage(): Promise<ImagePicker.ImagePickerAsset | null> {
    try {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets.length > 0) {
            return result.assets[0];
        }
        return null;
    } catch (error) {
        console.error('Error picking image:', error);
        return null;
    }
}

/**
 * Upload logo to Supabase storage and return the public URL
 */
export async function uploadLogoToSupabase(
    imageUri: string,
    userId: string,
    supabaseClient: any
): Promise<string> {
    try {
        let fileData: Uint8Array;

        if (Platform.OS === 'web') {
            // On web, fetch the image and convert to blob
            const response = await fetch(imageUri);
            const blob = await response.blob();
            fileData = new Uint8Array(await blob.arrayBuffer());
        } else {
            // On native platforms, use expo-file-system
            const FileSystem = require('expo-file-system/legacy');
            const fileContent = await FileSystem.readAsStringAsync(imageUri, {
                encoding: 'base64',
            });

            // Convert base64 to Uint8Array
            const binaryString = atob(fileContent);
            fileData = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                fileData[i] = binaryString.charCodeAt(i);
            }
        }

        // Create filename with user ID folder structure for RLS policies
        // Path format: userId/logo_timestamp.jpg
        const filename = `logo_${Date.now()}.jpg`;
        const filepath = `${userId}/${filename}`;

        // Upload to Supabase storage
        const {data, error} = await supabaseClient.storage
            .from('user-logos')
            .upload(filepath, fileData, {
                contentType: 'image/jpeg',
                upsert: true,
            });

        if (error) {
            throw new Error(`Upload failed: ${error.message}`);
        }

        // Get public URL
        const {data: publicData} = supabaseClient.storage
            .from('user-logos')
            .getPublicUrl(filepath);

        if (!publicData || !publicData.publicUrl) {
            throw new Error('Failed to get public URL');
        }

        return publicData.publicUrl;
    } catch (error) {
        console.error('Error uploading logo:', error);
        throw error;
    }
}

/**
 * Delete old logo from Supabase storage
 */
export async function deleteOldLogo(logoUrl: string, supabaseClient: any): Promise<void> {
    try {
        if (!logoUrl) return;

        // Extract the file path from the URL
        // URL format: https://...storage.../object/public/user-logos/userId/logo_timestamp.jpg
        const urlParts = logoUrl.split('/user-logos/');
        if (urlParts.length < 2) return;

        const filepath = urlParts[1]; // Get userId/logo_timestamp.jpg

        await supabaseClient.storage.from('user-logos').remove([filepath]);
    } catch (error) {
        console.error('Error deleting old logo:', error);
        // Don't throw - this is not critical
    }
}



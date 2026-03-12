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

-- Create storage bucket for user logos (if it doesn't exist)
INSERT INTO storage.buckets (id, name, public)
VALUES ('user-logos', 'user-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload to the bucket
CREATE POLICY "Authenticated users can upload logos"
    ON storage.objects
    FOR INSERT
    WITH CHECK (
    bucket_id = 'user-logos'
        AND auth.role() = 'authenticated'
    );

-- Allow authenticated users to update logos
CREATE POLICY "Authenticated users can update logos"
    ON storage.objects
    FOR UPDATE
    USING (
    bucket_id = 'user-logos'
        AND auth.role() = 'authenticated'
    )
    WITH CHECK (
    bucket_id = 'user-logos'
        AND auth.role() = 'authenticated'
    );

-- Allow authenticated users to delete logos
CREATE POLICY "Authenticated users can delete logos"
    ON storage.objects
    FOR DELETE
    USING (
    bucket_id = 'user-logos'
        AND auth.role() = 'authenticated'
    );

-- Allow public read access to all logos
CREATE POLICY "Public can read user logos"
    ON storage.objects
    FOR SELECT
    USING (bucket_id = 'user-logos');


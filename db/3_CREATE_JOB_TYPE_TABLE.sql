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

-- Create job_type table in Supabase
CREATE TABLE public.job_type
(
    id            UUID PRIMARY KEY         DEFAULT gen_random_uuid(),
    clerk_id      TEXT           NOT NULL,
    name          TEXT           NOT NULL,
    default_price DECIMAL(10, 2) NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create an index on clerk_id for faster lookups
CREATE INDEX idx_job_type_clerk_id ON public.job_type (clerk_id);

-- Enable RLS (Row Level Security)
ALTER TABLE public.job_type
    ENABLE ROW LEVEL SECURITY;

-- Allow users to INSERT their own job types
CREATE POLICY "Users can insert own job types" ON public.job_type
    FOR INSERT
    WITH CHECK (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to SELECT their own job types
CREATE POLICY "Users can view own job types" ON public.job_type
    FOR SELECT
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to UPDATE their own job types
CREATE POLICY "Users can update own job types" ON public.job_type
    FOR UPDATE
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to DELETE their own job types
CREATE POLICY "Users can delete own job types" ON public.job_type
    FOR DELETE
    USING (auth.jwt() ->> 'sub' = clerk_id);


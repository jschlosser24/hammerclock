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

-- Create users table in Supabase
-- Note: Using "user" with quotes because 'user' is a reserved keyword in PostgreSQL
CREATE TABLE public."user"
(
    id         UUID PRIMARY KEY         DEFAULT gen_random_uuid(),
    clerk_id   TEXT UNIQUE NOT NULL,
    email      TEXT        NOT NULL,
    phone      TEXT,
    first_name TEXT,
    last_name  TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create an index on clerk_id for faster lookups
CREATE INDEX idx_users_clerk_id ON public."user" (clerk_id);

-- Create an index on email for faster lookups
CREATE INDEX idx_users_email ON public."user" (email);

-- Enable RLS (Row Level Security)
ALTER TABLE public."user"
    ENABLE ROW LEVEL SECURITY;

-- Allow users to INSERT their own user record
CREATE POLICY "Users can insert own data" ON public."user"
    FOR INSERT
    WITH CHECK (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to SELECT their own data
CREATE POLICY "Users can view own data" ON public."user"
    FOR SELECT
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to UPDATE their own data
CREATE POLICY "Users can update own data" ON public."user"
    FOR UPDATE
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Allow users to DELETE their own data (optional, you may want to disable this)
CREATE POLICY "Users can delete own data" ON public."user"
    FOR DELETE
    USING (auth.jwt() ->> 'sub' = clerk_id);


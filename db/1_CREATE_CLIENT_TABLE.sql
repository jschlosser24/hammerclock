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

-- Create a client table
CREATE TABLE client
(
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clerk_id      TEXT NOT NULL, -- Clerk user ID
    first_name    TEXT NOT NULL,
    last_name     TEXT NOT NULL,
    first_street  TEXT,
    second_street TEXT,
    city          TEXT,
    state         TEXT,
    zip           TEXT,
    phone         TEXT,
    email         TEXT,
    alt_email     TEXT,
    created_at    TIMESTAMPTZ      DEFAULT NOW(),
    updated_at    TIMESTAMPTZ      DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE client
    ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own clients
CREATE POLICY "Users can view own clients"
    ON client
    FOR SELECT
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Policy: Users can insert their own clients
CREATE POLICY "Users can insert own clients"
    ON client
    FOR INSERT
    WITH CHECK (auth.jwt() ->> 'sub' = clerk_id);

-- Policy: Users can update their own clients
CREATE POLICY "Users can update own clients"
    ON client
    FOR UPDATE
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- Policy: Users can delete their own clients
CREATE POLICY "Users can delete own clients"
    ON client
    FOR DELETE
    USING (auth.jwt() ->> 'sub' = clerk_id);
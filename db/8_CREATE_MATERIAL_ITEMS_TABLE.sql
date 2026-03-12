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

-- Create material_items table for tracking materials billed to clients
CREATE TABLE IF NOT EXISTS material_items
(
    id         UUID PRIMARY KEY                  DEFAULT gen_random_uuid(),
    client_id  UUID                     NOT NULL REFERENCES client (id) ON DELETE CASCADE,
    item_name  VARCHAR(255)             NOT NULL,
    unit_price DECIMAL(10, 2)           NOT NULL CHECK (unit_price >= 0),
    quantity   DECIMAL(10, 2)           NOT NULL CHECK (quantity >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create index on client_id for faster queries
CREATE INDEX IF NOT EXISTS idx_material_items_client_id ON material_items (client_id);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS idx_material_items_created_at ON material_items (created_at);

-- Enable Row Level Security
ALTER TABLE material_items
    ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view material items for their clients only
CREATE POLICY material_items_select_policy ON material_items
    FOR SELECT
    USING (
    client_id IN (SELECT id
                  FROM client
                  WHERE clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can insert material items for their clients only
CREATE POLICY material_items_insert_policy ON material_items
    FOR INSERT
    WITH CHECK (
    client_id IN (SELECT id
                  FROM client
                  WHERE clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can update material items for their clients only
CREATE POLICY material_items_update_policy ON material_items
    FOR UPDATE
    USING (
    client_id IN (SELECT id
                  FROM client
                  WHERE clerk_id = auth.jwt() ->> 'sub')
    )
    WITH CHECK (
    client_id IN (SELECT id
                  FROM client
                  WHERE clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can delete material items for their clients only
CREATE POLICY material_items_delete_policy ON material_items
    FOR DELETE
    USING (
    client_id IN (SELECT id
                  FROM client
                  WHERE clerk_id = auth.jwt() ->> 'sub')
    );


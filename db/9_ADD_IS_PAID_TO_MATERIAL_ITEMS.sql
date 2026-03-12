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

-- Add is_paid column to material_items table
ALTER TABLE material_items
    ADD COLUMN is_paid BOOLEAN DEFAULT FALSE NOT NULL;

-- Create index on is_paid for faster filtering
CREATE INDEX IF NOT EXISTS idx_material_items_is_paid ON material_items (is_paid);


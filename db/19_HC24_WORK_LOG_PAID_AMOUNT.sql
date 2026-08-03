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

-- HC-24: Add paid_amount column to work_log table to track deposits and partial payments
ALTER TABLE work_log
    ADD COLUMN IF NOT EXISTS paid_amount DECIMAL(10, 2);

-- Create index for faster lookups on partial payment queries
CREATE INDEX IF NOT EXISTS idx_work_log_paid_amount ON work_log (paid_amount);

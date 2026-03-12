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

-- Add payment_type column to client_job_type table for overriding payment type per client/job type combo
ALTER TABLE client_job_type
    ADD COLUMN payment_type TEXT DEFAULT NULL CHECK (payment_type IS NULL OR payment_type IN ('hourly', 'one-time'));


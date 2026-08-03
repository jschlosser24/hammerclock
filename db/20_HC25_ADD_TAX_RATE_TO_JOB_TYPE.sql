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

-- Add nullable tax_rate column to job_type for default tax configuration
ALTER TABLE job_type
    ADD COLUMN tax_rate DECIMAL(5, 2) DEFAULT NULL;

-- Add nullable tax_rate column to client_job_type for client-specific tax overrides
ALTER TABLE client_job_type
    ADD COLUMN tax_rate DECIMAL(5, 2) DEFAULT NULL;
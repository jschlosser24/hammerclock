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

-- Add company logo URL to user table
ALTER TABLE public."user"
    ADD COLUMN company_logo_url TEXT;

-- Create index for logo lookups
CREATE INDEX IF NOT EXISTS idx_user_company_logo_url ON public."user" (company_logo_url);


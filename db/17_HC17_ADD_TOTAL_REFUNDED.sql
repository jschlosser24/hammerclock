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

-- Track cumulative refunds issued against an invoice.
-- Keeping payment_status = 'succeeded' when partially refunded;
-- only the UI uses total_refunded > 0 to indicate a refund was issued.
ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS total_refunded DECIMAL(12, 2) NOT NULL DEFAULT 0;

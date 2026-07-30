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

-- HC-22: Invoice Status Lifecycle (Draft → Sent → Paid → Overdue)

-- 1. Expand the invoice status CHECK constraint to include 'draft'
ALTER TABLE invoices DROP CONSTRAINT check_invoice_status;
ALTER TABLE invoices
    ADD CONSTRAINT check_invoice_status CHECK (status IN ('draft', 'sent', 'paid', 'overdue'));

-- 2. Add is_paid flag to work_log so individual work entries can be marked paid
--    when an invoice transitions to 'paid'.
ALTER TABLE work_log
    ADD COLUMN IF NOT EXISTS is_paid BOOLEAN NOT NULL DEFAULT false;

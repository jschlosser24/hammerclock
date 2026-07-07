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

-- Create invoices table for tracking generated invoice history
CREATE TABLE invoices
(
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id      UUID           NOT NULL,
    clerk_id       TEXT           NOT NULL,
    invoice_number TEXT           NOT NULL,
    invoice_date   DATE           NOT NULL,
    due_date       DATE           NOT NULL,
    total          DECIMAL(12, 2) NOT NULL,
    status         TEXT           NOT NULL DEFAULT 'sent',
    pdf_url        TEXT,
    payload        JSONB,
    created_at     TIMESTAMPTZ             DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_client FOREIGN KEY (client_id) REFERENCES client (id) ON DELETE CASCADE,
    CONSTRAINT check_invoice_status CHECK (status IN ('sent', 'paid', 'overdue'))
);

CREATE INDEX idx_invoices_clerk_id ON invoices (clerk_id);
CREATE INDEX idx_invoices_client_id ON invoices (client_id);
CREATE INDEX idx_invoices_invoice_date ON invoices (invoice_date);

ALTER TABLE invoices
    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own invoices"
    ON invoices
    FOR SELECT
    USING (clerk_id = auth.jwt() ->> 'sub');

CREATE POLICY "Users can insert own invoices"
    ON invoices
    FOR INSERT
    WITH CHECK (clerk_id = auth.jwt() ->> 'sub');

CREATE POLICY "Users can update own invoices"
    ON invoices
    FOR UPDATE
    USING (clerk_id = auth.jwt() ->> 'sub')
    WITH CHECK (clerk_id = auth.jwt() ->> 'sub');

CREATE POLICY "Users can delete own invoices"
    ON invoices
    FOR DELETE
    USING (clerk_id = auth.jwt() ->> 'sub');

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

-- Allow 'refunded' as a payment_status on invoices
ALTER TABLE public.invoices
    DROP CONSTRAINT IF EXISTS check_invoice_payment_status;

ALTER TABLE public.invoices
    ADD CONSTRAINT check_invoice_payment_status
        CHECK (payment_status IN ('unpaid', 'pending', 'succeeded', 'failed', 'refunded'));

-- Allow 'refunded' as a status on payments
ALTER TABLE public.payments
    DROP CONSTRAINT IF EXISTS check_payment_status;

ALTER TABLE public.payments
    ADD CONSTRAINT check_payment_status
        CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded'));

-- Refunds table
CREATE TABLE IF NOT EXISTS public.refunds
(
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id        UUID           NOT NULL,
    clerk_id          TEXT           NOT NULL,
    amount            DECIMAL(12, 2) NOT NULL,
    currency          TEXT           NOT NULL DEFAULT 'usd',
    stripe_refund_id  TEXT,
    reason            TEXT,
    created_at        TIMESTAMPTZ             DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_refund_invoice FOREIGN KEY (invoice_id) REFERENCES public.invoices (id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_refunds_invoice_id ON public.refunds (invoice_id);
CREATE INDEX IF NOT EXISTS idx_refunds_clerk_id ON public.refunds (clerk_id);

ALTER TABLE public.refunds
    ENABLE ROW LEVEL SECURITY;

DO $$
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'refunds' AND policyname = 'Users can view own refunds') THEN
            CREATE POLICY "Users can view own refunds" ON public.refunds FOR SELECT USING (clerk_id = auth.jwt() ->> 'sub');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'refunds' AND policyname = 'Users can insert own refunds') THEN
            CREATE POLICY "Users can insert own refunds" ON public.refunds FOR INSERT WITH CHECK (clerk_id = auth.jwt() ->> 'sub');
        END IF;
    END
$$;

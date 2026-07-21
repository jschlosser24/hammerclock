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

ALTER TABLE public.invoices
    ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid', 'pending', 'succeeded', 'failed')),
    ADD COLUMN IF NOT EXISTS stripe_payment_link TEXT;

CREATE TABLE IF NOT EXISTS public.payments
(
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id               UUID           NOT NULL,
    clerk_id                 TEXT           NOT NULL,
    amount                   DECIMAL(12, 2) NOT NULL,
    currency                 TEXT           NOT NULL DEFAULT 'usd',
    status                   TEXT           NOT NULL DEFAULT 'pending',
    stripe_payment_intent_id TEXT,
    stripe_payment_link      TEXT,
    payment_method           TEXT,
    paid_at                  TIMESTAMPTZ,
    created_at               TIMESTAMPTZ             DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_invoice FOREIGN KEY (invoice_id) REFERENCES public.invoices (id) ON DELETE CASCADE,
    CONSTRAINT check_payment_status CHECK (status IN ('pending', 'succeeded', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON public.payments (invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_clerk_id ON public.payments (clerk_id);

ALTER TABLE public.payments
    ENABLE ROW LEVEL SECURITY;

DO
$$
    BEGIN
        IF NOT EXISTS (SELECT 1
                       FROM pg_policies
                       WHERE schemaname = 'public'
                         AND tablename = 'payments'
                         AND policyname = 'Users can view own payments') THEN
            CREATE POLICY "Users can view own payments"
                ON public.payments
                FOR SELECT
                USING (clerk_id = auth.jwt() ->> 'sub');
        END IF;

        IF NOT EXISTS (SELECT 1
                       FROM pg_policies
                       WHERE schemaname = 'public'
                         AND tablename = 'payments'
                         AND policyname = 'Users can insert own payments') THEN
            CREATE POLICY "Users can insert own payments"
                ON public.payments
                FOR INSERT
                WITH CHECK (clerk_id = auth.jwt() ->> 'sub');
        END IF;

        IF NOT EXISTS (SELECT 1
                       FROM pg_policies
                       WHERE schemaname = 'public'
                         AND tablename = 'payments'
                         AND policyname = 'Users can update own payments') THEN
            CREATE POLICY "Users can update own payments"
                ON public.payments
                FOR UPDATE
                USING (clerk_id = auth.jwt() ->> 'sub')
                WITH CHECK (clerk_id = auth.jwt() ->> 'sub');
        END IF;

        IF NOT EXISTS (SELECT 1
                       FROM pg_policies
                       WHERE schemaname = 'public'
                         AND tablename = 'payments'
                         AND policyname = 'Users can delete own payments') THEN
            CREATE POLICY "Users can delete own payments"
                ON public.payments
                FOR DELETE
                USING (clerk_id = auth.jwt() ->> 'sub');
        END IF;
    END
$$;

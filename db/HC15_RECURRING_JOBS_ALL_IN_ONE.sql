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

-- HC-15 all-in-one SQL setup script.
-- Safe to run on a fresh DB or a partially migrated DB.

CREATE TABLE IF NOT EXISTS public.recurring_jobs
(
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id          UUID    NOT NULL,
    clerk_id           TEXT    NOT NULL,
    job_type_id        UUID    NOT NULL,
    recurrence_pattern TEXT    NOT NULL CHECK (recurrence_pattern IN ('daily', 'weekly', 'bi-weekly', 'monthly')),
    start_date         DATE    NOT NULL,
    end_date           DATE,
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    notes              TEXT,
    price              DECIMAL(10, 2),
    created_at         TIMESTAMPTZ      DEFAULT CURRENT_TIMESTAMP,
    updated_at         TIMESTAMPTZ      DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_client FOREIGN KEY (client_id) REFERENCES client (id) ON DELETE CASCADE,
    CONSTRAINT fk_job_type FOREIGN KEY (job_type_id) REFERENCES job_type (id) ON DELETE CASCADE
);

ALTER TABLE public.recurring_jobs
    ADD COLUMN IF NOT EXISTS price DECIMAL(10, 2);

CREATE INDEX IF NOT EXISTS idx_recurring_jobs_client_id ON public.recurring_jobs (client_id);
CREATE INDEX IF NOT EXISTS idx_recurring_jobs_clerk_id ON public.recurring_jobs (clerk_id);

ALTER TABLE public.recurring_jobs
    ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'recurring_jobs' AND policyname = 'Users can view own recurring jobs'
    ) THEN
        CREATE POLICY "Users can view own recurring jobs"
            ON public.recurring_jobs
            FOR SELECT
            USING (clerk_id = auth.jwt() ->> 'sub');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'recurring_jobs' AND policyname = 'Users can insert own recurring jobs'
    ) THEN
        CREATE POLICY "Users can insert own recurring jobs"
            ON public.recurring_jobs
            FOR INSERT
            WITH CHECK (clerk_id = auth.jwt() ->> 'sub');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'recurring_jobs' AND policyname = 'Users can update own recurring jobs'
    ) THEN
        CREATE POLICY "Users can update own recurring jobs"
            ON public.recurring_jobs
            FOR UPDATE
            USING (clerk_id = auth.jwt() ->> 'sub')
            WITH CHECK (clerk_id = auth.jwt() ->> 'sub');
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'recurring_jobs' AND policyname = 'Users can delete own recurring jobs'
    ) THEN
        CREATE POLICY "Users can delete own recurring jobs"
            ON public.recurring_jobs
            FOR DELETE
            USING (clerk_id = auth.jwt() ->> 'sub');
    END IF;
END
$$;

ALTER TABLE public.work_log
    ADD COLUMN IF NOT EXISTS recurring_job_id UUID REFERENCES public.recurring_jobs (id) ON DELETE SET NULL;

ALTER TABLE public.work_log
    ADD COLUMN IF NOT EXISTS price DECIMAL(10, 2);

CREATE INDEX IF NOT EXISTS idx_work_log_recurring_job_id ON public.work_log (recurring_job_id);

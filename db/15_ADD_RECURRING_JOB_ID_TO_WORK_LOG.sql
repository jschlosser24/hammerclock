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

ALTER TABLE public.work_log
    ADD COLUMN recurring_job_id UUID REFERENCES public.recurring_jobs (id) ON DELETE SET NULL;

CREATE INDEX idx_work_log_recurring_job_id ON public.work_log (recurring_job_id);

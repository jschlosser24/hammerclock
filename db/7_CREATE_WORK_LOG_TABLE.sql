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

-- Create work tracking table
CREATE TABLE work_log
(
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id    UUID NOT NULL,
    job_type_id  UUID NOT NULL,
    work_date    DATE NOT NULL,
    hours        DECIMAL(10, 2),
    is_completed BOOLEAN          DEFAULT FALSE,
    notes        TEXT,
    created_at   TIMESTAMPTZ      DEFAULT CURRENT_TIMESTAMP,
    updated_at   TIMESTAMPTZ      DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_client FOREIGN KEY (client_id) REFERENCES client (id) ON DELETE CASCADE,
    CONSTRAINT fk_job_type FOREIGN KEY (job_type_id) REFERENCES job_type (id) ON DELETE CASCADE,
    CONSTRAINT check_hours_positive CHECK (hours IS NULL OR hours > 0)
);

-- Create an index on client_id and work_date for faster lookups
CREATE INDEX idx_work_log_client_date ON work_log (client_id, work_date);
CREATE INDEX idx_work_log_job_type ON work_log (job_type_id);

-- Enable RLS (Row Level Security)
ALTER TABLE work_log
    ENABLE ROW LEVEL SECURITY;

-- Allow users to view work logs for their own clients
CREATE POLICY "Users can view work logs for own clients"
    ON work_log
    FOR SELECT
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = work_log.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Allow users to insert work logs for their own clients
CREATE POLICY "Users can insert work logs for own clients"
    ON work_log
    FOR INSERT
    WITH CHECK (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_id
              AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Allow users to update work logs for their own clients
CREATE POLICY "Users can update work logs for own clients"
    ON work_log
    FOR UPDATE
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = work_log.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
    )
    WITH CHECK (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_id
              AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Allow users to delete work logs for their own clients
CREATE POLICY "Users can delete work logs for own clients"
    ON work_log
    FOR DELETE
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = work_log.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
    );


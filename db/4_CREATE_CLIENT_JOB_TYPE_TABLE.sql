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

-- Create client_job_type table for client-specific job type overrides
CREATE TABLE client_job_type
(
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id   UUID NOT NULL,
    job_type_id UUID NOT NULL,
    price       TEXT NOT NULL, -- Override price for this client/job type combo
    created_at  TIMESTAMPTZ      DEFAULT NOW(),
    updated_at  TIMESTAMPTZ      DEFAULT NOW(),
    CONSTRAINT fk_client FOREIGN KEY (client_id) REFERENCES client (id) ON DELETE CASCADE,
    CONSTRAINT fk_job_type FOREIGN KEY (job_type_id) REFERENCES job_type (id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE client_job_type
    ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see overrides for their own clients and job types
CREATE POLICY "Users can view own client job type overrides"
    ON client_job_type
    FOR SELECT
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_job_type.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
        AND EXISTS (SELECT 1
                    FROM job_type
                    WHERE id = client_job_type.job_type_id
                      AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can insert overrides for their own clients and job types
CREATE POLICY "Users can insert own client job type overrides"
    ON client_job_type
    FOR INSERT
    WITH CHECK (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_id
              AND clerk_id = auth.jwt() ->> 'sub')
        AND EXISTS (SELECT 1
                    FROM job_type
                    WHERE id = job_type_id
                      AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can update overrides for their own clients and job types
CREATE POLICY "Users can update own client job type overrides"
    ON client_job_type
    FOR UPDATE
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_job_type.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
        AND EXISTS (SELECT 1
                    FROM job_type
                    WHERE id = client_job_type.job_type_id
                      AND clerk_id = auth.jwt() ->> 'sub')
    )
    WITH CHECK (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_id
              AND clerk_id = auth.jwt() ->> 'sub')
        AND EXISTS (SELECT 1
                    FROM job_type
                    WHERE id = job_type_id
                      AND clerk_id = auth.jwt() ->> 'sub')
    );

-- Policy: Users can delete overrides for their own clients and job types
CREATE POLICY "Users can delete own client job type overrides"
    ON client_job_type
    FOR DELETE
    USING (
    EXISTS (SELECT 1
            FROM client
            WHERE id = client_job_type.client_id
              AND clerk_id = auth.jwt() ->> 'sub')
        AND EXISTS (SELECT 1
                    FROM job_type
                    WHERE id = client_job_type.job_type_id
                      AND clerk_id = auth.jwt() ->> 'sub')
    );




-- Add payment_type column to client_job_type table for overriding payment type per client/job type combo
ALTER TABLE client_job_type
    ADD COLUMN payment_type TEXT DEFAULT NULL CHECK (payment_type IS NULL OR payment_type IN ('hourly', 'one-time'));


-- Add payment_type column to job_type table
ALTER TABLE job_type
    ADD COLUMN payment_type TEXT DEFAULT 'one-time' CHECK (payment_type IN ('hourly', 'one-time'));

-- Update RLS policy if needed (existing policies should still work)


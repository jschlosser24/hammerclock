-- Add company logo URL to user table
ALTER TABLE public."user"
    ADD COLUMN company_logo_url TEXT;

-- Create index for logo lookups
CREATE INDEX IF NOT EXISTS idx_user_company_logo_url ON public."user" (company_logo_url);


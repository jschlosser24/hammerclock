-- Add paid_amount column to material_items table to track specific payment amounts
ALTER TABLE material_items
    ADD COLUMN IF NOT EXISTS paid_amount DECIMAL(10, 2);

-- Backfill paid_amount with unit_price * quantity where is_paid is true
UPDATE material_items
SET paid_amount = unit_price * quantity
WHERE is_paid = TRUE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_material_items_paid_amount ON material_items (paid_amount);


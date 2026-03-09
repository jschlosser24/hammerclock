-- Add is_paid column to material_items table
ALTER TABLE material_items
    ADD COLUMN is_paid BOOLEAN DEFAULT FALSE NOT NULL;

-- Create index on is_paid for faster filtering
CREATE INDEX IF NOT EXISTS idx_material_items_is_paid ON material_items (is_paid);


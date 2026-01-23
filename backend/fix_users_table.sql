-- Run this in Supabase SQL Editor to add missing columns
-- This fixes the mismatch between the SQLAlchemy model and existing Supabase table

-- Add dynamic_roles column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'dynamic_roles') THEN
        ALTER TABLE users ADD COLUMN dynamic_roles JSONB DEFAULT '[]'::jsonb;
    END IF;
END $$;

-- Add updated_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'updated_at') THEN
        ALTER TABLE users ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- Add phone column if it doesn't exist (optional)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'phone') THEN
        ALTER TABLE users ADD COLUMN phone VARCHAR(50);
    END IF;
END $$;

-- Success message
DO $$
BEGIN
    RAISE NOTICE 'Missing columns added to users table';
END $$;

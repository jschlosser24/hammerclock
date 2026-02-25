# Clerk + Supabase Integration Guide

This app uses Clerk for authentication and Supabase for the database. Here's how they work together:

## Architecture

1. **Clerk** handles user authentication (sign-up, sign-in, sessions)
2. **Clerk JWT tokens** are passed to Supabase via the Authorization header
3. **Supabase RLS (Row Level Security)** uses the Clerk user ID from the JWT to enforce access control

## Setup Instructions

### 1. Configure Clerk

1. Go to your [Clerk Dashboard](https://dashboard.clerk.com)
2. Navigate to **JWT Templates** → Create new template → Select **Supabase**
3. Name it `supabase`
4. Copy your Clerk publishable key to `.env`:
   ```
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
   ```

### 2. Configure Supabase

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Create a new project (or use existing)
3. Go to **Project Settings** → **API**
4. Copy these values to `.env`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```

### 3. Connect Clerk to Supabase

1. In Clerk Dashboard, go to **JWT Templates** → **Supabase** template
2. Copy the **JWKS Endpoint URL** (looks like: `https://xxx.clerk.accounts.dev/.well-known/jwks.json`)
3. In Supabase Dashboard, go to **Project Settings** → **JWT Keys**
4. Click **Add JWKS URL** (or **Add key / Add JWT provider**)
5. Paste the Clerk JWKS URL
6. Click **Save**

> Note: The **Sign in / Providers / Third-party auth** page is only for OAuth providers (Google, GitHub, etc.).
> Clerk JWT integration uses **Project Settings → JWT Keys**.

### 4. Set up Row Level Security (RLS)

In Supabase SQL Editor, create tables with RLS policies that use Clerk user IDs:

```sql
-- Create a clients table
CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id TEXT NOT NULL, -- Clerk user ID
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    first_street TEXT,
    second_street TEXT,
    city TEXT,
    state TEXT,
    zip TEXT,
    phone TEXT,
    email TEXT,
    alt_email TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only see their own clients
CREATE POLICY "Users can view own clients"
    ON clients
    FOR SELECT
    USING (auth.jwt() ->> 'sub' = user_id);

-- Policy: Users can insert their own clients
CREATE POLICY "Users can insert own clients"
    ON clients
    FOR INSERT
    WITH CHECK (auth.jwt() ->> 'sub' = user_id);

-- Policy: Users can update their own clients
CREATE POLICY "Users can update own clients"
    ON clients
    FOR UPDATE
    USING (auth.jwt() ->> 'sub' = user_id);

-- Policy: Users can delete their own clients
CREATE POLICY "Users can delete own clients"
    ON clients
    FOR DELETE
    USING (auth.jwt() ->> 'sub' = user_id);
```

**Key Point:** `auth.jwt() ->> 'sub'` extracts the Clerk user ID from the JWT token.

## Usage in Your App

### Option 1: Using the Hook (Recommended)

```tsx
import { useSupabaseClient } from '@/lib/useSupabaseClient';

function MyComponent() {
    const supabase = useSupabaseClient();
    
    const fetchData = async () => {
        // Clerk JWT is automatically included!
        const { data, error } = await supabase
            .from('clients')
            .select('*');
            
        if (error) console.error(error);
        return data;
    };
    
    // ... rest of component
}
```

### Option 2: Direct Import (Also Works)

```tsx
import { supabase } from '@/lib/supabase';
import { useAuth } from '@clerk/clerk-expo';

function MyComponent() {
    const { getToken } = useAuth();
    
    const fetchData = async () => {
        // Get Clerk token and set it
        const token = await getToken({ template: 'supabase' });
        await supabase.auth.setSession({
            access_token: token!,
            refresh_token: '',
        });
        
        // Now make your query
        const { data, error } = await supabase
            .from('clients')
            .select('*');
            
        return data;
    };
}
```

### Option 3: Automatic Sync (Already Enabled)

The `SupabaseAuthSync` component in `app/_layout.tsx` automatically syncs Clerk auth state with Supabase. This means you can just use `supabase` directly in most cases after the user signs in.

## How It Works

1. User signs in with Clerk
2. `SupabaseAuthSync` detects the sign-in
3. It fetches a Clerk JWT token with the `supabase` template
4. This token is set as Supabase's access token
5. All Supabase queries now include the Clerk user info
6. Supabase RLS policies can read `auth.jwt()` to enforce permissions

## Important Notes

- ✅ **Always enable RLS** on your Supabase tables
- ✅ **Use `auth.jwt() ->> 'sub'`** to get the Clerk user ID in RLS policies
- ✅ **Store Clerk user ID** in your tables as `user_id TEXT` (not UUID)
- ⚠️ **Never expose your Supabase service role key** - only use anon key in the app
- ⚠️ **Test your RLS policies** to ensure users can't access others' data

## Troubleshooting

### "JWT expired" errors
- Make sure your Clerk JWT template is configured correctly
- Check that the JWKS URL is set in **Project Settings → JWT Keys**

### "Row level security violation" errors
- Verify your RLS policies are correct
- Check that `auth.jwt() ->> 'sub'` matches your `user_id` column
- Ensure you're signed in with Clerk before making Supabase queries

### No data returned
- Check that your `user_id` column contains the Clerk user ID
- Verify RLS policies with `SELECT` permission exist
- Test with RLS temporarily disabled to isolate the issue

## Example: Creating a Client

```tsx
import { supabase } from '@/lib/supabase';
import { useAuth } from '@clerk/clerk-expo';

function CreateClient() {
    const { userId } = useAuth();
    
    const createClient = async (name: string, email: string) => {
        const { data, error } = await supabase
            .from('clients')
            .insert({
                user_id: userId, // Clerk user ID
                name,
                email,
            })
            .select()
            .single();
            
        if (error) {
            console.error('Error creating client:', error);
            return null;
        }
        
        return data;
    };
    
    // ... rest of component
}
```

## Resources

- [Clerk Documentation](https://clerk.com/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Clerk + Supabase Guide](https://clerk.com/docs/integrations/databases/supabase)


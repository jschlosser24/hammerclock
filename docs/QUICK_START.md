# Quick Start: Using Supabase with Clerk Auth

## ✅ Already Configured

The integration is already set up! Here's what's been done:

1. ✅ Supabase client configured in `lib/supabase.ts`
2. ✅ `SupabaseAuthSync` component syncs Clerk → Supabase automatically
3. ✅ `useSupabaseClient()` hook available for React components
4. ✅ Auth sync enabled in root layout

## 🚀 How to Use

### In any component:

```tsx
import { supabase } from '@/lib/supabase';
import { useAuth } from '@clerk/clerk-expo';

function MyComponent() {
    const { userId } = useAuth();
    
    // Create
    const createItem = async () => {
        const { data, error } = await supabase
            .from('my_table')
            .insert({ clerk_id: userId, name: 'Example' })
            .select()
            .single();
    };
    
    // Read
    const fetchItems = async () => {
        const { data, error } = await supabase
            .from('my_table')
            .select('*');
    };
    
    // Update
    const updateItem = async (id: string) => {
        const { data, error } = await supabase
            .from('my_table')
            .update({ name: 'Updated' })
            .eq('id', id);
    };
    
    // Delete
    const deleteItem = async (id: string) => {
        const { error } = await supabase
            .from('my_table')
            .delete()
            .eq('id', id);
    };
}
```

## 📝 Next Steps in Supabase Dashboard

### 1. Create a Table

```sql
CREATE TABLE client (
     id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
     clerk_id TEXT NOT NULL, -- Clerk user ID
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

```

### 2. Enable RLS

```sql
ALTER TABLE client
    ENABLE ROW LEVEL SECURITY;
```

### 3. Create Policies

```sql
-- SELECT policy
CREATE POLICY "Users view own clients"
    ON client FOR SELECT
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- INSERT policy
CREATE POLICY "Users create own clients"
    ON client FOR INSERT
    WITH CHECK (auth.jwt() ->> 'sub' = clerk_id);

-- UPDATE policy
CREATE POLICY "Users update own clients"
    ON client FOR UPDATE
    USING (auth.jwt() ->> 'sub' = clerk_id);

-- DELETE policy
CREATE POLICY "Users delete own clients"
    ON client FOR DELETE
    USING (auth.jwt() ->> 'sub' = clerk_id);
```

### 4. Configure Clerk JWT Template

1. Go to [Clerk Dashboard](https://dashboard.clerk.com)
2. **JWT Templates** → **New template** → **Supabase**
3. Name: `supabase`
4. Save and copy the JWKS URL
5. In Supabase Dashboard: **Project Settings** → **JWT Keys** → **Add JWKS URL**, then paste the Clerk JWKS URL

> Note: The **Sign in / Providers / Third‑party auth** page is only for OAuth providers (Google, GitHub, etc.).
> Clerk JWT integration uses **Project Settings → JWT Keys**.

## 🎯 That's It!

Your app now automatically:
- ✅ Signs users in with Clerk
- ✅ Syncs the JWT to Supabase
- ✅ Enforces RLS based on Clerk user ID
- ✅ Protects data so users only see their own records

See `docs/CLERK_SUPABASE_SETUP.md` for detailed documentation.

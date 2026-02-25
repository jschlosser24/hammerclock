# ✅ Clerk + Supabase Integration Complete!

## What's Been Set Up

### 1. Files Created/Modified:

✅ **`lib/supabase.ts`** - Supabase client configured for Clerk auth  
✅ **`lib/useSupabaseClient.ts`** - React hook for authenticated Supabase queries  
✅ **`lib/SupabaseAuthSync.tsx`** - Auto-syncs Clerk JWT → Supabase  
✅ **`lib/database.types.ts`** - TypeScript types for your database  
✅ **`app/_layout.tsx`** - Added SupabaseAuthSync wrapper  
✅ **`components/SupabaseExample.tsx`** - Example usage component  
✅ **`docs/CLERK_SUPABASE_SETUP.md`** - Complete setup guide  
✅ **`docs/QUICK_START.md`** - Quick reference  
✅ **`.env.example`** - Updated with Supabase vars  
✅ **`README.md`** - Updated with integration info  

### 2. How It Works:

```
User Signs In (Clerk)
        ↓
SupabaseAuthSync detects sign-in
        ↓
Fetches Clerk JWT with 'supabase' template
        ↓
Sets JWT as Supabase access_token
        ↓
All Supabase queries include Clerk user info
        ↓
Supabase RLS policies read auth.jwt() ->> 'sub'
        ↓
Users only see their own data ✅
```

## Next Steps (Clerk Dashboard):

### Step 1: Create Supabase JWT Template

1. Go to https://dashboard.clerk.com
2. Click **JWT Templates** in sidebar
3. Click **New template**
4. Select **Supabase**
5. Name: `supabase`
6. Click **Save**
7. Copy the **JWKS Endpoint URL** (looks like `https://xxx.clerk.accounts.dev/.well-known/jwks.json`)

### Step 2: Configure Supabase to Accept Clerk JWTs

1. Go to https://supabase.com/dashboard
2. Select your project
3. Open **Project Settings** → **JWT Keys**
4. Click **Add JWKS URL** (or **Add key / Add JWT provider**)
5. Paste the Clerk **JWKS Endpoint URL** from Step 1 (looks like `https://xxx.clerk.accounts.dev/.well-known/jwks.json`)
6. Save

> Note: The **Sign in / Providers / Third‑party auth** page is only for OAuth providers (Google, GitHub, etc.).
> Clerk JWT integration uses **Project Settings → JWT Keys**.

## Next Steps (Supabase Dashboard):

### Step 3: Create Your First Table

Run this SQL in the Supabase SQL Editor:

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

**Important:** `auth.jwt() ->> 'sub'` extracts the Clerk user ID from the JWT.

## Test the Integration:

### In any component:

```tsx
import { supabase } from '@/lib/supabase';
import { useAuth } from '@clerk/clerk-expo';

function TestComponent() {
    const { userId } = useAuth();
    
    const testDatabase = async () => {
        // Create a test client
        const { data, error } = await supabase
            .from('clients')
            .insert({
                user_id: userId,
                name: 'Test Client',
                email: 'test@example.com',
            })
            .select()
            .single();
            
        if (error) {
            console.error('Error:', error);
        } else {
            console.log('Success!', data);
        }
    };
    
    return (
        <Pressable onPress={testDatabase}>
            <Text>Test Supabase</Text>
        </Pressable>
    );
}
```

## Verify It's Working:

1. Sign in with Clerk
2. Insert a record with your `userId`
3. Check Supabase dashboard - you should see the record
4. Try to query - you should only see your own records
5. Sign out and try again - you should get "row level security" error ✅

## TypeScript Support:

Update `lib/database.types.ts` when you add new tables. Auto-generate types:

```bash
npx supabase gen types typescript --project-id exlflmbaicfrxnyfxgvf > lib/database.types.ts
```

## Documentation:

- 📖 **Full Setup Guide**: `docs/CLERK_SUPABASE_SETUP.md`
- ⚡ **Quick Reference**: `docs/QUICK_START.md`
- 📝 **Example Component**: `components/SupabaseExample.tsx`

## Troubleshooting:

### "JWT expired" or "Invalid JWT"
→ Make sure you created the Supabase JWT template in Clerk Dashboard  
→ Verify the JWKS URL is set in **Project Settings → JWT Keys**

### "Row level security policy violation"
→ Check that your table has RLS enabled  
→ Verify policies use `auth.jwt() ->> 'sub' = user_id`  
→ Ensure you're signed in before querying

### No data returned
→ Check that `user_id` column matches Clerk's `userId`  
→ Verify RLS policies exist for SELECT operations

## That's It! 🎉

Your app now has:
- ✅ Clerk authentication
- ✅ Supabase database
- ✅ Automatic JWT sync
- ✅ Row Level Security
- ✅ TypeScript support
- ✅ Full documentation

Start building! 🚀

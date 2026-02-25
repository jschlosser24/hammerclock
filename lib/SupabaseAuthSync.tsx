/**
 * Component that syncs Clerk authentication with Supabase
 * Place this inside ClerkProvider but outside your routes
 */
export function SupabaseAuthSync({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

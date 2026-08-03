/*
 * Hammer & Clock – Proprietary Software
 * Copyright © 2026 Joe Schlosser. All rights reserved.
 *
 * This source code is the private, confidential property of Joe Schlosser.
 * Unauthorized copying, modification, distribution, use, or disclosure
 * of this file or any part of it, by any medium whatsoever, is strictly
 * prohibited except with express prior written permission.
 *
 * See the LICENSE file in the root directory for full terms.
 */

export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export type Database = {
    // Allows to automatically instantiate createClient with right options
    // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
    __InternalSupabase: {
        PostgrestVersion: "14.1"
    }
    public: {
        Tables: {
            client: {
                Row: {
                    alt_email: string | null
                    city: string | null
                    clerk_id: string
                    created_at: string | null
                    email: string | null
                    first_name: string
                    first_street: string | null
                    id: string
                    last_name: string
                    phone: string | null
                    second_street: string | null
                    state: string | null
                    updated_at: string | null
                    zip: string | null
                }
                Insert: {
                    alt_email?: string | null
                    city?: string | null
                    clerk_id: string
                    created_at?: string | null
                    email?: string | null
                    first_name: string
                    first_street?: string | null
                    id?: string
                    last_name: string
                    phone?: string | null
                    second_street?: string | null
                    state?: string | null
                    updated_at?: string | null
                    zip?: string | null
                }
                Update: {
                    alt_email?: string | null
                    city?: string | null
                    clerk_id?: string
                    created_at?: string | null
                    email?: string | null
                    first_name?: string
                    first_street?: string | null
                    id?: string
                    last_name?: string
                    phone?: string | null
                    second_street?: string | null
                    state?: string | null
                    updated_at?: string | null
                    zip?: string | null
                }
                Relationships: []
            }
            client_job_type: {
                Row: {
                    client_id: string
                    created_at: string | null
                    id: string
                    job_type_id: string
                    payment_type: string | null
                    price: string
                    tax_rate: number | null
                    updated_at: string | null
                }
                Insert: {
                    client_id: string
                    created_at?: string | null
                    id?: string
                    job_type_id: string
                    payment_type?: string | null
                    price: string
                    tax_rate?: number | null
                    updated_at?: string | null
                }
                Update: {
                    client_id?: string
                    created_at?: string | null
                    id?: string
                    job_type_id?: string
                    payment_type?: string | null
                    price?: string
                    tax_rate?: number | null
                    updated_at?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_client"
                        columns: ["client_id"]
                        isOneToOne: false
                        referencedRelation: "client"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "fk_job_type"
                        columns: ["job_type_id"]
                        isOneToOne: false
                        referencedRelation: "job_type"
                        referencedColumns: ["id"]
                    },
                ]
            }
            invoices: {
                Row: {
                    client_id: string
                    clerk_id: string
                    created_at: string | null
                    due_date: string
                    id: string
                    invoice_date: string
                    invoice_number: string
                    payment_status: string
                    payload: Json | null
                    pdf_url: string | null
                    stripe_payment_link: string | null
                    status: string
                    total: number
                    total_refunded: number
                }
                Insert: {
                    client_id: string
                    clerk_id: string
                    created_at?: string | null
                    due_date: string
                    id?: string
                    invoice_date: string
                    invoice_number: string
                    payment_status?: string
                    payload?: Json | null
                    pdf_url?: string | null
                    stripe_payment_link?: string | null
                    status?: string
                    total: number
                    total_refunded?: number
                }
                Update: {
                    client_id?: string
                    clerk_id?: string
                    created_at?: string | null
                    due_date?: string
                    id?: string
                    invoice_date?: string
                    invoice_number?: string
                    payment_status?: string
                    payload?: Json | null
                    pdf_url?: string | null
                    stripe_payment_link?: string | null
                    status?: string
                    total?: number
                    total_refunded?: number
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_client"
                        columns: ["client_id"]
                        isOneToOne: false
                        referencedRelation: "client"
                        referencedColumns: ["id"]
                    },
                ]
            }
            payments: {
                Row: {
                    amount: number
                    clerk_id: string
                    created_at: string | null
                    currency: string
                    id: string
                    invoice_id: string
                    paid_at: string | null
                    payment_method: string | null
                    status: string
                    stripe_payment_intent_id: string | null
                    stripe_payment_link: string | null
                }
                Insert: {
                    amount: number
                    clerk_id: string
                    created_at?: string | null
                    currency?: string
                    id?: string
                    invoice_id: string
                    paid_at?: string | null
                    payment_method?: string | null
                    status?: string
                    stripe_payment_intent_id?: string | null
                    stripe_payment_link?: string | null
                }
                Update: {
                    amount?: number
                    clerk_id?: string
                    created_at?: string | null
                    currency?: string
                    id?: string
                    invoice_id?: string
                    paid_at?: string | null
                    payment_method?: string | null
                    status?: string
                    stripe_payment_intent_id?: string | null
                    stripe_payment_link?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_invoice"
                        columns: ["invoice_id"]
                        isOneToOne: false
                        referencedRelation: "invoices"
                        referencedColumns: ["id"]
                    },
                ]
            }
            refunds: {
                Row: {
                    id: string
                    invoice_id: string
                    clerk_id: string
                    amount: number
                    currency: string
                    stripe_refund_id: string | null
                    reason: string | null
                    created_at: string | null
                }
                Insert: {
                    id?: string
                    invoice_id: string
                    clerk_id: string
                    amount: number
                    currency?: string
                    stripe_refund_id?: string | null
                    reason?: string | null
                    created_at?: string | null
                }
                Update: {
                    id?: string
                    invoice_id?: string
                    clerk_id?: string
                    amount?: number
                    currency?: string
                    stripe_refund_id?: string | null
                    reason?: string | null
                    created_at?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_refund_invoice"
                        columns: ["invoice_id"]
                        isOneToOne: false
                        referencedRelation: "invoices"
                        referencedColumns: ["id"]
                    },
                ]
            }
            material_items: {
                Row: {
                    client_id: string
                    created_at: string | null
                    id: string
                    is_paid: boolean
                    item_name: string
                    paid_amount: number | null
                    quantity: number
                    unit_price: number
                    updated_at: string | null
                }
                Insert: {
                    client_id: string
                    created_at?: string | null
                    id?: string
                    is_paid?: boolean
                    item_name: string
                    paid_amount?: number | null
                    quantity: number
                    unit_price: number
                    updated_at?: string | null
                }
                Update: {
                    client_id?: string
                    created_at?: string | null
                    id?: string
                    is_paid?: boolean
                    item_name?: string
                    paid_amount?: number | null
                    quantity?: number
                    unit_price?: number
                    updated_at?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "material_items_client_id_fkey"
                        columns: ["client_id"]
                        isOneToOne: false
                        referencedRelation: "client"
                        referencedColumns: ["id"]
                    },
                ]
            }
            job_type: {
                Row: {
                    clerk_id: string
                    created_at: string | null
                    default_price: string
                    id: string
                    name: string
                    payment_type: string | null
                    tax_rate: number | null
                    updated_at: string | null
                }
                Insert: {
                    clerk_id: string
                    created_at?: string | null
                    default_price: string
                    id?: string
                    name: string
                    payment_type?: string | null
                    tax_rate?: number | null
                    updated_at?: string | null
                }
                Update: {
                    clerk_id?: string
                    created_at?: string | null
                    default_price?: string
                    id?: string
                    name?: string
                    payment_type?: string | null
                    tax_rate?: number | null
                    updated_at?: string | null
                }
                Relationships: []
            }
            recurring_jobs: {
                Row: {
                    client_id: string
                    clerk_id: string
                    created_at: string | null
                    end_date: string | null
                    id: string
                    is_active: boolean
                    job_type_id: string
                    notes: string | null
                    price: number | null
                    recurrence_pattern: string
                    start_date: string
                    updated_at: string | null
                }
                Insert: {
                    client_id: string
                    clerk_id: string
                    created_at?: string | null
                    end_date?: string | null
                    id?: string
                    is_active?: boolean
                    job_type_id: string
                    notes?: string | null
                    price?: number | null
                    recurrence_pattern: string
                    start_date: string
                    updated_at?: string | null
                }
                Update: {
                    client_id?: string
                    clerk_id?: string
                    created_at?: string | null
                    end_date?: string | null
                    id?: string
                    is_active?: boolean
                    job_type_id?: string
                    notes?: string | null
                    price?: number | null
                    recurrence_pattern?: string
                    start_date?: string
                    updated_at?: string | null
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_client"
                        columns: ["client_id"]
                        isOneToOne: false
                        referencedRelation: "client"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "fk_job_type"
                        columns: ["job_type_id"]
                        isOneToOne: false
                        referencedRelation: "job_type"
                        referencedColumns: ["id"]
                    },
                ]
            }
            user: {
                Row: {
                    clerk_id: string
                    company_logo_url: string | null
                    created_at: string | null
                    email: string
                    first_name: string | null
                    id: string
                    last_name: string | null
                    phone: string | null
                    updated_at: string | null
                }
                Insert: {
                    clerk_id: string
                    company_logo_url?: string | null
                    created_at?: string | null
                    email: string
                    first_name?: string | null
                    id?: string
                    last_name?: string | null
                    phone?: string | null
                    updated_at?: string | null
                }
                Update: {
                    clerk_id?: string
                    company_logo_url?: string | null
                    created_at?: string | null
                    email?: string
                    first_name?: string | null
                    id?: string
                    last_name?: string | null
                    phone?: string | null
                    updated_at?: string | null
                }
                Relationships: []
            }
            work_log: {
                Row: {
                    client_id: string
                    created_at: string | null
                    hours: number | null
                    id: string
                    is_completed: boolean | null
                    is_paid: boolean
                    job_type_id: string
                    notes: string | null
                    paid_amount: number | null
                    price: number | null
                    recurring_job_id: string | null
                    updated_at: string | null
                    work_date: string
                }
                Insert: {
                    client_id: string
                    created_at?: string | null
                    hours?: number | null
                    id?: string
                    is_completed?: boolean | null
                    is_paid?: boolean
                    job_type_id: string
                    notes?: string | null
                    paid_amount?: number | null
                    price?: number | null
                    recurring_job_id?: string | null
                    updated_at?: string | null
                    work_date: string
                }
                Update: {
                    client_id?: string
                    created_at?: string | null
                    hours?: number | null
                    id?: string
                    is_completed?: boolean | null
                    is_paid?: boolean
                    job_type_id?: string
                    notes?: string | null
                    paid_amount?: number | null
                    price?: number | null
                    recurring_job_id?: string | null
                    updated_at?: string | null
                    work_date?: string
                }
                Relationships: [
                    {
                        foreignKeyName: "fk_client"
                        columns: ["client_id"]
                        isOneToOne: false
                        referencedRelation: "client"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "fk_job_type"
                        columns: ["job_type_id"]
                        isOneToOne: false
                        referencedRelation: "job_type"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "work_log_recurring_job_id_fkey"
                        columns: ["recurring_job_id"]
                        isOneToOne: false
                        referencedRelation: "recurring_jobs"
                        referencedColumns: ["id"]
                    },
                ]
            }
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            clerk_user_id: { Args: never; Returns: string }
        }
        Enums: {
            [_ in never]: never
        }
        CompositeTypes: {
            [_ in never]: never
        }
    }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
    DefaultSchemaTableNameOrOptions extends | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
            schema: keyof DatabaseWithoutInternals
        }
        ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
            DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
        : never = never,
> = DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
            Row: infer R
        }
        ? R
        : never
    : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
            DefaultSchema["Views"])
        ? (DefaultSchema["Tables"] &
            DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
                Row: infer R
            }
            ? R
            : never
        : never

export type TablesInsert<
    DefaultSchemaTableNameOrOptions extends | keyof DefaultSchema["Tables"]
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
            schema: keyof DatabaseWithoutInternals
        }
        ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
        : never = never,
> = DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
            Insert: infer I
        }
        ? I
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
        ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
                Insert: infer I
            }
            ? I
            : never
        : never

export type TablesUpdate<
    DefaultSchemaTableNameOrOptions extends | keyof DefaultSchema["Tables"]
        | { schema: keyof DatabaseWithoutInternals },
    TableName extends DefaultSchemaTableNameOrOptions extends {
            schema: keyof DatabaseWithoutInternals
        }
        ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
        : never = never,
> = DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
            Update: infer U
        }
        ? U
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
        ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
                Update: infer U
            }
            ? U
            : never
        : never

export type Enums<
    DefaultSchemaEnumNameOrOptions extends | keyof DefaultSchema["Enums"]
        | { schema: keyof DatabaseWithoutInternals },
    EnumName extends DefaultSchemaEnumNameOrOptions extends {
            schema: keyof DatabaseWithoutInternals
        }
        ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
        : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
    : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
        ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
        : never

export type CompositeTypes<
    PublicCompositeTypeNameOrOptions extends | keyof DefaultSchema["CompositeTypes"]
        | { schema: keyof DatabaseWithoutInternals },
    CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
            schema: keyof DatabaseWithoutInternals
        }
        ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
        : never = never,
> = PublicCompositeTypeNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
    : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
        ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
        : never

export const Constants = {
    public: {
        Enums: {},
    },
} as const

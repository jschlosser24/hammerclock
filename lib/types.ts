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

import {Database} from '@/lib/database.types';

// Client types
export type Client = Database['public']['Tables']['client']['Row'];
export type ClientInsert = Database['public']['Tables']['client']['Insert'];
export type ClientUpdate = Database['public']['Tables']['client']['Update'];

// Job type
type JobTypeRow = Database['public']['Tables']['job_type']['Row'];
export type JobType = Omit<JobTypeRow, 'tax_rate'> & {
    tax_rate?: number | null;
};

// Client job type
type ClientJobTypeRow = Database['public']['Tables']['client_job_type']['Row'];
export type ClientJobType = Omit<ClientJobTypeRow, 'tax_rate'> & {
    tax_rate?: number | null;
};

// Work log
export type WorkLog = Database['public']['Tables']['work_log']['Row'];

// Material items
export type MaterialItem = Database['public']['Tables']['material_items']['Row'];

// Invoices
export type Invoice = Database['public']['Tables']['invoices']['Row'];
export type InvoiceInsert = Database['public']['Tables']['invoices']['Insert'];
export type InvoiceUpdate = Database['public']['Tables']['invoices']['Update'];

// Payments
export type Payment = Database['public']['Tables']['payments']['Row'];
export type PaymentInsert = Database['public']['Tables']['payments']['Insert'];
export type PaymentUpdate = Database['public']['Tables']['payments']['Update'];

// Refunds
export type Refund = Database['public']['Tables']['refunds']['Row'];
export type RefundInsert = Database['public']['Tables']['refunds']['Insert'];

// User
export type User = Database['public']['Tables']['user']['Row'];
export type UserInsert = Database['public']['Tables']['user']['Insert'];
export type UserUpdate = Database['public']['Tables']['user']['Update'];

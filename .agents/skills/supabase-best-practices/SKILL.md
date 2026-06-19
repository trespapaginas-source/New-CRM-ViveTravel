---
name: supabase-best-practices
description: Directives for database design, security, and queries using Supabase and PostgreSQL. Use when writing database schemas, SQL migrations, or Supabase queries.
---
# Supabase Best Practices Skill

This skill guides the database design, SQL migrations, security policies, and client interactions with Supabase.

## Database Design Guidelines
1. **Naming Conventions**: Use `snake_case` for table and column names (e.g., `agency_bookings`, `created_at`).
2. **Primary Keys**: Always use `uuid` (UUID v4) as the primary key for tables to avoid ID enumeration attacks and collision issues.
3. **Foreign Keys**: Always define explicit foreign keys with correct cascade behavior (usually `ON DELETE RESTRICT` for transaction ledgers to prevent accidental loss of financial history).
4. **Indexes**: Create indexes on all foreign key columns and columns frequently used in filtering/sorting (`WHERE`, `ORDER BY`).

## Security and Row Level Security (RLS)
1. **Enable RLS on EVERY Table**: Do not leave any table open to the public. Enable RLS by default:
   ```sql
   ALTER TABLE table_name ENABLE ROW LEVEL SECURITY;
   ```
2. **Policies**: Create restrictive policies. Users should only be able to view and modify records belonging to their agency or workspace.
3. **Avoid Client-Side Bypass**: Never use the service role key (`service_role`) in the frontend code. Frontend interactions must strictly use the authenticated user client context.

## Transactional Integrity and SQL Functions
1. **Multi-Table Operations**: If an operation involves multiple writes (e.g., creating a booking and posting a financial ledger entry), do not chain separate API requests from the frontend. Instead:
    *   Use SQL functions (RPC) to handle transactional writes server-side inside a single PostgreSQL transaction block.
    *   Use database triggers to automatically manage calculated summaries (e.g., updating agency balance when a new receipt is added).
2. **Strict Error Handling**: Wrap queries in try-catch blocks and check the `.error` property returned by the Supabase client. Always log database errors securely and provide a clear, non-technical message to the user.
3. **Generated Types**: Generate TypeScript types directly from the database schema and inject them into the Supabase client initialization:
   ```typescript
   import { createClient } from '@supabase/supabase-js';
   import { Database } from './types/supabase';
   
   export const supabase = createClient<Database>(
     process.env.NEXT_PUBLIC_SUPABASE_URL!,
     process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
   );
   ```

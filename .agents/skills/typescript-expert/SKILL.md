---
name: typescript-expert
description: Guidelines for strict, expert-level TypeScript development. Use when writing, refactoring, or verifying TypeScript code.
---
# TypeScript Expert Skill

This skill guides the agent in writing hyper-professional, type-safe, and robust TypeScript code.

## Strict Type-Safety Rules
1. **Never use `any`**: Always define precise types or use `unknown` if the type is truly dynamic. Avoid `any` at all costs.
2. **Explicit Return Types**: Always specify return types for exported functions, API handlers, and hook functions to ensure API stability.
3. **No Non-Null Assertions (`!`)**: Avoid using the non-null assertion operator `!`. Use proper optional chaining (`?.`), nullish coalescing (`??`), or explicit type guards/assertions to handle potential `null` or `undefined` values.
4. **Type Assertions (`as`)**: Do not use `as Type` cast assertions to bypass compilation checks. Use type narrowing, user-defined type guards, or discriminated unions.
5. **Discriminated Unions**: Use discriminated unions to model state, actions, and API payloads (e.g., distinguishing between different transaction statuses or booking types using a common `type` or `status` literal field).

## Coding Patterns
*   **Enums vs. Const Assertions**: Prefer `const` objects with `as const` assertions over traditional TypeScript `enum` to optimize runtime bundle size and improve developer experience:
    ```typescript
    export const TransactionStatus = {
      Pending: 'PENDING',
      Completed: 'COMPLETED',
      Failed: 'FAILED',
    } as const;
    export type TransactionStatus = typeof TransactionStatus[keyof typeof TransactionStatus];
    ```
*   **Type Narrowing**: Implement type guards (`value is Type`) to filter and validate input data from Supabase or external APIs.
*   **Readonly Arrays and Properties**: Use `readonly` where properties should not be mutated (e.g., config settings, historic transaction data).

---
name: financial-calculations-precision
description: Rules for performing precise financial calculations and maintaining accounting ledgers. Use when calculating prices, splits, commissions, cashflows, or editing accounting schemas.
---
# Financial Calculations Precision Skill

This skill enforces strict rules for financial accuracy, database representations of money, accounting ledgers, and transaction auditing.

## Money Representation
1. **Never use floating points for currency**: Do not perform financial math using standard JavaScript numbers (`0.1 + 0.2` problem).
2. **Represent money in cents (Integers)**: All values passed through the system should be represented as integers representing the smallest currency unit (e.g., $10.50 USD is represented as `1050` cents).
3. **Database Precision**:
    *   In PostgreSQL/Supabase, store currency using `NUMERIC(15, 4)` (for calculations needing micro-cents, like rates) or `BIGINT` (storing values strictly in cents).
    *   Avoid the `MONEY` type in PostgreSQL, as it is locale-dependent and hard to run calculations on.
4. **Calculations**: If using decimals, perform all calculations using a library like `big.js` or `decimal.js`. If doing operations in pure JS/TS:
    *   Multiply to convert to cents, perform additions/subtractions, and then divide to display.
    *   Do not do divisions before multiplications to prevent rounding loss.

## Split Calculations and Rounding
1. **Commission and Split Logic**: When splitting earnings or commissions between the 3 partners, the sum of the parts must EXACTLY equal the whole.
    *   Example: Splitting $10.00 between 3 partners yields $3.3333... each.
    *   **Rule**: Divide integers: `1000 / 3 = 333` cents ($3.33) each. The remaining `1` cent must be allocated to a specific partner (e.g., the partner who closed the sale or the lead agent) or sent to an agency reserve account. Never let the remainder disappear.
2. **Rounding Rule**: Use half-even rounding (also known as Banker's Rounding) for calculations that yield decimal cents, to avoid statistical bias.

## Double-Entry Bookkeeping and Immutability
1. **No Hard Deletes**: Financial transactions, payments, or ledger records must NEVER be deleted.
2. **Compensating Transactions**: If an error is made in a ledger post, it must NOT be edited. A new, reversing/compensating transaction must be entered to correct the balance, providing a clear audit trail:
    *   Original: `+$100.00` (Erroneous payment entry)
    *   Reversal: `-$100.00` (Correction entry linked to the original ID)
    *   Correct Entry: `+$10.00` (Actual payment entry)
3. **Auditing Fields**: Every ledger entry must record:
    *   `id` (UUID)
    *   `amount` (Integer in cents)
    *   `type` (DEBIT/CREDIT or INFLOW/OUTFLOW)
    *   `category` (e.g., sale, commission split, partner payout, operational cost)
    *   `created_by` (UUID of the user who logged the entry)
    *   `created_at` (Timestamp)
    *   `booking_id` (Optional, nullable UUID for reference to a trip booking)
    *   `description` (Text summary)

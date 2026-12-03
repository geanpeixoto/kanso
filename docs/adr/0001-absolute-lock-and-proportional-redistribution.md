---
status: superseded by ADR-0002
---

# Absolute Lock and Proportional Redistribution in Integer Cents

`Locked` on a `Bucket` freezes its absolute monetary amount (in integer cents) rather than its percentage share, while still allowing direct edits to that `Bucket`. When another `Bucket` or `TotalIncome` changes, only unlocked `Bucket`s absorb the delta proportionally using integer-cent arithmetic with the largest-remainder method, preserving the strict `sum(buckets) === TotalIncome` invariant.

## Considered Options

- **Percentage-based lock**: Rejected because real-world fixed commitments (rent, child's reserve) are fixed in currency, not percentage; toggling a partner's income on should flow into variable buckets rather than inflating fixed bills.
- **Disabling direct edits on locked buckets**: Rejected so the user can still adjust a protected bucket directly without toggling the lock off and on.
- **Floating-point currency math**: Rejected because proportional splits introduce rounding drift (`±R$ 0,01`) that breaks the 100% invariant.

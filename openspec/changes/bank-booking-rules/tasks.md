## 1. Data and server

- [ ] 1.1 Migration 0098 `bank_rule`
- [ ] 1.2 Rule matching (pure function) with unit test
- [ ] 1.3 Rule routes (list, create incl. from a movement, update, delete, preview) with org checks and audit
- [ ] 1.4 Rule hint on movements; payer rules and household/name in suggestions with reasons
- [ ] 1.5 Auto-book after import (account rules, ledger right, open period)
- [ ] 1.6 Split route; undo reverses entry and payments together
- [ ] 1.7 `remember` on allocate creates a payer rule

## 2. UI

- [ ] 2.1 Reconciliation split view, two-line rows, phone two screens
- [ ] 2.2 Candidates with reasons, invoice search, split editor, book without invoice with "Als Regel merken"
- [ ] 2.3 Undo in place, keys J/K/Enter/Z
- [ ] 2.4 Empty state "Lies den ersten Kontoauszug ein"
- [ ] 2.5 Regeln tab with preview and "jetzt buchen"

## 3. Tests

- [ ] 3.1 Vitest: rules, preview, auto-book, split sums, parent payment suggestion, org isolation
- [ ] 3.2 e2e: bank booking spec updated, rule + split flow

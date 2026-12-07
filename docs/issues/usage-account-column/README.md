# Usage Account-column screenshots

Synthetic Playwright fixtures for the Usage › Overview › Quotas table Account-column layout bug.

Every address in these images is an `@example.invalid` test account. There are no real accounts or personal addresses.

Each image is a labeled before/after pair: left is unpatched `main`, right is the proposed fix on `pr/usage-account-column`.

- `table-1280.png`, `table-1060.png`, `table-900.png` — three synthetic Codex Plus/Team accounts, the usual 5-hour / 7-day / 30-day columns.
- `table-manycols-1280.png` — the same long names plus extra window columns (the Account column is already at its minimum width; names still clip until they wrap).
- `table-mask-1280.png` — the 1280px three-account table with Hide accounts on.

# Teslab order safety

For every change, including UI-only work:

1. Run `node --test tests/*.test.mjs` before editing and again on the final changes.
   Treat failures or missing checks as blockers to publishing. Do not weaken tests to pass.
2. Check the complete order path: submit, persist exactly once, confirm receipt, deduct
   the correct option stock, then look up the saved order. A failed or unconfirmed
   save must never look successful.
3. Check admin edits, recalculated amounts and inventory, and read the result back.
   A denied or failed edit must leave orders, other customers and stock unchanged.
4. Check authorization and privacy at the server boundary. Review rules for affected
   Firestore/Storage paths. Never expose credentials, customer data or admin access.
5. Use synthetic records in isolated tests. Never place real test orders, change live
   records, trigger notifications or change access rules just to verify behavior.
   Require explicit approval and a verified backup/restore plan for data migrations.
6. For changes affecting the browser, verify the affected pages and order/admin flows
   with isolated test services. Rebuild bundled assets when their inputs change.
   After publishing, check public assets read-only. Report what passed, what was
   simulated, and any unverified live behavior separately.

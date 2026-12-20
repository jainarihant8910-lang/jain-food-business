# Jain Tiffin Finance setup

The finance desk is a private application at `finance.html`. It uses the same Supabase project configured in the root `config.js`.

## 1. Apply the database migration

1. Open the Supabase project used by Jain Family Foods.
2. Open SQL Editor.
3. Run the existing `schema.sql` first if it has not already been applied.
4. Run `finance-schema.sql`.
5. Confirm the finance tables exist: `finance_members`, `customers`, `orders`, `order_items`, `payments`, `expenses`, `payment_followups`, `payment_disputes`, `writeoffs`, and `finance_audit_logs`.

## 2. Authorise the owner

The existing Jain Tiffin owner must be listed in `store_admins` with business `tiffin` or `shared`. After the finance schema is installed, add the owner to finance membership (replace the UUID with the Auth user ID):

```sql
insert into public.finance_members(user_id, display_name, role)
values ('TIFFIN-AUTH-USER-UUID', 'Jain Tiffin Owner', 'owner')
on conflict (user_id) do update
set display_name = excluded.display_name, role = 'owner';
```

The schema also imports any already-existing Tiffin store admins as owners when it runs.

## 3. Add family members

1. In Supabase Authentication → Users, create an account for each family member. Keep public sign-ups disabled.
2. Copy that user's UUID.
3. Run an insert using one of these roles: `manager`, `staff`, or `viewer`.

```sql
insert into public.finance_members(user_id, display_name, role)
values ('FAMILY-AUTH-USER-UUID', 'Family Member', 'staff');
```

Roles:
- `owner`: all finance access, membership administration and write-off approval.
- `manager`: manage finance records and view reports.
- `staff`: create and update routine finance records.
- `viewer`: read-only access.

The database policies enforce these roles. Do not share passwords between family members.

## 4. Open the application

Serve the repository over HTTPS (for example, GitHub Pages or a configured Vercel project) and open `finance.html`. Sign in using the authorised email and password.

## 5. Important limitations in this first version

- The order form records one total and a description. The `order_items` table is prepared, but item-by-item entry is not yet exposed in the UI.
- The UI supports order status, payments, refunds, general/order-linked expenses and follow-up records.
- Dispute and write-off tables are created with owner-only write-off permissions; dedicated dispute-resolution and write-off screens are not yet included.
- The first version exports a CSV and provides browser print-to-PDF. It does not generate a formatted Excel workbook.
- Payment and expense corrections should be made by an authorised family member with a documented note. Do not use this as a replacement for statutory accounting or tax advice.

## 6. Before entering real records

Test with a few clearly labelled test orders first. Verify partial payments, refunds, cancelled orders, due balances, general expenses and order-linked expenses. Remove test records only after verifying the workflow. Set up and test Supabase backups before relying on the system for business records.

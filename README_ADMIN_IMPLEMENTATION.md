# Admin Access Implementation Guide

## 📋 Overview

This implementation adds **READ-ONLY** admin access to your Supabase database through 19 new RLS policies.

**CRITICAL:** This approach does **NOT modify or remove** any existing policies. It adds new policies that work **in parallel** using Postgres OR logic.

---

## 🔒 What This Does

### Admin Users Can:
- ✅ **View** all data from all users across 19 tables
- ✅ Access profiles, staff, clients, appointments, services, products, etc.
- ✅ See financial data (commissions, goals, fixed costs)
- ✅ View scheduling data (salon hours, shifts, time off)

### Admin Users CANNOT:
- ❌ Modify other users' data
- ❌ Delete other users' data
- ❌ Change permissions (only SELECT policies)

### Normal Users:
- ✅ **Unchanged** - still see only their own data
- ✅ All existing policies remain intact
- ✅ Privacy fully maintained

---

## 📁 Files Created

Execute these scripts **IN ORDER**:

1. **01_TEST_ADMIN_QUERY.sql** - Test admin verification query (run first!)
2. **02_CREATE_ADMIN_POLICIES.sql** - Create 19 admin policies
3. **03_ROLLBACK_ADMIN_POLICIES.sql** - Emergency rollback (have ready)
4. **04_VALIDATE_ACCESS.sql** - Validate policies work correctly
5. **05_SETUP_ADMIN_ACCOUNTS.sql** - Mark users as admin

---

## 🚀 Step-by-Step Implementation

### Step 1: Test Admin Query ⚠️ CRITICAL
```sql
-- Execute: 01_TEST_ADMIN_QUERY.sql
```

**What it does:**
- Verifies `is_admin` column exists
- Tests admin verification query
- Checks for errors
- Validates performance

**Expected result:** All 6 tests pass ✓

**If any test fails:** DO NOT PROCEED - investigate issue first

---

### Step 2: Prepare Rollback Script
```sql
-- Open: 03_ROLLBACK_ADMIN_POLICIES.sql
-- Keep it ready to execute if needed
```

**Purpose:** If anything goes wrong, you can revert in seconds

---

### Step 3: Create Admin Policies
```sql
-- Execute: 02_CREATE_ADMIN_POLICIES.sql
```

**What it does:**
- Creates 19 new SELECT policies
- Adds admin access to main tables
- Does NOT touch existing policies

**Time:** ~5 seconds

**Expected result:** 19 policies created successfully

---

### Step 4: Validate Access
```sql
-- Execute: 04_VALIDATE_ACCESS.sql as NORMAL USER
-- Execute: 04_VALIDATE_ACCESS.sql as ADMIN USER (if you have one)
```

**What it tests:**
- Normal users see only their data
- Admin users see all data
- No security leaks
- Policy count is correct (109 total: 90 original + 19 admin)

**Expected results:**
- Normal user: sees only own data ✓
- Admin user: sees data from multiple users ✓

**If validation fails:** Run `03_ROLLBACK_ADMIN_POLICIES.sql` immediately

---

### Step 5: Setup Admin Accounts
```sql
-- Execute: 05_SETUP_ADMIN_ACCOUNTS.sql
-- IMPORTANT: Replace 'YOUR_EMAIL_HERE' with actual email
```

**What it does:**
- Marks user as admin in profiles table
- Creates admin_accounts entry
- Verifies admin can access all data

**Time:** Instant

---

## 🔧 Technical Details

### How OR Logic Works

When multiple policies exist for SELECT on same table:

```
Access granted IF:
  Policy 1 (existing) returns TRUE
  OR
  Policy 2 (admin) returns TRUE
```

**Example on `profiles` table:**

**Existing policy:** `"Allow authenticated users to read their own profile"`
- Returns TRUE when: `auth.uid() = id`

**New admin policy:** `"Admin read all profiles"`
- Returns TRUE when: `(SELECT is_admin FROM profiles WHERE id = auth.uid()) = true`

**Result:**
- **Normal user:** Existing policy grants access to own profile ✓
- **Admin user:** Both policies grant access → sees ALL profiles ✓

---

### Tables Covered (19 total)

**Main Tables (15):**
1. profiles
2. staff
3. clients
4. appointments
5. services
6. service_categories
7. products
8. monthly_fixed_costs
9. commission_advances
10. commission_periods
11. business_goals
12. salon_hours
13. salon_exceptions
14. staff_shifts
15. staff_time_off

**Related Tables (4):**
16. appointment_services
17. commission_period_items
18. service_products
19. stock_movements

---

### Tables NOT Covered

These were excluded for security/simplicity:
- stripe_customers (financial data)
- stripe_subscriptions (financial data)
- stripe_orders (financial data)
- product_purchases (purchase history)
- purchase_batch_consumption (inventory tracking)
- deleted_fixed_costs (audit trail)
- fixed_cost_types (types)
- onboarding_progress (user progress)
- staff_portal_access (portal access)

**Can be added later if needed.**

---

## 🛟 Troubleshooting

### Problem: Tests fail in Step 1
**Solution:**
- Check if `is_admin` column exists in profiles table
- Verify you're running as authenticated user
- Check Supabase logs for errors

### Problem: Normal user can see other users' data after Step 3
**Solution:**
- Run `03_ROLLBACK_ADMIN_POLICIES.sql` IMMEDIATELY
- This is a security issue - do not proceed
- Check if admin query has syntax error

### Problem: Admin cannot see all data after Step 5
**Solution:**
- Verify `is_admin = true` in profiles table
- Check if admin policies were created (query `pg_policies`)
- Run validation script as admin user

### Problem: Need to revert everything
**Solution:**
- Execute `03_ROLLBACK_ADMIN_POLICIES.sql`
- All 19 admin policies removed
- System returns to original 90 policies
- Normal operations resume immediately

---

## 🔐 Security Considerations

### Safe Because:
- ✅ Only SELECT (read) access granted
- ✅ No modification or deletion allowed
- ✅ Existing policies unchanged
- ✅ Normal users unaffected
- ✅ Admin status cannot be self-granted (policy prevents it)
- ✅ Query performance optimized (uses index)

### Admin Management:

**Grant admin access:**
```sql
UPDATE profiles SET is_admin = true WHERE email = 'user@example.com';
```

**Revoke admin access:**
```sql
UPDATE profiles SET is_admin = false WHERE email = 'user@example.com';
```

**List all admins:**
```sql
SELECT email, created_at FROM profiles WHERE is_admin = true;
```

---

## 📊 Performance Impact

**Minimal:**
- Admin verification query uses primary key index
- Subquery executes once per policy check
- No N+1 queries
- No table scans

**Query plan:** `Index Scan using profiles_pkey`

---

## ✅ Success Criteria

After completing all steps:

- [ ] 01_TEST_ADMIN_QUERY.sql - All 6 tests pass
- [ ] 02_CREATE_ADMIN_POLICIES.sql - 19 policies created
- [ ] 04_VALIDATE_ACCESS.sql - Normal user sees only own data
- [ ] 04_VALIDATE_ACCESS.sql - Admin user sees all data
- [ ] 05_SETUP_ADMIN_ACCOUNTS.sql - Admin marked in profiles table
- [ ] Total policies: 109 (90 original + 19 admin)
- [ ] No errors in Supabase logs
- [ ] App functions normally for regular users

---

## 🆘 Emergency Contacts

**If something breaks:**
1. Run `03_ROLLBACK_ADMIN_POLICIES.sql` immediately
2. System returns to previous state in seconds
3. No data loss
4. All original policies intact

**This implementation is reversible and safe.**

---

## 📝 Notes

- Implementation time: ~10 minutes
- No downtime required
- Can be tested on staging first
- Fully documented for audit purposes
- Follows PostgreSQL RLS best practices

---

**Created:** 2025-11-04
**Version:** 1.0
**Status:** Ready for production

# Notification Troubleshooting Guide

## Problem: "No recipients found for shift"

### What This Means:

Notification পাঠানোর জন্য কোনো user পাওয়া যাচ্ছে না। এর মানে হল:
1. Shift এ কোনো user assign করা নেই (`assignedToId` null)
2. কোনো approved shift request নেই

---

## Debug Steps

### Step 1: Check Console Logs

এখন console এ detailed debug logs দেখতে পাবেন:

```
[DEBUG] Shift <id> details: {
  assignedToId: null,        // ⚠️ This should have a user ID
  startTime: ...,
  endTime: ...,
  createdById: ...
}

[DEBUG] Attempt 1 to find recipients for shift <id>
[DEBUG] Cache lookup result: 0 recipients
[DEBUG] No assigned user found for shift <id>  // ⚠️ Problem!
[DEBUG] Found 0 approved shift requests        // ⚠️ Problem!
[DEBUG] Total recipients found: 0
```

### Step 2: Check Database

#### Option 1: Using Prisma Studio

```bash
npx prisma studio
```

1. Open **Shifts** table
2. Find your shift by ID: `cmieqdenc0001tc34n3as2f51`
3. Check these fields:
   - `assignedToId` - Should have a user ID (not null)
   - `status` - Should be "FILLED" or "WORKING"
   - `alertsScheduled` - Should be `true`

4. Open **ShiftRequests** table
5. Filter by `shiftId`: `cmieqdenc0001tc34n3as2f51`
6. Check:
   - `status` - Should be "APPROVED"
   - `userId` - Should have a valid user ID

#### Option 2: Using SQL Query

```sql
-- Check shift details
SELECT id, name, assignedToId, status, alertsScheduled, startTime, endTime
FROM "Shifts"
WHERE id = 'cmieqdenc0001tc34n3as2f51';

-- Check shift requests
SELECT id, userId, status, shiftId
FROM "ShiftRequests"
WHERE shiftId = 'cmieqdenc0001tc34n3as2f51';
```

---

## Common Issues & Solutions

### Issue 1: Shift has no assigned user

**Problem:**
```
assignedToId: null
```

**Cause:** Shift request was not approved properly

**Solution:**

1. **Approve a shift request:**
   ```http
   POST /api/shift-requests/:requestId/approve
   ```

2. **Verify in database:**
   ```sql
   SELECT assignedToId FROM "Shifts" WHERE id = 'your-shift-id';
   -- Should return a user ID, not null
   ```

3. **Check console logs:**
   ```
   ✓ "Shift alerts scheduled for shift <id>"
   ```

### Issue 2: Shift request not approved

**Problem:**
```
[DEBUG] Found 0 approved shift requests
```

**Cause:** No shift requests have been approved

**Solution:**

1. **Create a shift request:**
   ```http
   POST /api/shift-requests
   {
     "shiftId": "cmieqdenc0001tc34n3as2f51",
     "userId": "user-id",
     "message": "I want this shift"
   }
   ```

2. **Approve the request:**
   ```http
   POST /api/shift-requests/:requestId/approve
   ```

### Issue 3: Notifications scheduled before approval

**Problem:** Shift was created and notifications were scheduled, but no user was assigned yet

**Cause:** Scheduler picked up the shift before it was approved

**Solution:**

1. **Cancel existing scheduled notifications:**
   ```bash
   redis-cli
   > KEYS alert:shift:*
   > DEL alert:shift:cmieqdenc0001tc34n3as2f51
   ```

2. **Approve the shift request** (this will reschedule with correct recipients)

3. **Or manually reschedule:**
   ```typescript
   // In your code or API endpoint
   await removeShiftAlerts(shiftId);
   await scheduleShiftAlerts(shiftId);
   ```

---

## Verification Checklist

### ✅ Before Notifications Can Work:

- [ ] Shift exists in database
- [ ] Shift has a valid `startTime` and `endTime`
- [ ] Shift has `assignedToId` (user assigned) OR
- [ ] Shift has at least one approved shift request
- [ ] `alertsScheduled` is `true`
- [ ] User has valid FCM tokens (for push notifications)

### ✅ Check in Prisma Studio:

1. **Shifts Table:**
   ```
   id: cmieqdenc0001tc34n3as2f51
   assignedToId: [should have user ID]  ✓
   status: FILLED or WORKING  ✓
   alertsScheduled: true  ✓
   ```

2. **ShiftRequests Table:**
   ```
   shiftId: cmieqdenc0001tc34n3as2f51
   status: APPROVED  ✓
   userId: [valid user ID]  ✓
   ```

3. **Users Table:**
   ```
   id: [the assigned user ID]
   fcmTokens: [should have at least one token]  ✓
   ```

---

## Testing Flow

### Correct Flow for Notifications:

```
1. Create Shift
   ↓
   POST /api/shifts
   ↓
   Shift created (status: OPEN, assignedToId: null)

2. Create Shift Request
   ↓
   POST /api/shift-requests
   ↓
   Request created (status: PENDING)

3. Approve Shift Request
   ↓
   POST /api/shift-requests/:id/approve
   ↓
   ✓ assignedToId updated
   ✓ status changed to FILLED
   ✓ alertsScheduled set to true
   ✓ scheduleShiftAlerts() called
   ↓
   Notifications scheduled!

4. Wait for Notification Time
   ↓
   Start + 15 minutes
   ↓
   ✓ Worker processes job
   ✓ Finds assigned user
   ✓ Sends notification
```

---

## Quick Fix Commands

### 1. Check Current Shift Status

```bash
# Using Prisma Studio
npx prisma studio

# Or using Redis CLI
redis-cli
> GET shift:recipients:cmieqdenc0001tc34n3as2f51
```

### 2. Clear and Reschedule

```bash
# In Redis CLI
redis-cli
> DEL alert:shift:cmieqdenc0001tc34n3as2f51
> DEL shift:recipients:cmieqdenc0001tc34n3as2f51
```

Then approve the shift request again to reschedule.

### 3. Check Scheduled Jobs

```bash
redis-cli
> KEYS alert:shift:*
# Should show your shift ID

> KEYS shift:recipients:*
# Should show cached recipients
```

---

## Expected Console Output (Working System)

### When Shift is Approved:

```
✓ Scheduling alerts for shift cmieqdenc0001tc34n3as2f51
✓ Scheduling notifications for shift New Shift:
    - First notification at: [time]
    - Repeat every: 2 hours
    - Until: [end time]
✓ Successfully scheduled alerts for shift cmieqdenc0001tc34n3as2f51
✓ Shift alerts scheduled for shift cmieqdenc0001tc34n3as2f51
```

### When Notification is Sent:

```
✓ Processing SHIFT_ALERT alert for shift cmieqdenc0001tc34n3as2f51
✓ [DEBUG] Shift cmieqdenc0001tc34n3as2f51 details: {
    assignedToId: 'user-id-here',  // ✓ Has user
    ...
  }
✓ [DEBUG] Attempt 1 to find recipients
✓ [DEBUG] Added assigned user: user-id-here
✓ [DEBUG] Total recipients found: 1
✓ Email to notify: user@example.com
✓ Successfully sent notification to user user-id-here
```

---

## Next Steps

1. **Check Prisma Studio** - Verify shift has `assignedToId`
2. **Check Console Logs** - Look for DEBUG messages
3. **Approve Shift Request** - If not already approved
4. **Wait for Next Notification** - Should work after approval

---

## Still Not Working?

### Check These:

1. **Redis Connection:**
   ```bash
   redis-cli ping
   # Should return: PONG
   ```

2. **Database Connection:**
   - Check if Prisma Studio can connect
   - Verify shift exists in database

3. **FCM Tokens:**
   - User must have FCM tokens for push notifications
   - Check Users table → fcmTokens field

4. **Shift Timing:**
   - Shift must not have ended
   - Current time should be between startTime and endTime

---

## Summary

**Main Issue:** Shift এ কোনো user assign করা নেই

**Solution:** 
1. Create a shift request
2. Approve the shift request
3. System will automatically schedule notifications
4. Notifications will be sent to the assigned user

**Verify:** Check console logs for `[DEBUG]` messages to see exact issue

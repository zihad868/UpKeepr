# Shift Notification System - Complete Guide

## Overview

এই automated notification system টি shift এর জন্য smooth এবং reliable notification প্রদান করে। যখন একজন user কে shift assign করা হয়, তখন automatically notification schedule হয়ে যায়।

## Notification Timeline

### ⏰ Notification Schedule:

1. **First Notification**: Shift শুরু হওয়ার **15 minutes পরে**
2. **Recurring Notifications**: প্রতি **2 hours** পর পর
3. **End Time**: Shift এর end time পর্যন্ত চলবে

### উদাহরণ:

```
Shift Start Time: 9:00 AM
Shift End Time: 5:00 PM

Notification Schedule:
├─ 9:15 AM  → First notification (Start + 15 min)
├─ 11:15 AM → Second notification (First + 2 hours)
├─ 1:15 PM  → Third notification (Second + 2 hours)
├─ 3:15 PM  → Fourth notification (Third + 2 hours)
└─ 5:00 PM  → Shift ends (No more notifications)
```

## How It Works

### 1. Shift Request Approval (Automatic Scheduling)

যখন একটি shift request approve করা হয়:

```typescript
// File: src/app/modules/ShiftRequest/shiftRequest.service.ts

// Shift approve করার সময়:
1. User কে shift assign করা হয়
2. Shift status FILLED হয়
3. alertsScheduled = true সেট হয়
4. scheduleShiftAlerts() automatically call হয়
5. Notification schedule হয়ে যায়
```

**কোড Flow:**
```typescript
approveRejectShiftRequest("APPROVE")
  ↓
Update shift (assignedToId, status: FILLED, alertsScheduled: true)
  ↓
scheduleShiftAlerts(shiftId)
  ↓
BullMQ repeatable job created
  ↓
Notifications sent automatically
```

### 2. Notification Delivery

**Alert Worker** (`alert.worker.ts`) প্রতিটি scheduled time এ:

1. Shift এর assigned user খুঁজে বের করে
2. User এর FCM tokens নিয়ে আসে
3. Firebase Cloud Messaging দিয়ে notification পাঠায়
4. Database এ notification record তৈরি করে

### 3. Shift Cancellation (Automatic Cleanup)

যখন shift cancel করা হয়:

```typescript
// File: src/app/modules/Shift/shift.service.ts

cancelShift()
  ↓
removeShiftAlerts(shiftId) // Scheduled notifications remove
  ↓
alertsScheduled = false // Reset flag
  ↓
No more notifications sent
```

## Technical Architecture

### Components:

```
┌─────────────────────────────────────────────────────────┐
│                  Shift Request Approval                 │
│              (ShiftRequest.service.ts)                  │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              scheduleShiftAlerts()                      │
│              (alert.service.ts)                         │
│  • Calculates notification times                       │
│  • Caches recipients in Redis                          │
│  • Creates BullMQ repeatable job                       │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│                  BullMQ Queue                           │
│              (alert.queue.ts)                           │
│  • Stores scheduled jobs in Redis                      │
│  • Triggers jobs at specified times                    │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│                  Alert Worker                           │
│              (alert.worker.ts)                          │
│  • Processes notification jobs                         │
│  • Fetches user FCM tokens                             │
│  • Sends Firebase notifications                        │
│  • Creates notification records                        │
└─────────────────────────────────────────────────────────┘
```

### Database Schema:

```prisma
model Shift {
  id              String   @id @default(cuid())
  startTime       DateTime
  endTime         DateTime
  assignedToId    String?  // User assigned to shift
  alertsScheduled Boolean  @default(false) // Prevents duplicate scheduling
  // ... other fields
}

model User {
  id        String   @id
  fcmTokens String[] @default([]) // For push notifications
  // ... other fields
}

model AlertNotification {
  id             String @id @default(cuid())
  professionalId String // User receiving notification
  shiftId        String
  note           String
  // ... other fields
}
```

## Configuration

### Environment Variables:

```env
# Redis (Required for BullMQ)
REDIS_URL=redis://localhost:6379

# Firebase (Required for push notifications)
FIREBASE_ADMIN_CREDENTIALS=path/to/serviceAccount.json

# Node Environment
NODE_ENV=development  # Uses 3-minute intervals for testing
NODE_ENV=production   # Uses 2-hour intervals
```

### Timing Constants:

```typescript
// File: src/utils/AutomatedAlertSystem/alert.service.ts

const FIFTEEN_MINUTES = 15 * 60 * 1000;  // 15 minutes
const TWO_HOURS = 2 * 60 * 60 * 1000;    // 2 hours

// Test mode (development):
const repeatInterval = testMode ? 3 * 60 * 1000 : TWO_HOURS;
// Development: 3 minutes
// Production: 2 hours
```

## API Integration

### Shift Request Approval:

```http
POST /api/shift-requests/:id/approve
Authorization: Bearer <token>

Response:
{
  "message": "Shift request approved successfully",
  "data": {
    "requestId": "...",
    "status": "APPROVED",
    "assignedTo": "userId"
  }
}

Console Log:
"Shift alerts scheduled for shift <shiftId>"
```

### Shift Cancellation:

```http
POST /api/shifts/:id/cancel
Authorization: Bearer <token>
Content-Type: application/json

{
  "reason": "Emergency"
}

Console Log:
"Removed shift alerts for cancelled shift <shiftId>"
```

## Monitoring & Debugging

### Check Scheduled Jobs:

```bash
# Redis CLI
redis-cli

# List all scheduled alert jobs
KEYS alert:shift:*

# Check specific shift's recipients cache
GET shift:recipients:<shiftId>

# View all repeatable jobs
# (Use BullMQ Board or custom admin panel)
```

### Console Logs:

```typescript
// Scheduling
"Scheduling alerts for shift <shiftId>"
"Scheduling notifications for shift <name>:
  - First notification at: <time>
  - Repeat every: 2 hours
  - Until: <endTime>"
"Successfully scheduled alerts for shift <shiftId>"

// Processing
"Processing SHIFT_ALERT alert for shift <shiftId>"
"Email to notify: user@example.com"
"Successfully sent notification to user <userId>"
"Completed SHIFT_ALERT notifications for shift <shiftId> in <duration>ms"

// Cleanup
"Shift <shiftId> has ended, cleaning up..."
"Removed shift alerts for cancelled shift <shiftId>"
```

### Success Metrics:

Alert Worker tracks notification success rates:

```typescript
// Logged every hour
Alert Worker Stats (Last Hour):
  Total Notifications: 150
  Successful: 145
  Failed: 5
  Success Rate: 96.67%
```

## Error Handling

### Graceful Degradation:

1. **Redis Unavailable**:
   - Cache operations fail silently
   - Falls back to database queries
   - Jobs still process correctly

2. **Scheduling Fails**:
   - Approval still succeeds
   - Error logged but doesn't block user
   - Can be manually rescheduled

3. **Notification Delivery Fails**:
   - BullMQ automatically retries
   - Failed notifications logged
   - Doesn't affect other users

### Common Issues:

#### Issue: Notifications not sending

**Check:**
```bash
# 1. Redis running?
redis-cli ping
# Should return: PONG

# 2. Shift has assigned user?
# Check database: shift.assignedToId should not be null

# 3. User has FCM tokens?
# Check database: user.fcmTokens should not be empty

# 4. Job scheduled?
redis-cli KEYS alert:shift:<shiftId>
```

#### Issue: Duplicate notifications

**Cause**: `alertsScheduled` flag not set properly

**Fix**: Ensure shift update includes:
```typescript
{
  alertsScheduled: true
}
```

#### Issue: Notifications continue after cancellation

**Cause**: `removeShiftAlerts()` not called

**Fix**: Check `cancelShift()` function includes cleanup

## Best Practices

### 1. Always Set alertsScheduled Flag

```typescript
// ✅ Good
await tx.shift.update({
  where: { id: shiftId },
  data: {
    assignedToId: userId,
    alertsScheduled: true  // Prevents duplicate scheduling
  }
});

// ❌ Bad
await tx.shift.update({
  where: { id: shiftId },
  data: {
    assignedToId: userId
    // Missing alertsScheduled flag
  }
});
```

### 2. Always Cleanup on Cancellation

```typescript
// ✅ Good
await removeShiftAlerts(shiftId);
await tx.shift.update({
  where: { id: shiftId },
  data: {
    status: ShiftStatus.CANCELLED,
    alertsScheduled: false  // Reset flag
  }
});

// ❌ Bad
await tx.shift.update({
  where: { id: shiftId },
  data: {
    status: ShiftStatus.CANCELLED
    // Missing cleanup and flag reset
  }
});
```

### 3. Handle Errors Gracefully

```typescript
// ✅ Good
try {
  await scheduleShiftAlerts(shift.id);
  console.log(`Shift alerts scheduled for shift ${shift.id}`);
} catch (error) {
  console.error(`Failed to schedule shift alerts:`, error);
  // Don't fail the approval if scheduling fails
}

// ❌ Bad
await scheduleShiftAlerts(shift.id);
// If this fails, entire approval fails
```

## Testing

### Development Mode:

```typescript
// Set NODE_ENV=development
// Notifications will be sent every 3 minutes instead of 2 hours

// Test flow:
1. Create a shift (start: now + 5 min, end: now + 30 min)
2. Approve a shift request
3. Wait for notifications:
   - First: start + 15 min
   - Second: first + 3 min (test mode)
   - Third: second + 3 min (test mode)
```

### Manual Testing:

```bash
# 1. Start Redis
redis-server

# 2. Start your backend
npm run dev

# 3. Create and approve a shift
# Use Postman or your frontend

# 4. Monitor logs
# Watch console for scheduling and notification logs

# 5. Check Redis
redis-cli
KEYS alert:shift:*
GET shift:recipients:<shiftId>
```

## Performance Optimization

### Redis Caching:

Recipients are cached to reduce database queries:

```typescript
// First notification: DB query + cache
const recipients = await getRecipientsFromDB();
await setRecipientsCache(shiftId, recipients);

// Subsequent notifications: Cache only
const recipients = await getRecipientsCache(shiftId);
// No DB query needed!
```

### Batch Processing:

Notifications are sent in batches:

```typescript
// Process 3 users at a time
const concurrency = 3;
for (const chunk of chunks) {
  await Promise.all(
    chunk.map(userId => sendNotification(userId))
  );
}
```

### Rate Limiting:

BullMQ worker has built-in rate limiting:

```typescript
{
  limiter: {
    max: 50,      // Maximum 50 jobs
    duration: 1000 // Per second
  }
}
```

## Troubleshooting Guide

### Problem: "Cannot find name 'removeShiftAlerts'"

**Solution**: Import the function:
```typescript
import { 
  scheduleShiftAlerts, 
  removeShiftAlerts 
} from "../../../utils/AutomatedAlertSystem/alert.service";
```

### Problem: Shift alerts not scheduling

**Debug Steps**:
1. Check `alertsScheduled` is `false` before approval
2. Verify shift has valid `startTime` and `endTime`
3. Check Redis connection
4. Review console logs for errors

### Problem: Notifications sending to wrong users

**Debug Steps**:
1. Check `shift.assignedToId` is correct
2. Verify Redis cache: `GET shift:recipients:<shiftId>`
3. Clear cache and let it rebuild: `DEL shift:recipients:<shiftId>`

## Summary

এই notification system টি:

✅ **Automatic**: Shift approve করলেই schedule হয়ে যায়  
✅ **Reliable**: BullMQ এবং Redis দিয়ে persistent job scheduling  
✅ **Efficient**: Redis caching দিয়ে fast performance  
✅ **Robust**: Error handling এবং graceful degradation  
✅ **Clean**: Shift cancel করলে automatically cleanup হয়  

### Key Files:

- `alert.service.ts` - Scheduling logic
- `alert.worker.ts` - Notification processing
- `shiftRequest.service.ts` - Auto-scheduling on approval
- `shift.service.ts` - Cleanup on cancellation

### Support:

যদি কোনো সমস্যা হয়, check করুন:
1. Redis running আছে কিনা
2. Firebase credentials সঠিক আছে কিনা
3. Console logs এ error আছে কিনা
4. Database এ `alertsScheduled` flag সঠিক আছে কিনা

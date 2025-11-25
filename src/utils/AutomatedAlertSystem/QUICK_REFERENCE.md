# Shift Notification System - Quick Reference

## 🎯 সংক্ষিপ্ত বিবরণ (Summary)

যখন একটি shift এ user assign করা হয়, তখন automatically notification পাঠানো হয়:
- **প্রথম notification**: Shift শুরুর 15 মিনিট পরে
- **পরবর্তী notifications**: প্রতি 2 ঘন্টা পর পর
- **শেষ সময়**: Shift এর end time পর্যন্ত

## 🔄 কিভাবে কাজ করে (How It Works)

### 1️⃣ Automatic Scheduling (যখন shift approve হয়)

```typescript
// File: src/app/modules/ShiftRequest/shiftRequest.service.ts
// Function: approveRejectShiftRequest()

Shift Request Approve
    ↓
User Assigned to Shift
    ↓
alertsScheduled = true
    ↓
scheduleShiftAlerts() called automatically
    ↓
✅ Notifications scheduled!
```

### 2️⃣ Automatic Cleanup (যখন shift cancel হয়)

```typescript
// File: src/app/modules/Shift/shift.service.ts
// Function: cancelShift()

Shift Cancelled
    ↓
removeShiftAlerts() called
    ↓
alertsScheduled = false
    ↓
✅ Notifications stopped!
```

## 📋 Key Features

✅ **Fully Automatic** - কোনো manual intervention লাগে না  
✅ **Reliable** - BullMQ + Redis দিয়ে persistent scheduling  
✅ **Smart Cleanup** - Cancel করলে automatically stop হয়  
✅ **Error Handling** - Graceful degradation যদি Redis fail করে  
✅ **Performance** - Redis caching দিয়ে fast delivery  

## 🛠️ Technical Stack

- **Queue**: BullMQ (Redis-based job queue)
- **Cache**: Redis (Recipient caching)
- **Notifications**: Firebase Cloud Messaging (FCM)
- **Database**: PostgreSQL (Prisma ORM)

## 📁 Important Files

| File | Purpose |
|------|---------|
| `alert.service.ts` | Scheduling logic (15 min + 2 hours) |
| `alert.worker.ts` | Processes and sends notifications |
| `shiftRequest.service.ts` | Auto-schedules on approval |
| `shift.service.ts` | Cleanup on cancellation |
| `alert.queue.ts` | BullMQ queue configuration |
| `alert.cash.ts` | Redis caching utilities |

## ⚙️ Configuration

### Environment Variables

```env
# Required
REDIS_URL=redis://localhost:6379
FIREBASE_ADMIN_CREDENTIALS=path/to/serviceAccount.json

# Optional
NODE_ENV=development  # 3-minute intervals for testing
NODE_ENV=production   # 2-hour intervals
```

### Timing Constants

```typescript
// src/utils/AutomatedAlertSystem/alert.service.ts

const FIFTEEN_MINUTES = 15 * 60 * 1000;  // 15 minutes
const TWO_HOURS = 2 * 60 * 60 * 1000;    // 2 hours

// Development mode: 3 minutes (for testing)
// Production mode: 2 hours (actual)
```

## 🧪 Testing

### Development Mode

```bash
# Set environment
NODE_ENV=development

# Notifications will be sent every 3 minutes instead of 2 hours
# Perfect for testing!
```

### Test Flow

```
1. Create a shift (start: now + 5 min, end: now + 30 min)
2. Create a shift request
3. Approve the request
4. Watch console logs:
   ✓ "Scheduling alerts for shift..."
   ✓ "Shift alerts scheduled for shift..."
5. Wait for notifications:
   - First: start + 15 min
   - Second: first + 3 min (dev mode)
   - Third: second + 3 min (dev mode)
```

## 🐛 Troubleshooting

### Problem: Notifications not sending

**Quick Checks:**
```bash
# 1. Redis running?
redis-cli ping
# Should return: PONG

# 2. Check scheduled jobs
redis-cli KEYS alert:shift:*

# 3. Check recipients cache
redis-cli GET shift:recipients:<shiftId>

# 4. Check console logs
# Look for "Scheduling alerts for shift..." message
```

### Problem: Duplicate notifications

**Solution:**
- Check `alertsScheduled` flag is set to `true` after approval
- Ensure only one approval per shift

### Problem: Notifications continue after cancellation

**Solution:**
- Verify `removeShiftAlerts()` is called in `cancelShift()`
- Check `alertsScheduled` is reset to `false`

## 📊 Monitoring

### Console Logs

```typescript
// Scheduling
✓ "Scheduling alerts for shift <id>"
✓ "Successfully scheduled alerts for shift <id>"

// Processing
✓ "Processing SHIFT_ALERT alert for shift <id>"
✓ "Email to notify: user@example.com"
✓ "Successfully sent notification to user <id>"

// Cleanup
✓ "Removed shift alerts for cancelled shift <id>"
✓ "Shift <id> has ended, cleaning up..."
```

### Success Metrics

```
Alert Worker Stats (Last Hour):
  Total Notifications: 150
  Successful: 145
  Failed: 5
  Success Rate: 96.67%
```

## 🔍 Redis Commands

```bash
# List all scheduled shift alerts
redis-cli KEYS alert:shift:*

# Check specific shift's recipients
redis-cli GET shift:recipients:<shiftId>

# View all keys
redis-cli KEYS *

# Clear all data (use carefully!)
redis-cli FLUSHDB
```

## 💡 Best Practices

### ✅ DO:

```typescript
// Always set alertsScheduled flag
await tx.shift.update({
  data: {
    assignedToId: userId,
    alertsScheduled: true  // ✅
  }
});

// Always cleanup on cancellation
await removeShiftAlerts(shiftId);  // ✅
await tx.shift.update({
  data: {
    status: ShiftStatus.CANCELLED,
    alertsScheduled: false  // ✅
  }
});

// Handle errors gracefully
try {
  await scheduleShiftAlerts(shiftId);  // ✅
} catch (error) {
  console.error('Failed to schedule:', error);
  // Don't fail the approval
}
```

### ❌ DON'T:

```typescript
// Don't forget alertsScheduled flag
await tx.shift.update({
  data: {
    assignedToId: userId
    // ❌ Missing alertsScheduled
  }
});

// Don't skip cleanup
await tx.shift.update({
  data: {
    status: ShiftStatus.CANCELLED
    // ❌ Missing removeShiftAlerts() call
    // ❌ Missing alertsScheduled reset
  }
});

// Don't let scheduling errors block approval
await scheduleShiftAlerts(shiftId);  // ❌ No error handling
// If this fails, approval fails too!
```

## 🚀 Quick Start

### 1. Ensure Dependencies

```bash
# Redis must be running
redis-server

# Install dependencies
npm install
```

### 2. Configure Environment

```env
REDIS_URL=redis://localhost:6379
FIREBASE_ADMIN_CREDENTIALS=./firebase-admin.json
```

### 3. Start Application

```bash
npm run dev
```

### 4. Test the System

```bash
# 1. Create a shift via API
POST /api/shifts

# 2. Create a shift request
POST /api/shift-requests

# 3. Approve the request
POST /api/shift-requests/:id/approve

# 4. Watch console for:
"Shift alerts scheduled for shift <id>"

# 5. Check Redis:
redis-cli KEYS alert:shift:*
```

## 📚 Additional Resources

- **Full Documentation**: `SHIFT_NOTIFICATION_GUIDE.md`
- **System README**: `README.md`
- **Prisma Schema**: `prisma/schema.prisma`

## 🆘 Support

যদি কোনো সমস্যা হয়:

1. Check console logs for errors
2. Verify Redis is running
3. Check Firebase credentials
4. Review database `alertsScheduled` flag
5. See full documentation in `SHIFT_NOTIFICATION_GUIDE.md`

---

**Last Updated**: 2025-11-25  
**Version**: 2.0 (2-hour intervals)

# Automated Alert System Documentation

## Overview

The Automated Alert System is designed to send notifications for shifts at specific intervals:
1. First notification: 15 minutes after shift start
2. Subsequent notifications: Every 2 hours until shift end

## How It Works

**Note:** This system is compatible with BullMQ v3+. The deprecated `QueueScheduler` is not used; repeatable jobs are automatically handled by the Worker.

### Components

1. **BullMQ Queue (`alert.queue.ts`)**
   - Handles job scheduling and processing
   - Uses Redis as the backend for reliable job persistence

2. **Alert Service (`alert.service.ts`)**
   - Schedules notifications for shifts
   - Caches recipient lists in Redis
   - Handles timing calculations

3. **Alert Worker (`alert.worker.ts`)**
   - Processes scheduled notifications
   - Retrieves recipients from cache or database
   - Sends notifications via Firebase Cloud Messaging

4. **Redis Cache (`alert.cash.ts`)**
   - Caches shift recipient lists
   - Improves performance by reducing database queries
   - Operates in a best-effort manner (falls back to DB if Redis is unavailable)

### Notification Timing Logic

#### First Notification (Start + 15min)
```typescript
const FIFTEEN_MINUTES = 15 * 60 * 1000; // 15 minutes in milliseconds
const firstNotificationTime = new Date(shift.startTime.getTime() + FIFTEEN_MINUTES);
```

#### Subsequent Notifications (Every 2 Hours)
```typescript
const TWO_HOURS = 2 * 60 * 60 * 1000; // 2 hours in milliseconds
```

### Flow Example

1. When a shift is created:
   ```
   Shift Start: 9:00 AM
   First Alert: 9:15 AM (Start + 15min)
   Next Alerts: 11:15 AM, 1:15 PM, 3:15 PM, 5:15 PM, etc. (Every 2 hours)
   Shift End: 8:00 PM (No alerts after this)
   ```

2. The system:
   - Schedules a repeatable job with BullMQ
   - Caches the recipient list in Redis
   - Sends notifications via Firebase
   - Automatically stops at shift end time

## Setup Requirements

1. **Redis Server**
   - Required for BullMQ job scheduling
   - Used for recipient list caching
   - Default connection: localhost:6379

2. **Environment Variables**
   ```
   REDIS_URL=redis://localhost:6379
   FIREBASE_ADMIN_CREDENTIALS=path/to/serviceAccount.json
   ```

## Caching System

### Redis Keys Format
- Recipients Cache: `shift:recipients:<shiftId>`
- Job Keys: `alert:shift:<shiftId>`

### Cache Operations
```typescript
// Set recipients
await setRecipientsCache(`shift:recipients:${shiftId}`, recipientsArray);

// Get recipients
const recipients = await getRecipientsCache(`shift:recipients:${shiftId}`);

// Clear cache
await clearRecipientsCache(`shift:recipients:${shiftId}`);
```

## Error Handling

1. **Redis Unavailability**
   - Cache operations gracefully degrade
   - System falls back to database queries
   - Jobs persist and retry automatically

2. **Timing Edge Cases**
   - Handles shifts that started in the past
   - Skips scheduling if first notification would be after shift end
   - Adjusts notification timing for ongoing shifts

## Troubleshooting

### Common Issues

1. **Missing Redis Connection**
   - Error: `ECONNREFUSED 127.0.0.1:6379`
   - Solution: Ensure Redis server is running

2. **No Notifications**
   - Check shift times are correct
   - Verify recipients are properly assigned
   - Check Redis cache with: `get shift:recipients:<shiftId>`

3. **Cache Miss**
   - Normal if Redis was unavailable during scheduling
   - System will fall back to database query
   - Can manually rebuild cache by updating shift

### Debugging Commands

```bash
# Check Redis connection
redis-cli ping

# View cached recipients for a shift
redis-cli get shift:recipients:<shiftId>

# List all scheduled jobs
redis-cli keys alert:shift:*

# Clear all caches (if needed)
redis-cli FLUSHDB
```

## Best Practices

1. **Shift Management**
   - Always use UTC times for shifts
   - Include buffer time for shift end
   - Update shifts through proper API endpoints

2. **Monitoring**
   - Watch for Redis connection errors
   - Monitor notification delivery rates
   - Check for repeated cache misses

3. **Maintenance**
   - Regularly check Redis memory usage
   - Monitor BullMQ job queues
   - Review notification logs

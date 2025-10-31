# Automated Shift Notification System

This project implements an automated notification system for shifts using Redis + BullMQ with a Node/TypeScript backend. It will send reminders for a shift:

- First notification: 15 minutes after the shift's start time.
- Subsequent notifications: every 3 hours after that, until the shift's end time.

If Redis is unavailable the app falls back to a local polling-based implementation to keep sending alerts.

## Key concepts

- Shift time fields
  - `date` (DateTime): the date of the shift
  - `startTime` (DateTime): the precise start timestamp for the shift
  - `endTime` (DateTime): the precise end timestamp for the shift

- Recipients
  - The assigned user (`assignedToId`) and any users with an approved `ShiftRequest` are notified.

- Scheduling
  - A repeatable job is scheduled to start at `startTime + 15 minutes` and repeat every 3 hours until `endTime`.
  - Jobs check the shift's `endTime` before sending notifications and will skip if the shift has already ended.

## Files of interest

- `src/utils/AutomatedAlertSystem/alert.queue.ts` — BullMQ queue configuration
- `src/utils/AutomatedAlertSystem/alert.worker.ts` — Worker that sends notifications
- `src/utils/AutomatedAlertSystem/alert.service.ts` — Scheduling helpers (add/remove repeatable jobs)
- `src/utils/AutomatedAlertSystem/scheduler.ts` — Kickstarts scheduling when server starts (if applicable)
- `src/utils/AutomatedAlertSystem/startup.ts` — Decides between BullMQ or fallback based on Redis availability
- `src/utils/AutomatedAlertSystem/fallback.ts` — Polling fallback implementation (runs checks every minute)
- `src/app/modules/Shift/shift.service.ts` — Shift creation/update hooks that schedule/reschedule alerts

## Prerequisites

- Node.js (v18+ recommended)
- Redis server reachable from the app
- npm (or yarn)

## Environment variables

Add a `.env` file at project root (example values):

```
NODE_ENV=development
PORT=7007

# Redis
REDIS_HOST=127.0.0.1
REDIS_PORT=6379

# Prisma / DATABASE_URL etc.
DATABASE_URL="postgresql://user:pass@host:5432/db?schema=public"
```

Notes:
- Make sure `REDIS_HOST` does not contain the port. `REDIS_HOST=127.0.0.1` and `REDIS_PORT=6379` are separate values.
- Avoid accidental quotes/comments in the `.env` lines in a way that the parser misreads (keep them simple `KEY=value`).

## Installation

Run the usual setup:

```bash
# from project root
npm install
# generate prisma client
npm run postinstall
```

## Running the server (development)

Start a local Redis server (example on macOS/Homebrew or Linux):

```bash
# start Redis (platform-specific)
redis-server &
# check connection
redis-cli ping  # should reply PONG
```

Then start the server:

```bash
npm run dev
```

The server will:

- attempt to connect to Redis on startup
- if Redis is available it will initialize BullMQ queue(s) and worker(s)
- if Redis is unavailable it will initialize the fallback polling system (in `src/utils/AutomatedAlertSystem/fallback.ts`)

## How the scheduling works (summary)

1. When a shift is created (or updated), the code attempts to schedule a repeatable job using BullMQ:
   - The job is scheduled to start at `startTime + 15 minutes`.
   - The repeat interval is 3 hours (`repeat.every = 3 hours`).
   - The repeat job is given an `endDate` of the shift's `endTime` so BullMQ stops scheduling after the shift ends.

2. When a worker processes a job, it re-checks the shift's `endTime` and other conditions before sending notifications. If the shift has ended, the job is skipped.

3. If Redis is not available, the fallback scheduler scans the DB every minute and sends notifications when the timing conditions match.

## Testing the flow

1. Start Redis and the server (see above).
2. Create a test shift with `startTime` in the near future and an `endTime` after that (use ISO timestamps). Example payload (POST to your shift creation endpoint):

```json
{
  "name": "Day Shift",
  "description": "Regular daily shift",
  "date": "2025-10-31T00:00:00.000Z",
  "startTime": "2025-10-31T02:30:00.000Z",
  "endTime": "2025-10-31T08:00:00.000Z",
  "location": "Main Office",
  "department": "Operations",
  "maxSlots": 5
}
```

3. Watch server logs for job scheduling messages and worker executions:

- Successful scheduling: logs like `Job scheduled: alert:shift:<shiftId>` or similar
- Worker logs when processing: `Alert job completed:` or `Shift <id> has ended, skipping notification` etc.

4. Verify notifications in DB (notifications table) or that FCM (or email) was attempted by checking NotificationServices logs.

## Troubleshooting common Redis issue (ENOTFOUND 6379)

Error symptom:

```
Error: getaddrinfo ENOTFOUND 6379
    at GetAddrInfoReqWrap.onlookupall [as oncomplete] (node:dns:120:26)
  hostname: '6379'
```

Cause: The Redis host/port were misconfigured such that the port value was passed as the hostname (or `REDIS_HOST` contains the port or stray characters).

Fixes:

1. Ensure separate env vars for host and port:
   - `REDIS_HOST=127.0.0.1`
   - `REDIS_PORT=6379`

2. Remove trailing comments or extra characters in the `.env` on the same line. For example, don't write `REDIS_HOST=127.0.0.1  # comment` — some parsers will include the comment.

3. Test Redis reachability:

```bash
redis-cli -h 127.0.0.1 -p 6379 ping
```

If that returns `PONG` the host/port are correct.

## Optional: Inspecting jobs / queue

- Use `redis-cli` to inspect keys and lists used by BullMQ (advanced). Repeatable job keys are stored with `bull:` prefix by default.
- Optionally install a GUI like Bull Board or Arena to inspect jobs in the queue.

## Next steps / Improvements

- Add comprehensive unit/integration tests that spin up a test Redis instance (or a Redis mock) and verify scheduling behavior.
- Add optional metrics/monitoring and alerts for failed jobs.
- Provide a management endpoint to list/cancel scheduled shift-alert jobs.

## Contact

If you want, I can also:

- Add a small test script that creates a shift and waits for the first notification (useful for CI/manual testing)
- Add Bull Board UI wiring for job inspection
- Implement removal of jobs on shift deletion (if not already present)

---

README generated to explain setup and how the automated alert system works.
# API Documentation



## Table of Contents
- [Auth Routes](#auth-routes)


## Auth Routes
- **POST /auth/login**: Login a user
- **POST /auth/logout**: Logout a user
- **GET /auth/get-me**: Retrieve the profile of the logged-in user
- **PUT /auth/change-password**: Change the password of the logged-in user
- **POST /auth/forgot-password**: Initiate password reset process
- **POST /auth/reset-password**: Complete password reset process

## User Routes
- **POST /users**: Create a new user
- **POST /users/create-admin**: Create a new admin user
- **GET /users**: Retrieve all users
- **GET /users/:id**: Retrieve a single user by ID
- **PUT /users/:id**: Update a user by ID
- **DELETE /users/:id**: Delete a user by ID



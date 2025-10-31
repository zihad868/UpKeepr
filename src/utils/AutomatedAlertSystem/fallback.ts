import { NotificationServices } from "../../app/modules/Notification/notification.service";
import prisma from "../../shared/prisma";

// Fallback implementation using periodic DB scans instead of Redis/BullMQ
export class AlertSystemFallback {
  private static instance: AlertSystemFallback;
  private checkInterval: NodeJS.Timeout | null = null;
  private static SCAN_INTERVAL = 60000; // 1 minute

  private constructor() {}

  static getInstance(): AlertSystemFallback {
    if (!AlertSystemFallback.instance) {
      AlertSystemFallback.instance = new AlertSystemFallback();
    }
    return AlertSystemFallback.instance;
  }

  async start() {
    console.log("Starting fallback alert system (no Redis)");
    // Initial check
    await this.checkShifts();

    // Schedule periodic checks
    this.checkInterval = setInterval(
      () => this.checkShifts().catch(console.error),
      AlertSystemFallback.SCAN_INTERVAL
    );
  }

  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private async checkShifts() {
    const now = new Date();
    const FIFTEEN_MINUTES = 15 * 60 * 1000;
    const THREE_HOURS = 3 * 60 * 60 * 1000;

    try {
      // Select active shifts which have started at least 15 minutes ago and not ended yet.
      // We'll apply precise timing/filtering per-shift below.
      const shifts = await prisma.shift.findMany({
        where: {
          AND: [
            { endTime: { gt: now } },
            { startTime: { lte: new Date(now.getTime() - FIFTEEN_MINUTES) } },
          ],
        },
        include: {
          assignedTo: true,
          requests: {
            where: { status: "APPROVED" },
            include: { user: true },
          },
        },
      });

      for (const shift of shifts) {
        const recipients = new Set<string>();

        // Add assigned user
        if (shift.assignedToId) {
          recipients.add(shift.assignedToId);
        }

        // Add users with approved requests
        for (const request of shift.requests) {
          recipients.add(request.userId);
        }

        // Determine if we should send a notification now:
        // - First notification: when now >= startTime + 15min
        // - Subsequent: every 3 hours after that. We'll trigger if the time since (start+15min)
        //   modulo 3 hours is within our scan interval so we don't spam.
        const startPlus15 = new Date(
          shift.startTime.getTime() + FIFTEEN_MINUTES
        );
        const delta = now.getTime() - startPlus15.getTime();
        if (delta < 0) continue; // not yet time for first reminder

        // trigger window: within one scan interval
        const scanWindow = AlertSystemFallback.SCAN_INTERVAL;
        const mod = delta % THREE_HOURS;
        if (mod > scanWindow) {
          // not within the trigger window for a repeated reminder
          continue;
        }

        // Send notifications to all recipients
        for (const userId of Array.from(recipients)) {
          try {
            const user = await prisma.user.findUnique({
              where: { id: userId },
            });
            if (!user) continue;

            // Create DB records in a transaction, then send FCM
            await prisma.$transaction(async (tx) => {
              await tx.notification.create({
                data: {
                  userId,
                  shiftId: shift.id,
                  notificationType: "SHIFT_ALERT",
                },
              });

              await tx.alertNotification.create({
                data: {
                  userId,
                  note: `Shift ${shift.name} is in progress`,
                },
              });
            });

            // Send FCM if token available (non-blocking on DB)
            try {
              await NotificationServices.alertNotification(
                user.id,
                shift.id,
                "SHIFT_ALERT",
                user.fcmToken || undefined
              );
            } catch (err) {
              console.warn("Failed to send FCM for user", user.id, err);
            }
          } catch (err) {
            console.error(
              "Failed to send notification to user",
              userId,
              "for shift",
              shift.id,
              err
            );
          }
        }
      }
    } catch (err) {
      console.error("Failed to check shifts:", err);
    }
  }
}

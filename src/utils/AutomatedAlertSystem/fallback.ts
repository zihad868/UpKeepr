import { PrismaClient } from "@prisma/client";
import { NotificationServices } from "../../app/modules/Notification/notification.service";

const prisma = new PrismaClient();

// Fallback implementation using node-cron instead of Redis/BullMQ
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
      // Find active shifts that need notifications
      const shifts = await prisma.shift.findMany({
        where: {
          AND: [
            { endTime: { gt: now } }, // Not ended
            {
              OR: [
                // First notification (15min after start)
                {
                  startTime: {
                    lte: new Date(now.getTime() - FIFTEEN_MINUTES),
                  },
                },
                // Subsequent notifications (every 3 hours)
                {
                  startTime: {
                    lte: new Date(now.getTime() - THREE_HOURS),
                  },
                },
              ],
            },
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

        // Send notifications to all recipients
        for (const userId of Array.from(recipients)) {
          try {
            const user = await prisma.user.findUnique({
              where: { id: userId },
            });
            if (!user) continue;

            await prisma.$transaction(async (tx) => {
              // Create notification record and send FCM
              await NotificationServices.createNotification(
                tx as any,
                userId,
                shift.id,
                "SHIFT_ALERT",
                user.fcmToken || undefined
              );

              // Create alert notification record
              await tx.alertNotification.create({
                data: {
                  userId,
                  note: `Shift ${shift.name} is in progress`,
                },
              });
            });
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

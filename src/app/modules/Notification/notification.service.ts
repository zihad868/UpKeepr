import { Prisma } from "@prisma/client";
import admin from "../../../helpers/firebase/firebase";
import prisma from "../../../shared/prisma";

const createNotification = async (
  tx: Prisma.TransactionClient,
  userId: string,
  shiftId: string,
  notificationType: string,
  fcmToken?: string
) => {
  const notification = await tx.notification.create({
    data: {
      userId,
      shiftId,
      notificationType,
    },
  });

  console.log("notification");

  if (!fcmToken) {
    console.log("Fcm token null");
    return {
      message: "Fcm token null",
      notification,
    };
  }

  const message = {
    notification: {
      title: "",
      body: "",
    },
    data: {
      userId: userId,
    },
    android: {
      notification: {
        channelId: "default_channel",
        sound: "notification_sound",
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "notification_sound.aiff",
        },
      },
    },
    token: fcmToken,
  };

  try {
    await admin.messaging().send(message);
    return notification;
  } catch (error) {
    console.error("FCM send error:", error);
    return notification;
  }
};

const alertNotification = async (
  userId: string,
  shiftId: string,
  notificationType: string,
  fcmToken?: string,
  managerId?: string
) => {
  console.log("notification");

  if (!fcmToken) {
    console.log("Fcm token null");
    return {
      message: "Fcm token null",
      userId,
      shiftId,
      notificationType,
    };
  }

  const message = {
    notification: {
      title: "Shift Alert Notification",
      body: `You have a ${notificationType} alert for shift ${shiftId}`,
    },
    data: {
      professionalId: userId,
      shiftId: shiftId,
      notificationType: notificationType,
      managerId: managerId || "",
    },
    android: {
      notification: {
        channelId: "default_channel",
        sound: "notification_sound",
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "notification_sound.aiff",
        },
      },
    },
    token: fcmToken,
  };

  try {
    await admin.messaging().send(message);
    console.log(`Notification sent to user ${userId} for shift ${shiftId}`);
    return { userId, shiftId, notificationType };
  } catch (error) {
    console.error("FCM send error:", error);
    return { userId, shiftId, notificationType };
  }
};

const getProfessionalNotifications = async (userId: string, query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = { userId: userId };

  const totalCount = await prisma.notification.count({
    where: whereConditions,
  });

  const shifts = await prisma.notification.findMany({
    where: whereConditions,
    orderBy: {
      createdAt: "desc",
    },
    select: {
      notificationType: true,
      isRead: true,
      shift: {
        select: {
          name: true,
          description: true,
          date: true,
          startTime: true,
          endTime: true,
          location: true,
          department: true,
          moneyPaid: true,
        },
      },
    },
    skip,
    take,
  });

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
    },
    data: shifts,
  };
};

export const NotificationServices = {
  createNotification,
  alertNotification,
  getProfessionalNotifications,
};

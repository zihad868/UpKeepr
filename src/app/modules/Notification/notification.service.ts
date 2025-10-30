import { Prisma } from "@prisma/client";
import admin from "../../../helpers/firebase/firebase";

const createNotification = async (
  tx: Prisma.TransactionClient,
  userId: string,
  shiftId: string,
  notificationType: string,
  receiverId: string,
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
      userId: receiverId,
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

export const NotificationServices = {
  createNotification,
};

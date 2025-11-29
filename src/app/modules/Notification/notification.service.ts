import { Prisma } from "@prisma/client";
import admin from "../../../helpers/firebase/firebase";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import httpStatus from "http-status";

const createNotification = async (
  tx: Prisma.TransactionClient,
  userId: string,
  shiftId: string,
  notificationType: string,
  fcmTokens?: string[],
  managerId?: string
) => {
  const notification = await tx.notification.create({
    data: {
      userId,
      shiftId,
      notificationType,
      managerId,
    },
  });

  console.log("notification created");

  if (!fcmTokens || fcmTokens.length === 0) {
    console.log("Fcm token null or empty");
    return {
      message: "Fcm token null or empty",
      notification,
    };
  }

  const message = {
    notification: {
      title: "Shift Notification",
      body: `You have a ${notificationType} notification for shift ${shiftId}`,
    },
    data: {
      userId,
      shiftId,
      notificationType,
      notificationId: notification.id,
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
    tokens: fcmTokens, // Changed from 'token' to 'tokens'
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);

    console.log(`Successfully sent ${response.successCount} notifications`);

    if (response.failureCount > 0) {
      console.log(`Failed to send ${response.failureCount} notifications`);
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.error(
            `Failed to send to token ${fcmTokens[idx]}:`,
            resp.error
          );
        }
      });
    }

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
  fcmTokens?: string[],
  managerId?: string
) => {
  console.log("notification");

  if (!fcmTokens || fcmTokens.length === 0) {
    console.log("Fcm token null or empty");
    return {
      message: "Fcm token null or empty",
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
    tokens: fcmTokens,
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);

    console.log(`Successfully sent ${response.successCount} notifications`);
    console.log(`Failed to send ${response.failureCount} notifications`);

    // Log any failures
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.error(
            `Failed to send to token ${fcmTokens[idx]}:`,
            resp.error
          );
        }
      });
    }

    return {
      userId,
      shiftId,
      notificationType,
      successCount: response.successCount,
      failureCount: response.failureCount,
    };
  } catch (error) {
    console.error("FCM send error:", error);
    return {
      userId,
      shiftId,
      notificationType,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};

const notifyToManager = async (
  shiftId: string,
  notificationType: string,
  fcmTokens?: string[]
) => {
  console.log("notification");

  if (!fcmTokens || fcmTokens.length === 0) {
    console.log("Fcm token null or empty");
    return {
      message: "Fcm token null or empty",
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
      shiftId: shiftId,
      notificationType: notificationType,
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
    tokens: fcmTokens,
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);

    console.log(`Successfully sent ${response.successCount} notifications`);
    console.log(`Failed to send ${response.failureCount} notifications`);

    // Log any failures
    if (response.failureCount > 0) {
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          console.error(
            `Failed to send to token ${fcmTokens[idx]}:`,
            resp.error
          );
        }
      });
    }

    return {
      shiftId,
      notificationType,
      successCount: response.successCount,
      failureCount: response.failureCount,
    };
  } catch (error) {
    console.error("FCM send error:", error);
    return {
      shiftId,
      notificationType,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
};

const getProfessionalNotifications = async (userId: string, query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {
    userId: userId,
    notificationType: {
      in: ["SHIFT_REQUEST_REJECTED", "SHIFT_REQUEST_APPROVED"],
    },
  };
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

const createAlertNotification = async (
  professionalId: string,
  managerId: string,
  shiftId: string,
  note: string
) => {
  const manager = await prisma.user.findUnique({
    where: {
      id: managerId,
    },
  });

  if (!manager) {
    throw new ApiError(httpStatus.NOT_FOUND, "Manager not found");
  }

  const shift = await prisma.shift.findUnique({
    where: {
      id: shiftId,
    },
  });

  if (!shift) {
    throw new ApiError(httpStatus.NOT_FOUND, "Shift not found");
  }

  const notification = await prisma.alertNotification.create({
    data: {
      managerId,
      professionalId,
      shiftId,
      note,
    },
  });

  // Send notification to manager
  const response = await notifyToManager(
    shiftId,
    "SHIFT ISSUE",
    manager.fcmTokens
  );

  return { notification, response };
};

const getDiscrepancyNotification = async (managerId: string, query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = { managerId: managerId };

  // Get total count from both notification types
  const totalAlertCount = await prisma.alertNotification.count({
    where: whereConditions,
  });

  const totalShiftRequestCount = await prisma.notification.count({
    where: {
      managerId: managerId,
      notificationType: { in: ["REQUEST_SHIFT", "CANCELLED_SHIFT"] },
    },
  });

  const totalCount = totalAlertCount + totalShiftRequestCount;

  // Fetch alert notifications (discrepancies)
  const alertNotifications = await prisma.alertNotification.findMany({
    where: whereConditions,
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      createdAt: true,
      note: true, // Include note field
      shift: {
        select: {
          id: true,
          name: true,
          description: true,
          date: true,
          startTime: true,
          endTime: true,
          location: true,
          department: true,
          moneyPaid: true,
          status: true,
          maxSlots: true,
          filledSlots: true,
        },
      },
      professional: {
        select: {
          name: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
          company: true,
          branch: true,
          experience: true,
          joiningDate: true,
          leavingDate: true,
          workLocation: true,
          employmentType: true,
          address: true,
          staffCode: true,
          designation: true,
          department: true,
          signature: true,
        },
      },
    },
    skip,
    take,
  });

  // Fetch shift request notifications
  const shiftNotifications = await prisma.notification.findMany({
    where: {
      managerId: managerId,
      notificationType: { in: ["REQUEST_SHIFT", "CANCELLED_SHIFT"] },
    },
    select: {
      id: true,
      createdAt: true,
      notificationType: true,
      shift: {
        select: {
          id: true,
          name: true,
          description: true,
        },
      },
      user: {
        select: {
          name: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
          // Include additional professional fields if available
          company: true,
          branch: true,
          experience: true,
          joiningDate: true,
          leavingDate: true,
          workLocation: true,
          employmentType: true,
          address: true,
          staffCode: true,
          designation: true,
          department: true,
          signature: true,
        },
      },
    },
    skip,
    take,
  });

  // Transform and combine both notification types with consistent professional field
  const combinedNotifications = [
    ...alertNotifications.map((notification) => ({
      id: notification.id,
      type: "ALERT",
      notificationType: "ALERT",
      createdAt: notification.createdAt,
      note: notification.note, // Include note for alert notifications
      shift: notification.shift,
      professional: notification.professional, // Already in professional format
    })),
    ...shiftNotifications.map((notification) => ({
      id: notification.id,
      type: "SHIFT_REQUEST",
      notificationType: notification.notificationType,
      createdAt: notification.createdAt,
      note: null, // Shift requests typically don't have notes
      shift: notification.shift,
      professional: {
        name: notification.user.name,
        email: notification.user.email,
        phoneNumber: notification.user.phoneNumber,
        profileImage: notification.user.profileImage,
        company: notification.user.company,
        branch: notification.user.branch,
        experience: notification.user.experience,
        joiningDate: notification.user.joiningDate,
        leavingDate: notification.user.leavingDate,
        workLocation: notification.user.workLocation,
        employmentType: notification.user.employmentType,
        address: notification.user.address,
        staffCode: notification.user.staffCode,
        designation: notification.user.designation,
        department: notification.user.department,
        signature: notification.user.signature,
      },
    })),
  ];

  // Sort combined notifications by creation date
  combinedNotifications.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Apply pagination to combined results
  const paginatedNotifications = combinedNotifications.slice(skip, skip + take);

  console.log("Combined notifications count:", combinedNotifications.length);
  console.log("Paginated notifications:", paginatedNotifications);

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
      alertCount: totalAlertCount,
      shiftRequestCount: totalShiftRequestCount,
    },
    data: paginatedNotifications,
  };
};

export const NotificationServices = {
  createNotification,
  alertNotification,
  getProfessionalNotifications,
  createAlertNotification,
  getDiscrepancyNotification,
};

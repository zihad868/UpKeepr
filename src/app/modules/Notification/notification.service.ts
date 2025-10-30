import prisma from "../../../shared/prisma";

const createNotification = async (payload: any) => {
  const data = {};
  const notification = await prisma.notification.create({
    data: payload,
  });
  return notification;
};

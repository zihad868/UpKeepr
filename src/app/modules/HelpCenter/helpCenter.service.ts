import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { sendEmail } from "../../utils/sendEmail";
import { helpCenter } from "../../utils/helpCenter";

interface IHelpCenter {
  title: string;
  report: string;
}

// Example service function
const createHelpCenter = async (userId: string, data: IHelpCenter) => {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found!");
  }

  try {
    await sendEmail(
      `Help Center - ${data.title}`,
      `${process.env.EMAIL_USER}`,
      helpCenter(user.name, data.title, data.report)
    );
  } catch (emailError) {
    console.error("Failed to send OTP email:", emailError);
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to send OTP email"
    );
  }
};

export const HelpCenterService = { createHelpCenter };

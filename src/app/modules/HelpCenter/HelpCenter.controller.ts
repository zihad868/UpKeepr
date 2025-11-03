import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { HelpCenterService } from "./helpCenter.service";

const helpCenter = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const helpCenter = await HelpCenterService.createHelpCenter(userId, req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Request send successfully",
    data: helpCenter,
  });
});

export const helpCenterController = {
  helpCenter,
};

import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { ShiftServices } from "./shift.service"

const createShift = catchAsync(async (req, res) => {
  const body = {
    createdById: req.user.id,
    ...req.body,
  };
  const shift = await ShiftServices.createShift( body)

  sendResponse(res, {
    statusCode: 200,
    message: "Shift created successfully",
    data: shift,
  })
})

const getAllShifts = catchAsync(async (req, res) => {
  const shifts = await ShiftServices.getAllShifts(req.query)

  sendResponse(res, {
    statusCode: 200,
    message: "Shifts retrieved successfully",
    data: shifts,
  })
})

const getSingleShift = catchAsync(async (req, res) => {
  const shift = await ShiftServices.getSingleShift(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Shift retrieved successfully",
    data: shift,
  })
})

const updateShift = catchAsync(async (req, res) => {
  const shift = await ShiftServices.updateShift(req.params.id, req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "Shift updated successfully",
    data: shift,
  })
})
const updateShiftStartTimeEndTime = catchAsync(async (req, res) => {
  const userId = req.user.id
  const shift = await ShiftServices.updateShiftStartTimeEndTime(
    req.params.id,
    {
      ...req.body,
     userId
    }
    
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Shift updated successfully",
    data: shift,
  });
});

const deleteShift = catchAsync(async (req, res) => {
  const shift = await ShiftServices.deleteShift(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Shift deleted successfully",
    data: shift,
  })
})

export const ShiftControllers = {
  createShift,
  getAllShifts,
  getSingleShift,
  updateShift,
  deleteShift,
  updateShiftStartTimeEndTime
}

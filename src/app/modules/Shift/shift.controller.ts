import ApiError from "../../../errors/ApiErrors";
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { createShift, ShiftServices } from "./shift.service"

export const createShiftHandler = catchAsync(async (req, res) => {
  const raw = req.body;

  // ---------- Allow bulk create ----------
  const payloads = Array.isArray(raw) ? raw : [raw];

  const results = await Promise.all(
    payloads.map(item =>
      ShiftServices.createShift({
        ...item,
        createdById: req.user.id,
      })
    )
  );

  sendResponse(res, {
    statusCode: Array.isArray(raw) ? 201 : 200,
    message: Array.isArray(raw)
      ? `${results.length} shifts created`
      : 'Shift created successfully',
    data: Array.isArray(raw) ? results : results[0],
  });
});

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

const getMyShiftsByDate = catchAsync(async (req, res) => {
  const { date } = req.query; // Expected format: YYYY-MM-DD (e.g., "2025-11-13")

  if (!date || typeof date !== 'string') {
    throw new ApiError(400, "Date query parameter is required (format: YYYY-MM-DD)");
  }

  // Validate date format (basic ISO date check)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ApiError(400, "Invalid date format. Use YYYY-MM-DD.");
  }

  const shifts = await ShiftServices.getMyShiftsByDate(req.user.id, date);

  sendResponse(res, {
    statusCode: 200,
    message: "Shifts retrieved successfully",
    data: shifts,
  });
});

export const ShiftControllers = {
  createShift,
  getAllShifts,
  getSingleShift,
  updateShift,
  deleteShift,
  updateShiftStartTimeEndTime,
  getMyShiftsByDate,  
}

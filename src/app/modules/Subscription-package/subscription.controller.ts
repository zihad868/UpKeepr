import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { subscriptionPackageService } from "./subscription.service";
import httpStatus from "http-status";

const createPackageController = catchAsync(async (req: Request, res: Response) => {
  const result = await subscriptionPackageService.createPackage(req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Subscription package created successfully",
    data: result,
  });
});

const getAllPackagesController = catchAsync(async (req: Request, res: Response) => {
  const { searchTerm, minPrice, maxPrice } = req.query;

  const filters = {
    searchTerm: searchTerm as string,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
  };

  const result = await subscriptionPackageService.getAllPackages(filters);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Packages retrieved successfully",
    data: result,
  });
});

const getPackageByIdController = catchAsync(async (req: Request, res: Response) => {
  const result = await subscriptionPackageService.getPackageById(req.params.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Package retrieved successfully",
    data: result,
  });
});

const updatePackageController = catchAsync(async (req: Request, res: Response) => {
  const result = await subscriptionPackageService.updatePackage(
    req.params.id,
    req.body
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Package updated successfully",
    data: result,
  });
});

const deletePackageController = catchAsync(async (req: Request, res: Response) => {
  const result = await subscriptionPackageService.deletePackage(req.params.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: null,
  });
});


export const subscriptionPackageController = {
  createPackageController,
  getAllPackagesController,
  getPackageByIdController,
  updatePackageController,
  deletePackageController,
};

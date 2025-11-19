import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { PackageServices } from "./package.service"

const createPackage = catchAsync(async (req, res) => {
  const package = await PackageServices.createPackage(req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "Package created successfully",
    data: package,
  })
})

const getAllPackages = catchAsync(async (req, res) => {
  const packages = await PackageServices.getAllPackages(req.query)

  sendResponse(res, {
    statusCode: 200,
    message: "Packages retrieved successfully",
    data: packages,
  })
})

const getSinglePackage = catchAsync(async (req, res) => {
  const package = await PackageServices.getSinglePackage(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Package retrieved successfully",
    data: package,
  })
})

const updatePackage = catchAsync(async (req, res) => {
  const package = await PackageServices.updatePackage(req.params.id, req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "Package updated successfully",
    data: package,
  })
})

const deletePackage = catchAsync(async (req, res) => {
  const package = await PackageServices.deletePackage(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Package deleted successfully",
    data: package,
  })
})

export const PackageControllers = {
  createPackage,
  getAllPackages,
  getSinglePackage,
  updatePackage,
  deletePackage,
}

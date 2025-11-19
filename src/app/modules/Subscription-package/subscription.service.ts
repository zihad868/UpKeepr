
import httpStatus from "http-status";
import { ISubscriptionPackage } from "./subscription.interface";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";

const createPackage = async (data: ISubscriptionPackage) => {
  // Validate required fields
  if (!data.name || !data.maxShifts || data.price === undefined) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Name, maxShifts, and price are required"
    );
  }

  // Check if package with same name exists
  const existingPackage = await prisma.subcriptionPackage.findFirst({
    where: { name: data.name },
  });

  if (existingPackage) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `Package with name "${data.name}" already exists`
    );
  }

  const package_ = await prisma.subcriptionPackage.create({
    data: {
      name: data.name,
      features: data.features || null,
      maxShifts: data.maxShifts,
      price: data.price,
      expiryDays: data.expiryDays || null,
    },
  });

  return package_;
};

const getAllPackages = async (filters?: {
  searchTerm?: string;
  minPrice?: number;
  maxPrice?: number;
}) => {
  const where: any = {};

  if (filters?.searchTerm) {
    where.name = {
      contains: filters.searchTerm,
      mode: "insensitive",
    };
  }

  if (filters?.minPrice !== undefined || filters?.maxPrice !== undefined) {
    where.price = {};
    if (filters.minPrice !== undefined) where.price.gte = filters.minPrice;
    if (filters.maxPrice !== undefined) where.price.lte = filters.maxPrice;
  }

  const packages = await prisma.subcriptionPackage.findMany({
    where,
    orderBy: { price: "asc" },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });

  return packages;
};

const getPackageById = async (id: string) => {
  const package_ = await prisma.subcriptionPackage.findUnique({
    where: { id },
    include: {
      _count: {
        select: { subscriptions: true },
      },
    },
  });

  if (!package_) {
    throw new ApiError(httpStatus.NOT_FOUND, "Package not found");
  }

  return package_;
};

const updatePackage = async (id: string, data: Partial<ISubscriptionPackage>) => {
  // Check if package exists
  const existingPackage = await prisma.subcriptionPackage.findUnique({
    where: { id },
  });

  if (!existingPackage) {
    throw new ApiError(httpStatus.NOT_FOUND, "Package not found");
  }

  // If updating name, check for duplicates
  if (data.name && data.name !== existingPackage.name) {
    const duplicateName = await prisma.subcriptionPackage.findFirst({
      where: {
        name: data.name,
        id: { not: id },
      },
    });

    if (duplicateName) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `Package with name "${data.name}" already exists`
      );
    }
  }

  const updatedPackage = await prisma.subcriptionPackage.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.features !== undefined && { features: data.features }),
      ...(data.maxShifts !== undefined && { maxShifts: data.maxShifts }),
      ...(data.price !== undefined && { price: data.price }),
      ...(data.expiryDays !== undefined && { expiryDays: data.expiryDays }),
    },
  });

  return updatedPackage;
};

const deletePackage = async (id: string) => {
  // Check if package exists
  const package_ = await prisma.subcriptionPackage.findUnique({
    where: { id },
    include: {
      subscriptions: {
        where: { isActive: true },
      },
    },
  });

  if (!package_) {
    throw new ApiError(httpStatus.NOT_FOUND, "Package not found");
  }

  // Check if package has active subscriptions
  if (package_.subscriptions.length > 0) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Cannot delete package with active subscriptions"
    );
  }

  await prisma.subcriptionPackage.delete({
    where: { id },
  });

  return { message: "Package deleted successfully" };
};

export const subscriptionPackageService = {
  createPackage,
  getAllPackages,
  getPackageById,
  updatePackage,
  deletePackage,
};
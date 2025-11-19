import { Package } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors"

const createPackage = async (payload: Package) => {
  const package = await prisma.package.create({
    data: payload,
  });
  return package;
};

const getAllPackages = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.package.count({
    where: whereConditions,
  });

  const packages = await prisma.package.findMany({
    where: whereConditions,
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
    data: packages,
  };
};

const getSinglePackage = async (id: string) => {
  const package = await prisma.package.findUnique({
    where: {
      id,
    },
  });

  if (!package) {
    throw new ApiError(400, "Package not found");
  }

  return package;
};

const updatePackage = async (id: string, payload: Partial<Package>) => {
  const package = await prisma.package.update({
    where: {
      id,
    },
    data: payload,
  });

  return package;
};

const deletePackage = async (id: string) => {
  const package = await prisma.package.findUnique({
    where: {
      id,
    },
  });

  if (!package) {
    throw new ApiError(400, "Package not found");
  }

  await prisma.package.delete({
    where: {
      id,
    },
  });

  return package;
};

export const PackageServices = {
  createPackage,
  getAllPackages,
  getSinglePackage,
  updatePackage,
  deletePackage,
};
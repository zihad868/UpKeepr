import { Request, Response } from "express";
import { SubcriptionPackage, UserSubscription } from "@prisma/client";

export interface ISubscriptionPackage {
  name: string;
  features?: any;
  maxShifts: number;
  price: number;
  expiryDays?: number;
}

export interface IPurchaseSubscription {
  userId: string;
  packageId: string;
  paymentId: string;
}

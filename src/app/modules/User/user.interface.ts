import { UserRole, UserStatus } from "@prisma/client";

export interface IUserCreate {
  name: string;
  email: string;
  password: string;
  phoneNumber?: string;
  profileImage?: string;
  role?: UserRole;
  company?: string;
  branch?: string;
  experience?: string;
  department?: string;
  designation?: string;
  address?: string;
  staffCode?: string;
  signature?: string;
  workLocation?: string;
  employmentType?: string;
  joiningDate?: Date;
  leavingDate?: Date;
  fcmTokens?: string | string[];
  haveSmartId?: boolean;
  isAgreeTerms: boolean;
  isAgreeConsent: boolean;
}

export interface IUserFilterRequest {
  name?: string;
  email?: string;
  phoneNumber?: string;
  company?: string;
  department?: string;
  role?: UserRole;
  status?: string;
  searchTerm?: string;
}
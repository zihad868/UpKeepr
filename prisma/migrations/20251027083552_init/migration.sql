-- AlterTable
ALTER TABLE "Users" ADD COLUMN     "department" TEXT,
ADD COLUMN     "designation" TEXT,
ADD COLUMN     "employmentType" TEXT,
ADD COLUMN     "joiningDate" TIMESTAMP(3),
ADD COLUMN     "leavingDate" TIMESTAMP(3),
ADD COLUMN     "worlLocation" TEXT;

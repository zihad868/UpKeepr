import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { PackageControllers } from './package.controller';

const router = express.Router();

router.post('/', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), PackageControllers.createPackage);
router.get('/', PackageControllers.getAllPackages);
router.get('/:id', PackageControllers.getSinglePackage);
router.patch('/:id', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), PackageControllers.updatePackage);
router.delete('/:id', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), PackageControllers.deletePackage);

export const PackageRoutes = router;

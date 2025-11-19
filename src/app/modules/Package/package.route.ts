import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { PackageControllers } from './package.controller';

const router = express.Router();

router.post('/', auth(), PackageControllers.createPackage);
router.get('/', PackageControllers.getAllPackages);
router.get('/:id', PackageControllers.getSinglePackage);
router.patch('/:id', auth(), PackageControllers.updatePackage);
router.delete('/:id', auth(), PackageControllers.deletePackage);

export const PackageRoutes = router;

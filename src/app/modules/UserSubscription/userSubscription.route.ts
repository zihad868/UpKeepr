import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { UserSubscriptionControllers } from './userSubscription.controller';

const router = express.Router();

router.post('/', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), UserSubscriptionControllers.createUserSubscription);
router.get('/', UserSubscriptionControllers.getAllUserSubscriptions);
router.get('/:id', UserSubscriptionControllers.getSingleUserSubscription);
router.patch('/:id', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), UserSubscriptionControllers.updateUserSubscription);
router.delete('/:id', auth(UserRole.ADMIN, UserRole.SUPER_ADMIN), UserSubscriptionControllers.deleteUserSubscription);

export const UserSubscriptionRoutes = router;

import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { SubscriptionControllers } from './subscription.controller';

const router = express.Router();

router.post('/', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), SubscriptionControllers.createSubscription);
router.get('/', SubscriptionControllers.getAllSubscriptions);
router.get('/:id', SubscriptionControllers.getSingleSubscription);
router.patch('/:id', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), SubscriptionControllers.updateSubscription);
router.delete('/:id', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), SubscriptionControllers.deleteSubscription);

export const SubscriptionRoutes = router;

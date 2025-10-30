import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { FeedbackControllers } from './feedback.controller';

const router = express.Router();

router.post('/', auth(), FeedbackControllers.createFeedback);
router.get('/', FeedbackControllers.getAllFeedbacks);
router.get('/:id', FeedbackControllers.getSingleFeedback);
router.patch('/:id', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), FeedbackControllers.updateFeedback);
router.delete('/:id', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), FeedbackControllers.deleteFeedback);

export const FeedbackRoutes = router;

import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { ShiftRequestControllers } from './shiftRequest.controller';

const router = express.Router();

router.post('/', auth(), ShiftRequestControllers.createShiftRequest);
router.get('/', ShiftRequestControllers.getAllShiftRequests);
router.get('/:id', ShiftRequestControllers.getSingleShiftRequest);
router.patch('/:id', auth(), ShiftRequestControllers.updateShiftRequest);
router.delete('/:id', auth(), ShiftRequestControllers.deleteShiftRequest);

export const ShiftRequestRoutes = router;

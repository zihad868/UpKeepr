import express from 'express';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { ShiftControllers } from './shift.controller';

const router = express.Router();

router.post('/create', 
    auth(UserRole.MANAGER, 
        UserRole.SUPER_ADMIN),
        ShiftControllers.createShift);
router.get('/', ShiftControllers.getAllShifts);
router.get('/:id', ShiftControllers.getSingleShift);
router.patch('/:id',
     auth(UserRole.MANAGER, UserRole.SUPER_ADMIN),
      ShiftControllers.updateShift);
router.delete('/:id', auth(UserRole.MANAGER, UserRole.SUPER_ADMIN), ShiftControllers.deleteShift);
router.patch('/shift-start-end-time/:id',
     auth(UserRole.MANAGER, UserRole.SUPER_ADMIN, UserRole.PROFESSIONAL),
      ShiftControllers.updateShiftStartTimeEndTime);


router.get('/my-shifts/by-date', 
  auth(UserRole.MANAGER, UserRole.SUPER_ADMIN),
  ShiftControllers.getMyShiftsByDate
);

export const ShiftRoutes = router;

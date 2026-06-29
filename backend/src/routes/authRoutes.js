const express = require('express');
const router = express.Router();
const {
  loginUser,
  registerUser,
  getStaffList,
  deleteStaff,
} = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.post('/login', loginUser);
router.post('/register', protect, adminOnly, registerUser);
router.get('/staff', protect, adminOnly, getStaffList);
router.delete('/staff/:id', protect, adminOnly, deleteStaff);

module.exports = router;

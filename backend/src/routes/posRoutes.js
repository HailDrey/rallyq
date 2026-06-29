const express = require('express');
const router = express.Router();
const {
  createPayment,
  getTransactions,
  getPosStats,
} = require('../controllers/posController');
const { protect } = require('../middleware/authMiddleware');

router.post('/payment', protect, createPayment);
router.get('/transactions', protect, getTransactions);
router.get('/stats', protect, getPosStats);

module.exports = router;

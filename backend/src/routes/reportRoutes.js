const express = require('express');
const router = express.Router();
const {
  searchPlayersForRefund,
  processRefund,
  getDashboardSummary,
} = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');

router.get('/refund/search', protect, searchPlayersForRefund);
router.post('/refund', protect, processRefund);
router.get('/dashboard-summary', protect, getDashboardSummary);

module.exports = router;

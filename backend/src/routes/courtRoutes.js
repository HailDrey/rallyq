const express = require('express');
const router = express.Router();
const {
  getCourts,
  createCourt,
  updateCourtStatus,
  deleteCourt,
} = require('../controllers/courtController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

router.get('/', protect, getCourts);
router.post('/', protect, adminOnly, createCourt);
router.put('/:id/status', protect, adminOnly, updateCourtStatus);
router.delete('/:id', protect, adminOnly, deleteCourt);

module.exports = router;

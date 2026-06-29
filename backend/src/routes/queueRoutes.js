const express = require('express');
const router = express.Router();
const {
  getQueue,
  assignToCourt,
  finishMatch,
  reorderQueue,
  removeFromQueue,
} = require('../controllers/queueController');
const { protect } = require('../middleware/authMiddleware');

router.get('/', protect, getQueue);
router.post('/assign', protect, assignToCourt);
router.post('/finish', protect, finishMatch);
router.post('/reorder', protect, reorderQueue);
router.delete('/:id', protect, removeFromQueue);

module.exports = router;

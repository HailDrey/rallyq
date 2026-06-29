const Court = require('../models/Court');

// @desc    Get all courts
// @route   GET /api/courts
// @access  Private
const getCourts = async (req, res) => {
  try {
    const courts = await Court.find({})
      .populate('currentPlayers')
      .sort({ courtNumber: 1 });
    res.json(courts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a new court
// @route   POST /api/courts
// @access  Private/Admin
const createCourt = async (req, res) => {
  try {
    const { courtNumber, name } = req.body;

    if (!courtNumber || !name) {
      return res.status(400).json({ message: 'Court number and name are required' });
    }

    const courtExists = await Court.findOne({ courtNumber });
    if (courtExists) {
      return res.status(400).json({ message: `Court number ${courtNumber} already exists` });
    }

    const court = await Court.create({
      courtNumber,
      name,
      status: 'active',
      currentPlayers: [],
      currentMatchId: null
    });

    if (req.app.get('io')) {
      req.app.get('io').emit('courtsUpdated');
    }

    res.status(201).json(court);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update court status (active/maintenance)
// @route   PUT /api/courts/:id/status
// @access  Private/Admin
const updateCourtStatus = async (req, res) => {
  try {
    const { status } = req.body; // 'active' or 'maintenance'
    
    if (!['active', 'maintenance'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const court = await Court.findById(req.params.id);
    if (!court) {
      return res.status(404).json({ message: 'Court not found' });
    }

    if (status === 'maintenance' && court.currentPlayers.length > 0) {
      return res.status(400).json({ message: 'Cannot place court under maintenance while players are actively playing' });
    }

    court.status = status;
    await court.save();

    if (req.app.get('io')) {
      req.app.get('io').emit('courtsUpdated');
    }

    res.json(court);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a court
// @route   DELETE /api/courts/:id
// @access  Private/Admin
const deleteCourt = async (req, res) => {
  try {
    const court = await Court.findById(req.params.id);
    if (!court) {
      return res.status(404).json({ message: 'Court not found' });
    }

    if (court.currentPlayers.length > 0) {
      return res.status(400).json({ message: 'Cannot delete court while players are actively playing' });
    }

    await Court.findByIdAndDelete(req.params.id);

    if (req.app.get('io')) {
      req.app.get('io').emit('courtsUpdated');
    }

    res.json({ message: 'Court deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getCourts,
  createCourt,
  updateCourtStatus,
  deleteCourt,
};

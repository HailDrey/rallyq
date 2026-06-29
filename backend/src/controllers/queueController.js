const QueueEntry = require('../models/QueueEntry');
const Court = require('../models/Court');
const Player = require('../models/Player');
const Match = require('../models/Match');
const Ticket = require('../models/Ticket');

// @desc    Get active queue entries (waiting)
// @route   GET /api/queue
// @access  Private
const getQueue = async (req, res) => {
  try {
    const queue = await QueueEntry.find({ status: 'waiting' })
      .populate('player')
      .populate('ticket')
      .sort({ joinedAt: 1 }); // FIFO order
    res.json(queue);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Assign players to a court (Auto or Manual Override)
// @route   POST /api/queue/assign
// @access  Private
const assignToCourt = async (req, res) => {
  try {
    const { courtId, playerIds } = req.body; // playerIds is optional (for manual override)

    const court = await Court.findById(courtId);
    if (!court) {
      return res.status(404).json({ message: 'Court not found' });
    }
    if (court.status !== 'active') {
      return res.status(400).json({ message: 'Court is not active/under maintenance' });
    }
    if (court.currentPlayers.length > 0) {
      return res.status(400).json({ message: 'Court is already occupied' });
    }

    let selectedPlayerIds = [];
    let queueEntriesToUpdate = [];

    if (playerIds && playerIds.length === 4) {
      // Manual Override: Staff selects specific 4 players
      selectedPlayerIds = playerIds;

      // Find their corresponding queue entries
      const entries = await QueueEntry.find({
        player: { $in: selectedPlayerIds },
        status: 'waiting',
      });

      if (entries.length !== 4) {
        return res.status(400).json({ 
          message: 'One or more selected players are not in the waiting queue' 
        });
      }
      queueEntriesToUpdate = entries;
    } else {
      // Auto-assign: Fetch the top 4 from the queue (FIFO)
      const topEntries = await QueueEntry.find({ status: 'waiting' })
        .populate('player')
        .sort({ joinedAt: 1 })
        .limit(4);

      if (topEntries.length < 4) {
        return res.status(400).json({ 
          message: `Need exactly 4 players to start a match. Currently only ${topEntries.length} waiting.` 
        });
      }

      selectedPlayerIds = topEntries.map(e => e.player._id);
      queueEntriesToUpdate = topEntries;
    }

    // 1. Update queue entries status to 'playing'
    await QueueEntry.updateMany(
      { _id: { $in: queueEntriesToUpdate.map(e => e._id) } },
      { $set: { status: 'playing' } }
    );

    // 2. Update players status to 'playing'
    await Player.updateMany(
      { _id: { $in: selectedPlayerIds } },
      { $set: { status: 'playing' } }
    );

    // 3. Create a Match record
    const match = await Match.create({
      court: court._id,
      players: selectedPlayerIds,
      status: 'ongoing',
      startTime: new Date(),
    });

    // 4. Update the Court
    court.currentPlayers = selectedPlayerIds;
    court.currentMatchId = match._id;
    await court.save();

    // Emit live events
    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
      req.app.get('io').emit('courtsUpdated');
    }

    res.json({
      message: 'Players assigned to court successfully',
      court,
      match,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Finish match on a court and select next rotation options
// @route   POST /api/queue/finish
// @access  Private
const finishMatch = async (req, res) => {
  try {
    const { courtId, rotateAction } = req.body;
    // rotateAction options:
    // 1. 'requeue_individual' - players go to the back of the queue separately
    // 2. 'requeue_group' - players go to the back of the queue with a shared groupId (so they play together next time)
    // 3. 'replay' - players play again on the same court immediately
    // 4. 'exit' - players leave the venue (completed status)

    if (!['requeue_individual', 'requeue_group', 'replay', 'exit'].includes(rotateAction)) {
      return res.status(400).json({ message: 'Invalid rotation action' });
    }

    const court = await Court.findById(courtId).populate('currentPlayers');
    if (!court) {
      return res.status(404).json({ message: 'Court not found' });
    }
    if (!court.currentMatchId) {
      return res.status(400).json({ message: 'No active match on this court' });
    }

    // 1. Complete the active match
    const match = await Match.findById(court.currentMatchId);
    if (match) {
      match.status = 'completed';
      match.endTime = new Date();
      await match.save();
    }

    const players = court.currentPlayers;
    const playerIds = players.map(p => p._id);

    // 2. Increment game counters for each player
    for (const player of players) {
      player.gamesPlayed += 1;
      await player.save();
    }

    // Dequeue previous QueueEntries for these players
    await QueueEntry.updateMany(
      { player: { $in: playerIds }, status: 'playing' },
      { $set: { status: 'dequeued' } }
    );

    if (rotateAction === 'replay') {
      // Replay: Start a new match immediately on the same court
      const nextMatch = await Match.create({
        court: court._id,
        players: playerIds,
        status: 'ongoing',
        startTime: new Date(),
      });

      // Keep court currentPlayers occupied and assign next match id
      court.currentMatchId = nextMatch._id;
      await court.save();

      // Create a dummy queue entry pointing to 'playing' just in case we need database sync
      for (const player of players) {
        const ticket = await Ticket.findOne({ player: player._id, status: 'active' });
        await QueueEntry.create({
          player: player._id,
          ticket: ticket ? ticket._id : null,
          status: 'playing',
        });
      }

    } else {
      // Rotate out of court
      court.currentPlayers = [];
      court.currentMatchId = null;
      await court.save();

      if (rotateAction === 'requeue_individual') {
        // Individual re-queue: added to the back of the queue
        for (const player of players) {
          player.status = 'waiting';
          await player.save();

          const ticket = await Ticket.findOne({ player: player._id, status: 'active' });
          await QueueEntry.create({
            player: player._id,
            ticket: ticket ? ticket._id : null,
            status: 'waiting',
          });
        }
      } else if (rotateAction === 'requeue_group') {
        // Group re-queue: added to back, sharing a groupId to be scheduled together
        const groupId = `group-${Date.now()}`;
        for (const player of players) {
          player.status = 'waiting';
          await player.save();

          const ticket = await Ticket.findOne({ player: player._id, status: 'active' });
          await QueueEntry.create({
            player: player._id,
            ticket: ticket ? ticket._id : null,
            status: 'waiting',
            groupId: groupId,
          });
        }
      } else if (rotateAction === 'exit') {
        // Checked out
        for (const player of players) {
          player.status = 'completed';
          await player.save();
          
          // Mark ticket as used
          await Ticket.updateOne(
            { player: player._id, status: 'active' },
            { $set: { status: 'used' } }
          );
        }
      }
    }

    // Emit live updates
    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
      req.app.get('io').emit('courtsUpdated');
    }

    res.json({
      message: `Match finished. Applied action: ${rotateAction}`,
      court,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Manually reorder the queue entries (drag-and-drop or button shifting)
// @route   POST /api/queue/reorder
// @access  Private
const reorderQueue = async (req, res) => {
  try {
    const { orderedEntryIds } = req.body; // Array of QueueEntry IDs in the new order

    if (!orderedEntryIds || !Array.isArray(orderedEntryIds)) {
      return res.status(400).json({ message: 'Ordered queue entry IDs are required' });
    }

    // Update timestamps sequentially to change sorting order
    const baseTime = Date.now() - (orderedEntryIds.length * 5000); // offset to keep times in past

    for (let i = 0; i < orderedEntryIds.length; i++) {
      const entryId = orderedEntryIds[i];
      // Set timestamp spaced by 2 seconds
      const newJoinedAt = new Date(baseTime + (i * 2000));
      await QueueEntry.findByIdAndUpdate(entryId, { joinedAt: newJoinedAt });
    }

    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
    }

    res.json({ message: 'Queue reordered successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Remove a player from the queue manually
// @route   DELETE /api/queue/:id
// @access  Private
const removeFromQueue = async (req, res) => {
  try {
    const entry = await QueueEntry.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ message: 'Queue entry not found' });
    }

    // Update player status to completed (dequeued)
    await Player.findByIdAndUpdate(entry.player, { status: 'completed' });
    
    // Update queue entry
    entry.status = 'dequeued';
    await entry.save();

    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
    }

    res.json({ message: 'Player removed from queue' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getQueue,
  assignToCourt,
  finishMatch,
  reorderQueue,
  removeFromQueue,
};

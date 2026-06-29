const Player = require('../models/Player');
const Ticket = require('../models/Ticket');
const Payment = require('../models/Payment');
const Refund = require('../models/Refund');
const QueueEntry = require('../models/QueueEntry');
const Match = require('../models/Match');
const Court = require('../models/Court');

// @desc    Search players for refund status checking
// @route   GET /api/reports/refund/search
// @access  Private
const searchPlayersForRefund = async (req, res) => {
  try {
    const { name } = req.query;
    if (!name) {
      return res.status(400).json({ message: 'Name query is required' });
    }

    // Search players who are not already refunded
    const players = await Player.find({
      name: { $regex: name, $options: 'i' },
      status: { $ne: 'refunded' }
    }).sort({ createdAt: -1 });

    const results = [];

    for (const player of players) {
      // Find their corresponding ticket and payment
      const ticket = await Ticket.findOne({ player: player._id })
        .populate('payment');

      results.push({
        _id: player._id,
        name: player.name,
        ticketNumber: player.ticketNumber,
        status: player.status,
        gamesPlayed: player.gamesPlayed,
        payment: ticket ? ticket.payment : null,
        ticketId: ticket ? ticket._id : null,
        isEligible: player.gamesPlayed <= 2, // Rain Refund Rule: <= 2 games
      });
    }

    res.json(results);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Process a rain refund for a player
// @route   POST /api/reports/refund
// @access  Private
const processRefund = async (req, res) => {
  try {
    const { playerId, reason } = req.body;

    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: 'Player not found' });
    }

    if (player.status === 'refunded') {
      return res.status(400).json({ message: 'Player has already been refunded' });
    }

    // Rain Refund Rule validation
    if (player.gamesPlayed > 2) {
      return res.status(400).json({ 
        message: `Player has played ${player.gamesPlayed} games. Refund rejected. (Rain refund rule: 2 games or less)` 
      });
    }

    // Find ticket and payment
    const ticket = await Ticket.findOne({ player: player._id });
    if (!ticket) {
      return res.status(404).json({ message: 'Active ticket not found for this player' });
    }

    const payment = await Payment.findById(ticket.payment);
    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found' });
    }

    // Calculate refund amount: if payment had multiple players, we refund 100 PHP (the player's share)
    // otherwise refund the whole payment amount.
    const refundAmount = payment.players.length > 1 ? 100 : payment.amount;

    // 1. Create Refund record
    const refund = await Refund.create({
      payment: payment._id,
      player: player._id,
      amount: refundAmount,
      gamesPlayedAtRefund: player.gamesPlayed,
      processedBy: req.user._id,
      reason: reason || 'Rain Refund Rule applied (played 2 games or less)',
    });

    // 2. Update player status
    player.status = 'refunded';
    await player.save();

    // 3. Update ticket status
    ticket.status = 'refunded';
    await ticket.save();

    // 4. Update payment status. If payment was only for this player, set status to refunded.
    // If it was group payment, we can keep it completed but note that one player was refunded.
    // To be clean, if it is fully refunded, mark refunded. Otherwise keep completed.
    if (payment.players.length === 1) {
      payment.status = 'refunded';
      await payment.save();
    }

    // 5. Remove from queue if they are waiting
    await QueueEntry.updateOne(
      { player: player._id, status: 'waiting' },
      { $set: { status: 'dequeued' } }
    );

    // Emit live updates
    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
      req.app.get('io').emit('transactionsUpdated');
      req.app.get('io').emit('courtsUpdated');
    }

    res.status(201).json({
      message: 'Refund processed successfully',
      refund,
      player,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get complete daily metrics and breakdown reports
// @route   GET /api/reports/dashboard-summary
// @access  Private
const getDashboardSummary = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // 1. Queue statistics
    const waitingPlayersCount = await QueueEntry.countDocuments({ status: 'waiting' });
    const playingPlayersCount = await Player.countDocuments({ status: 'playing' });

    // 2. Court statistics
    const totalCourts = await Court.countDocuments({});
    const activeCourts = await Court.countDocuments({ status: 'active', currentPlayers: { $not: { $size: 0 } } });

    // 3. Daily Sales details
    const paymentsToday = await Payment.find({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const refundsToday = await Refund.find({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const grossRevenue = paymentsToday.reduce((sum, p) => sum + p.amount, 0);
    const refundedRevenue = refundsToday.reduce((sum, r) => sum + r.amount, 0);
    const netRevenue = grossRevenue - refundedRevenue;

    // 4. Court usage percentages (completed matches today)
    const matchesToday = await Match.find({
      createdAt: { $gte: today, $lt: tomorrow },
      status: 'completed'
    });

    res.json({
      waitingPlayers: waitingPlayersCount,
      playingPlayers: playingPlayersCount,
      totalCourts,
      activeCourts,
      grossRevenue,
      refundedRevenue,
      netRevenue,
      matchesPlayedToday: matchesToday.length,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  searchPlayersForRefund,
  processRefund,
  getDashboardSummary,
};

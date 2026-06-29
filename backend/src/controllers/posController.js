const Payment = require('../models/Payment');
const Player = require('../models/Player');
const Ticket = require('../models/Ticket');
const QueueEntry = require('../models/QueueEntry');

// @desc    Process a walk-in payment
// @route   POST /api/pos/payment
// @access  Private
const createPayment = async (req, res) => {
  try {
    const { playerNames, paymentMethod, amountPaid } = req.body; // playerNames is an array of strings e.g. ["Alice", "Bob"]

    if (!playerNames || !Array.isArray(playerNames) || playerNames.length === 0) {
      return res.status(400).json({ message: 'At least one player name is required' });
    }

    const calculatedAmount = playerNames.length * 100; // 100 pesos per player
    const actualAmount = amountPaid !== undefined ? amountPaid : calculatedAmount;

    // Create Players, Tickets, and QueueEntries
    const createdPlayers = [];
    const createdTickets = [];
    const createdQueueEntries = [];

    // We can wrap this in a try-catch for Mongoose operations
    // Generate a unique transaction id prefix
    const txPrefix = String(Date.now()).slice(-6);

    for (let i = 0; i < playerNames.length; i++) {
      const name = playerNames[i].trim();
      if (!name) continue;

      const randomSuffix = Math.floor(100 + Math.random() * 900);
      const ticketNumber = `RQ-${txPrefix}-${randomSuffix}`;

      // 1. Create player
      const player = await Player.create({
        name,
        ticketNumber,
        status: 'waiting',
        gamesPlayed: 0
      });
      createdPlayers.push(player);
    }

    // 2. Create Payment mapping to these players
    const payment = await Payment.create({
      amount: actualAmount,
      paymentMethod: paymentMethod || 'cash',
      players: createdPlayers.map(p => p._id),
      recordedBy: req.user._id,
    });

    // 3. Create Ticket and QueueEntry for each player
    for (const player of createdPlayers) {
      const ticket = await Ticket.create({
        ticketNumber: player.ticketNumber,
        player: player._id,
        payment: payment._id,
        status: 'active'
      });
      createdTickets.push(ticket);

      const queueEntry = await QueueEntry.create({
        player: player._id,
        ticket: ticket._id,
        status: 'waiting',
      });
      createdQueueEntries.push(queueEntry);
    }

    // Emit live update event via socket
    if (req.app.get('io')) {
      req.app.get('io').emit('queueUpdated');
      req.app.get('io').emit('transactionsUpdated');
    }

    res.status(201).json({
      message: 'Payment recorded successfully',
      payment,
      players: createdPlayers,
      tickets: createdTickets,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get transaction history
// @route   GET /api/pos/transactions
// @access  Private
const getTransactions = async (req, res) => {
  try {
    const { search, method, status } = req.query;

    let query = {};

    // Filter by payment method
    if (method && method !== 'all') {
      query.paymentMethod = method;
    }

    // Filter by status
    if (status && status !== 'all') {
      query.status = status;
    }

    // Fetch payments and populate players and recordedBy (staff)
    let payments = await Payment.find(query)
      .populate('players')
      .populate('recordedBy', 'name username')
      .sort({ createdAt: -1 });

    // Client-side/Mongoose search filter if "search" is present
    if (search) {
      const searchLower = search.toLowerCase();
      payments = payments.filter(payment => {
        return payment.players.some(player => 
          player.name.toLowerCase().includes(searchLower) ||
          player.ticketNumber.toLowerCase().includes(searchLower)
        );
      });
    }

    res.json(payments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get POS statistics and daily summary
// @route   GET /api/pos/stats
// @access  Private
const getPosStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Payments recorded today
    const paymentsToday = await Payment.find({
      createdAt: { $gte: today, $lt: tomorrow }
    }).populate('players');

    const totalRevenueToday = paymentsToday.reduce((sum, pay) => {
      return pay.status === 'completed' ? sum + pay.amount : sum;
    }, 0);

    const totalRefundsToday = paymentsToday.reduce((sum, pay) => {
      return pay.status === 'refunded' ? sum + pay.amount : sum;
    }, 0);

    const transactionCount = paymentsToday.length;
    const playersCountToday = paymentsToday.reduce((sum, pay) => {
      return sum + pay.players.length;
    }, 0);

    res.json({
      revenueToday: totalRevenueToday,
      refundsToday: totalRefundsToday,
      transactionsCountToday: transactionCount,
      playersCountToday: playersCountToday,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createPayment,
  getTransactions,
  getPosStats,
};

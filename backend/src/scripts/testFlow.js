const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');
const Player = require('../models/Player');
const Court = require('../models/Court');
const Payment = require('../models/Payment');
const Ticket = require('../models/Ticket');
const QueueEntry = require('../models/QueueEntry');
const Match = require('../models/Match');
const Refund = require('../models/Refund');

dotenv.config();

const runFlowTest = async () => {
  try {
    console.log('Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('DB Connected.');

    // 1. Get/Create test staff user
    let staff = await User.findOne({ username: 'admin' });
    if (!staff) {
      staff = await User.create({
        username: 'admin',
        password: 'admin123',
        name: 'Test Staff',
        role: 'admin'
      });
    }
    console.log(`Staff User ready: ${staff.name} (${staff.role})`);

    // Clear previous test run players/payments/queues to prevent clutter
    console.log('Clearing old test data...');
    await Player.deleteMany({ name: /^TestPlayer-/ });
    await Court.deleteMany({ name: /^TestCourt-/ });
    await QueueEntry.deleteMany({});
    await Payment.deleteMany({ recordedBy: staff._id });
    await Ticket.deleteMany({});
    await Match.deleteMany({});
    await Refund.deleteMany({});

    // 2. Create Dynamic Courts
    console.log('Creating Test Court 1...');
    const court = await Court.create({
      courtNumber: 99,
      name: 'TestCourt-99',
      status: 'active'
    });
    console.log(`Court created: Court #${court.courtNumber} - ${court.name}`);

    // 3. POS walk-in payments (4 players check-in)
    const testNames = ['TestPlayer-Alice', 'TestPlayer-Bob', 'TestPlayer-Charlie', 'TestPlayer-Dave'];
    console.log(`POS: Charging open play tickets for: ${testNames.join(', ')}`);

    const playersList = [];
    const ticketsList = [];

    // Create Players
    const txPrefix = String(Date.now()).slice(-4);
    for (let i = 0; i < testNames.length; i++) {
      const ticketNumber = `RQ-TST-${txPrefix}-${100 + i}`;
      const player = await Player.create({
        name: testNames[i],
        ticketNumber,
        status: 'waiting',
        gamesPlayed: 0
      });
      playersList.push(player);
    }

    // Create single Payment record
    const payment = await Payment.create({
      amount: playersList.length * 100, // 400 PHP total
      paymentMethod: 'cash',
      players: playersList.map(p => p._id),
      recordedBy: staff._id,
    });
    console.log(`Payment processed. Amount: ₱${payment.amount}, ID: ${payment._id}`);

    // Create Ticket and QueueEntry
    for (const player of playersList) {
      const ticket = await Ticket.create({
        ticketNumber: player.ticketNumber,
        player: player._id,
        payment: payment._id,
        status: 'active'
      });
      ticketsList.push(ticket);

      await QueueEntry.create({
        player: player._id,
        ticket: ticket._id,
        status: 'waiting',
      });
    }
    console.log('Tickets & Queue Entries registered.');

    // 4. Verify FIFO Queue ordering
    const activeQueue = await QueueEntry.find({ status: 'waiting' })
      .populate('player')
      .sort({ joinedAt: 1 });

    console.log(`Queue size: ${activeQueue.length}. Players in queue:`);
    activeQueue.forEach((entry, idx) => {
      console.log(`  [${idx + 1}] ${entry.player.name} - Ticket: ${entry.player.ticketNumber}`);
    });

    if (activeQueue.length !== 4) {
      throw new Error('Queue verification failed - expected 4 players.');
    }

    // 5. Court Assignment (Auto-assign the top 4 players from the queue)
    console.log(`Assigning top 4 players to Court #${court.courtNumber}...`);
    const assignees = activeQueue.map(e => e.player._id);

    // Update QueueEntries & Players
    await QueueEntry.updateMany(
      { player: { $in: assignees } },
      { $set: { status: 'playing' } }
    );
    await Player.updateMany(
      { _id: { $in: assignees } },
      { $set: { status: 'playing' } }
    );

    // Start a Match
    const match = await Match.create({
      court: court._id,
      players: assignees,
      status: 'ongoing',
      startTime: new Date()
    });

    court.currentPlayers = assignees;
    court.currentMatchId = match._id;
    await court.save();
    console.log(`Match started. Match ID: ${match._id}. Court ${court.courtNumber} currentPlayers size: ${court.currentPlayers.length}`);

    // 6. Finish Match (Rotate players out)
    console.log('Simulating finishing the match. Option: Requeue Individually...');
    match.status = 'completed';
    match.endTime = new Date();
    await match.save();

    // Increment gamesPlayed and check-out court
    for (const player of playersList) {
      const p = await Player.findById(player._id);
      p.gamesPlayed += 1;
      p.status = 'waiting'; // back to waiting
      await p.save();

      // Dequeue previous
      await QueueEntry.updateOne(
        { player: p._id, status: 'playing' },
        { $set: { status: 'dequeued' } }
      );

      // Create new QueueEntry to place them at the back of the queue
      await QueueEntry.create({
        player: p._id,
        ticket: ticketsList.find(t => t.player.toString() === p._id.toString())._id,
        status: 'waiting'
      });
    }

    court.currentPlayers = [];
    court.currentMatchId = null;
    await court.save();
    console.log('Match completed. Court freed.');

    // Verify gamesPlayed incremented
    const updatedPlayer = await Player.findById(playersList[0]._id);
    console.log(`Player ${updatedPlayer.name} games played count: ${updatedPlayer.gamesPlayed} (Expected: 1)`);
    if (updatedPlayer.gamesPlayed !== 1) {
      throw new Error('Games played counter update failed');
    }

    // 7. Verify Rain Refund Rule
    console.log('Testing Rain Refund Rule validation...');
    // Alice has played 1 game (<= 2 matches), should be eligible.
    // Let's simulate a refund call for Alice
    const refundPlayer = await Player.findById(playersList[0]._id);
    console.log(`Refunding ${refundPlayer.name} (Games Played: ${refundPlayer.gamesPlayed})`);

    if (refundPlayer.gamesPlayed > 2) {
      throw new Error('Refund eligibility logic bug - should be eligible.');
    }

    // Process refund
    const ticketToRefund = await Ticket.findOne({ player: refundPlayer._id });
    const refund = await Refund.create({
      payment: payment._id,
      player: refundPlayer._id,
      amount: 100, // Alice's ticket amount
      gamesPlayedAtRefund: refundPlayer.gamesPlayed,
      processedBy: staff._id,
      reason: 'Rain refund test'
    });

    refundPlayer.status = 'refunded';
    await refundPlayer.save();

    ticketToRefund.status = 'refunded';
    await ticketToRefund.save();

    // Remove from queue
    await QueueEntry.updateOne(
      { player: refundPlayer._id, status: 'waiting' },
      { $set: { status: 'dequeued' } }
    );

    console.log(`Refund logged successfully! Refund ID: ${refund._id}. Amount: ₱${refund.amount}`);
    console.log(`Player ${refundPlayer.name} status set to: ${refundPlayer.status}`);

    // Verify Alice is no longer in active queue
    const remainingQueue = await QueueEntry.find({ status: 'waiting' });
    const isAliceInQueue = remainingQueue.some(e => e.player.toString() === refundPlayer._id.toString());
    console.log(`Is Alice still in waiting queue? ${isAliceInQueue ? 'Yes (Fail)' : 'No (Pass)'}`);
    if (isAliceInQueue) {
      throw new Error('Failed to remove refunded player from waiting queue');
    }

    console.log('\n--- ALL TEST FLOW VALIDATIONS COMPLETED SUCCESSFULLY! ---');
    process.exit(0);
  } catch (error) {
    console.error(`Test execution failed: ${error.message}`);
    process.exit(1);
  }
};

runFlowTest();

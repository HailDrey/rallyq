const mongoose = require('mongoose');

const queueEntrySchema = new mongoose.Schema(
  {
    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      required: true,
    },
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['waiting', 'playing', 'dequeued'],
      default: 'waiting',
    },
    groupId: {
      type: String,
      default: null, // If 4 players are grouped to play together, they share a groupId
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('QueueEntry', queueEntrySchema);

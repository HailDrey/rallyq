const mongoose = require('mongoose');

const courtSchema = new mongoose.Schema(
  {
    courtNumber: {
      type: Number,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'maintenance'],
      default: 'active',
    },
    currentPlayers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player',
      },
    ],
    currentMatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Court', courtSchema);

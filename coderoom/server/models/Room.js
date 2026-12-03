import mongoose from 'mongoose';

const snapshotSchema = new mongoose.Schema(
  {
    content: { type: String, default: '' },
    savedBy: { type: String, default: 'auto' },
    savedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    language: { type: String, default: 'javascript' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, default: '// Start typing. Everyone in this room sees it live.\n' },
    snapshots: { type: [snapshotSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Room', roomSchema);

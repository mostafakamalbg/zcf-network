import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  nid: { type: String, required: true, unique: true, trim: true },
  mobile: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true, select: false },
  country: { type: String, default: 'বাংলাদেশ' },
  division: { type: String, required: true },
  district: { type: String, required: true },
  upazila: { type: String, required: true },
  union: { type: String, required: true },
  frontImage: { type: String, default: '' },
  backImage: { type: String, default: '' },
  role: { type: String, enum: ['member', 'admin'], default: 'member' }
}, { timestamps: true });

const postSchema = new mongoose.Schema({
  uid: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true },
  platform: { type: String, required: true },
  text: { type: String, required: true },
  link: { type: String, required: true }
}, { timestamps: true });

postSchema.index({ uid: 1, date: 1 });
postSchema.index({ link: 1 }, { unique: true });

const electionSchema = new mongoose.Schema({
  title: { type: String, required: true },
  level: { type: String, enum: ['central', 'district', 'upazila', 'union'], required: true },
  area: { type: String, default: '' },
  cands: [{ type: String, required: true }],
  open: { type: Boolean, default: true }
}, { timestamps: true });

const voteSchema = new mongoose.Schema({
  eid: { type: mongoose.Schema.Types.ObjectId, ref: 'Election', required: true },
  uid: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  cand: { type: String, required: true }
}, { timestamps: true });

voteSchema.index({ eid: 1, uid: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);
export const Post = mongoose.model('Post', postSchema);
export const Election = mongoose.model('Election', electionSchema);
export const Vote = mongoose.model('Vote', voteSchema);
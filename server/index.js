import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { Election, Post, User, Vote } from './models.js';

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret';
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '8mb' }));

const signToken = (id) => jwt.sign({ id }, JWT_SECRET, { expiresIn: '7d' });

const auth = async (req, res, next) => {
  try {
    const token = req.cookies.token || req.headers.authorization?.replace('Bearer ', '');
    if (!token) return res.status(401).json({ message: 'লগইন করা নেই' });
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.id).select('+password');
    if (!user) return res.status(401).json({ message: 'সদস্য পাওয়া যায়নি' });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'সেশনটি শেষ হয়ে গেছে' });
  }
};

const adminAuth = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'এডমিন অনুমতি দরকার' });
  next();
};

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { name, nid, mobile, password, country, division, district, upazila, union, frontImage, backImage } = req.body;
    if (!name || !nid || !mobile || !password || !division || !district || !upazila || !union) {
      return res.status(400).json({ message: 'সকল আবশ্যক ঘর পূরণ করুন' });
    }
    if (!/^(\d{10}|\d{13}|\d{17})$/.test(nid) || !/^01[3-9]\d{8}$/.test(mobile)) {
      return res.status(400).json({ message: 'সঠিক এনআইডি ও মোবাইল দিন' });
    }
    if (password.length < 6) return res.status(400).json({ message: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষর হতে হবে' });
    if (await User.findOne({ $or: [{ nid }, { mobile }] })) {
      return res.status(409).json({ message: 'এই এনআইডি বা মোবাইল আগেই নিবন্ধিত' });
    }
    const user = await User.create({
      name, nid, mobile, password: await bcrypt.hash(password, 12),
      country: country || 'বাংলাদেশ', division, district, upazila, union,
      frontImage: frontImage || '', backImage: backImage || ''
    });
    const token = signToken(user._id);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.status(201).json({ user: await User.findById(user._id), token });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { id, password } = req.body;
    if (!id || !password) return res.status(400).json({ message: 'নম্বর ও পাসওয়ার্ড দিন' });
    const user = await User.findOne({ $or: [{ nid: id }, { mobile: id }] }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'নম্বর অথবা পাসওয়ার্ড ভুল' });
    }
    const token = signToken(user._id);
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ user: await User.findById(user._id), token });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => res.json({ user: req.user }));

app.post('/api/admin/login', auth, (req, res) => {
  if (req.body.pin !== ADMIN_PIN) return res.status(401).json({ message: 'ভুল পিন' });
  req.user.role = 'admin';
  req.user.save();
  res.json({ ok: true });
});

app.get('/api/dashboard', auth, async (req, res, next) => {
  try {
    const today = new Date().toLocaleDateString('en-CA');
    const mine = await Post.find({ uid: req.user._id }).sort({ createdAt: -1 });
    const todayPosts = mine.filter((post) => post.date === today);
    const users = await User.find();
    const score = (user) => user._id.toString();
    const allPostCounts = await Post.aggregate([
      { $group: { _id: '$uid', count: { $sum: 1 } } }
    ]);
    const counts = new Map(allPostCounts.map((row) => [row._id.toString(), row.count]));
    const ranks = ['central', 'district', 'upazila', 'union'].map((level) => {
      const label = level === 'central' ? 'বাংলাদেশ' : ({ district: 'জেলা', upazila: 'উপজেলা', union: 'ইউনিয়ন' })[level];
      const same = level === 'central' ? users : users.filter((user) => user[level] === req.user[level]);
      const ownScore = (counts.get(req.user._id.toString()) || 0) * 10;
      const rank = 1 + same.filter((user) => (counts.get(user._id.toString()) || 0) * 10 > ownScore).length;
      return [label + (level === 'central' ? '' : ': ' + req.user[level]), rank, same.length];
    });
    res.json({ user: req.user, posts: mine, todayPosts, totalScore: mine.length * 10, ranks });
  } catch (error) { next(error); }
});

app.post('/api/posts', auth, async (req, res, next) => {
  try {
    const { platform, text, link } = req.body;
    if (!/^https?:\/\//.test(link || '')) return res.status(400).json({ message: 'সঠিক লিংক দিন' });
    if (await Post.findOne({ link })) return res.status(409).json({ message: 'এই লিংক আগেই জমা হয়েছে' });
    const date = new Date().toLocaleDateString('en-CA');
    const post = await Post.create({ uid: req.user._id, date, platform, text, link });
    res.status(201).json({ post });
  } catch (error) { next(error); }
});

app.get('/api/posts', auth, async (req, res, next) => {
  try {
    const posts = await Post.find().populate('uid', 'name district upazila union mobile').sort({ createdAt: -1 }).limit(500);
    res.json({ posts });
  } catch (error) { next(error); }
});

app.get('/api/elections', auth, async (req, res, next) => {
  try {
    const elections = await Election.find();
    const eligible = elections.filter((e) => e.level === 'central' || req.user[e.level] === e.area);
    const votes = await Vote.find({ uid: req.user._id });
    res.json({ elections: eligible, votes });
  } catch (error) { next(error); }
});

app.post('/api/elections/:id/vote', auth, async (req, res, next) => {
  try {
    const election = await Election.findById(req.params.id);
    if (!election?.open) return res.status(400).json({ message: 'ভোট গ্রহণ বন্ধ' });
    if (election.level !== 'central' && req.user[election.level] !== election.area) {
      return res.status(403).json({ message: 'এই নির্বাচনে ভোট দেওয়ার অনুমতি নেই' });
    }
    if (!election.cands.includes(req.body.cand)) return res.status(400).json({ message: 'সঠিক প্রার্থী বেছে নিন' });
    await Vote.create({ eid: election._id, uid: req.user._id, cand: req.body.cand });
    res.status(201).json({ ok: true });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'আপনি ইতিমধ্যে ভোট দিয়েছেন' });
    next(error);
  }
});

app.get('/api/admin/data', auth, adminAuth, async (req, res, next) => {
  try {
    const [users, posts, elections, votes] = await Promise.all([
      User.find(),
      Post.find().populate('uid', 'name district upazila union mobile'),
      Election.find(),
      Vote.find().populate('uid', 'name').populate('eid', 'title')
    ]);
    res.json({ users, posts, elections, votes });
  } catch (error) { next(error); }
});

app.post('/api/admin/elections', auth, adminAuth, async (req, res, next) => {
  try {
    const cands = [...new Set((req.body.cands || []).map((item) => item.trim()).filter(Boolean))];
    if (cands.length < 2) return res.status(400).json({ message: 'অন্তত দুজন প্রার্থী দিন' });
    if (req.body.level !== 'central' && !req.body.area) return res.status(400).json({ message: 'এলাকার নাম দিন' });
    const election = await Election.create({ ...req.body, cands });
    res.status(201).json({ election });
  } catch (error) { next(error); }
});

app.patch('/api/admin/elections/:id', auth, adminAuth, async (req, res, next) => {
  try {
    const election = await Election.findByIdAndUpdate(req.params.id, { open: req.body.open }, { new: true });
    res.json({ election });
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({ message: error.message || 'সার্ভার ত্রুটি' });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../dist')));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html')) {
      return res.sendFile(path.join(__dirname, '../dist/index.html'));
    }
    next();
  });
}

async function start() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is missing');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  app.listen(PORT, () => console.log(`ZCF server running on http://localhost:${PORT}`));
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
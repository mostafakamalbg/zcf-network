import { useEffect, useState } from 'react';

const api = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'অনুরোধ ব্যর্থ হয়েছে');
  return data;
};

const GEO = {
  রাজশাহী: { রাজশাহী: { পবা: ['হরিয়ান', 'দামকুড়া'], গোদাগাড়ী: ['রিশিকুল', 'মাটিকাটা'] }, বগুড়া: { শেরপুর: ['কুসুম্বী', 'গারীদহ'] } },
  রংপুর: { ঠাকুরগাঁও: { 'ঠাকুরগাঁও সদর': ['রুহিয়া', 'জগন্নাথপুর', 'বালিয়া'], পীরগঞ্জ: ['ভোমরাদহ', 'বৈরচুনা'] }, রংপুর: { 'রংপুর সদর': ['হরিদেবপুর'] } },
  ঢাকা: { ঢাকা: { সাভার: ['আশুলিয়া', 'বিরুলিয়া'] }, গাজীপুর: { 'গাজীপুর সদর': ['বাড়িয়া', 'মির্জাপুর'] } },
  চট্টগ্রাম: { চট্টগ্রাম: { হাটহাজারী: ['ফরহাদাবাদ', 'ধলই'] }, কুমিল্লা: { 'কুমিল্লা সদর': ['কালীরবাজার'] } },
  খুলনা: { যশোর: { 'যশোর সদর': ['ইছালী'] } },
  সিলেট: { সিলেট: { 'সিলেট সদর': ['জালালাবাদ'] } },
  বরিশাল: { বরিশাল: { 'বরিশাল সদর': ['চরমোনাই'] } },
  ময়মনসিংহ: { ময়মনসিংহ: { ত্রিশাল: ['ধানীখোলা'] } }
};

const bn = (value) => String(value).replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[digit]);

function Stat({ items }) {
  return <div className="grid">{items.map(([label, value]) => <div className="card stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}

function Table({ headers, rows, empty = 'এখনো কোনো তথ্য নেই' }) {
  return <div className="table-wrap"><table><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>
    {rows.length ? rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>) : <tr><td colSpan={headers.length}>{empty}</td></tr>}
  </tbody></table></div>;
}

export default function App() {
  const [page, setPage] = useState(location.hash.slice(1) || 'home');
  const [user, setUser] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [elections, setElections] = useState([]);
  const [myVotes, setMyVotes] = useState([]);
  const [adminData, setAdminData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onHash = () => setPage(location.hash.slice(1) || 'home');
    addEventListener('hashchange', onHash);
    api('/api/me').then(({ user }) => setUser(user)).catch(() => setUser(null));
    return () => removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (page === 'dash' && user) loadDashboard();
    if (page === 'vote' && user) loadElections();
  }, [page, user]);

  const loadDashboard = async () => {
    try { setDashboard(await api('/api/dashboard')); } catch (err) { setError(err.message); }
  };

  const loadElections = async () => {
    try {
      const data = await api('/api/elections');
      setElections(data.elections);
      setMyVotes(data.votes);
    } catch (err) { setError(err.message); }
  };

  const loadAdmin = async () => {
    try { setAdminData(await api('/api/admin/data')); } catch (err) { setError(err.message); }
  };

  const navigate = (next) => { location.hash = next; setPage(next); setError(''); };

  const login = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(values) });
      setUser(data.user);
      navigate('dash');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const register = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form));
      if (values.password !== values.password2) throw new Error('পাসওয়ার্ড দুই ঘরে একই হতে হবে');
      const frontFile = form.elements.front.files[0];
      const backFile = form.elements.back.files[0];
      const readImage = (file) => file ? new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      }) : Promise.resolve('');
      const [frontImage, backImage] = await Promise.all([readImage(frontFile), readImage(backFile)]);
      const data = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ ...values, frontImage, backImage }) });
      setUser(data.user);
      navigate('dash');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const submitPost = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      await api('/api/posts', { method: 'POST', body: JSON.stringify(values) });
      event.currentTarget.reset();
      await loadDashboard();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST', body: '{}' });
    setUser(null);
    navigate('home');
  };

  const nav = [
    ['home', 'হোম'], ['dash', 'আমার পাতা'], ['vote', 'নির্বাচন'],
    ['contact', 'যোগাযোগ'], ['admin', 'এডমিন'], [user ? 'logout' : 'login', user ? 'লগআউট' : 'লগইন']
  ];

  const Home = () => <>
    <div className="hero"><img className="brand-logo" src="/zcf-logo.jpg" alt="ZIA Cyber Force - ZCF লোগো" /><h1>কাজ করুন, র‍্যাংক দেখুন, ভোট দিন</h1></div>
    <p>প্রতিদিনের সোশ্যাল মিডিয়া পোস্ট জমা দিন। বাংলাদেশ থেকে ইউনিয়ন পর্যন্ত নিজের অবস্থান দেখুন এবং ইউনিট নির্বাচনে অংশ নিন।</p>
    <a className="button" href="#login">লগইন বা নিবন্ধন করুন</a>
  </>;

  const Login = () => <div className="card narrow"><h2>লগইন</h2><form onSubmit={login}>
    <input name="id" placeholder="এনআইডি অথবা মোবাইল নম্বর" required />
    <input name="password" type="password" placeholder="পাসওয়ার্ড" required />
    <button disabled={busy}>{busy ? 'অপেক্ষা...' : 'লগইন করুন'}</button>
  </form><a href="#register">নতুন রেজিস্ট্রেশন করুন</a></div>;

  const Register = () => {
    const [division, setDivision] = useState('');
    const [district, setDistrict] = useState('');
    const [upazila, setUpazila] = useState('');
    const districtList = GEO[division] || {};
    const upazilaList = districtList[district] || {};
    return <div className="card narrow"><h2>রেজিস্ট্রেশন</h2><form onSubmit={register}>
      <input name="name" placeholder="পূর্ণ নাম" required />
      <input name="nid" placeholder="এনআইডি (১০, ১৩ বা ১৭ সংখ্যা)" required />
      <input name="mobile" placeholder="মোবাইল (01XXXXXXXXX)" required />
      <select name="division" value={division} onChange={(e) => { setDivision(e.target.value); setDistrict(''); }} required><option value="">বিভাগ বাছুন</option>{Object.keys(GEO).map((item) => <option key={item}>{item}</option>)}</select>
      <select name="district" value={district} onChange={(e) => { setDistrict(e.target.value); setUpazila(''); }} required><option value="">জেলা বাছুন</option>{Object.keys(districtList).map((item) => <option key={item}>{item}</option>)}</select>
      <select name="upazila" value={upazila} onChange={(e) => setUpazila(e.target.value)} required><option value="">উপজেলা বাছুন</option>{Object.keys(upazilaList).map((item) => <option key={item}>{item}</option>)}</select>
      <select name="union" required><option value="">ইউনিয়ন বাছুন</option>{(upazilaList[upazila] || []).map((item) => <option key={item}>{item}</option>)}</select>
      <input name="password" type="password" minLength="6" placeholder="নতুন পাসওয়ার্ড" required />
      <input name="password2" type="password" placeholder="পাসওয়ার্ড আবার লিখুন" required />
      <label>এনআইডির সামনের ছবি<input name="front" type="file" accept="image/*" /></label>
      <label>এনআইডির পেছনের ছবি<input name="back" type="file" accept="image/*" /></label>
      <button disabled={busy}>{busy ? 'নিবন্ধন হচ্ছে...' : 'রেজিস্ট্রেশন করুন'}</button>
    </form><a href="#login">আগে রেজিস্ট্রেশন করেছেন? লগইন করুন</a></div>;
  };

  const Dashboard = () => {
    if (!user) return <Login />;
    if (!dashboard) return <div className="card">লোড হচ্ছে...</div>;
    const mine = dashboard.posts || [];
    const today = new Date().toLocaleDateString('en-CA');
    const todayPosts = mine.filter((post) => post.date === today);
    return <>
      <h2>{user.name}</h2>
      <Stat items={[['আজকের পোস্ট', bn(todayPosts.length)], ['মোট স্কোর', bn(dashboard.totalScore)]]} />
      <Stat items={dashboard.ranks.map(([label, rank, total]) => [label, `#${bn(rank)} / ${bn(total)}`])} />
      <div className="card"><h2>আজকের পোস্ট জমা দিন</h2><form onSubmit={submitPost}>
        <select name="platform">{['Facebook', 'YouTube', 'X', 'Instagram', 'TikTok', 'অন্যান্য'].map((item) => <option key={item}>{item}</option>)}</select>
        <textarea name="text" placeholder="পোস্টে কী লিখেছেন" required />
        <input name="link" type="url" placeholder="পোস্টের লিংক" required />
        <button disabled={busy}>পোস্ট জমা দিন</button>
      </form></div>
      <div className="card"><Table headers={['মাধ্যম', 'পোস্ট', 'তারিখ']} rows={todayPosts.map((post) => [post.platform, <>{post.text} <a href={post.link} target="_blank" rel="noreferrer">লিংক</a></>, post.date])} /></div>
    </>;
  };

  const VotePage = () => {
    if (!user) return <Login />;
    const vote = async (eid, cand) => {
      if (!confirm(`${cand}-কে ভোট দেবেন? পরে বদলানো যাবে না।`)) return;
      try { await api(`/api/elections/${eid}/vote`, { method: 'POST', body: JSON.stringify({ cand }) }); await loadElections(); }
      catch (err) { setError(err.message); }
    };
    return <><h2>নির্বাচন</h2>{elections.map((election) => {
      const myVote = myVotes.find((item) => item.eid === election._id);
      return <div className="card" key={election._id}><b>{election.title}</b>{myVote ? <p>আপনি ভোট দিয়েছেন: <b>{myVote.cand}</b></p> : election.open ? election.cands.map((cand) => <button key={cand} onClick={() => vote(election._id, cand)}>{cand}-কে ভোট দিন</button>) : <p>ভোট গ্রহণ বন্ধ</p>}</div>;
    })}{!elections.length && <div className="card">কোনো নির্বাচন উপলব্ধ নেই</div>}</>;
  };

  const Admin = () => {
    const [logged, setLogged] = useState(false);
    const pinLogin = async (event) => {
      event.preventDefault();
      try {
        const values = Object.fromEntries(new FormData(event.currentTarget));
        await api('/api/admin/login', { method: 'POST', body: JSON.stringify(values) });
        setLogged(true);
        await loadAdmin();
      } catch (err) { setError(err.message); }
    };
    if (!user) return <Login />;
    if (!logged) return <div className="card narrow"><h2>এডমিন লগইন</h2><form onSubmit={pinLogin}><input name="pin" type="password" placeholder="এডমিন পিন" required /><button>প্রবেশ করুন</button></form></div>;
    if (!adminData) return <div className="card">লোড হচ্ছে...</div>;
    const createElection = async (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const cands = values.cands.split(',').map((item) => item.trim()).filter(Boolean);
      try { await api('/api/admin/elections', { method: 'POST', body: JSON.stringify({ title: values.title, level: values.level, area: values.area, cands }) }); await loadAdmin(); event.currentTarget.reset(); }
      catch (err) { setError(err.message); }
    };
    const toggle = async (id, open) => {
      await api(`/api/admin/elections/${id}`, { method: 'PATCH', body: JSON.stringify({ open }) });
      await loadAdmin();
    };
    return <>
      <h2>এডমিন ড্যাশবোর্ড</h2>
      <Stat items={[['সক্রিয় সদস্য', bn(new Set(adminData.posts.map((post) => post.uid?._id)).size)], ['মোট সদস্য', bn(adminData.users.length)], ['পোস্ট', bn(adminData.posts.length)]]} />
      <div className="card"><Table headers={['সদস্য', 'মাধ্যম', 'পোস্ট']} rows={adminData.posts.map((post) => [post.uid?.name || 'অজ্ঞাত', post.platform, post.text])} /></div>
      {adminData.elections.map((election) => {
        const votes = adminData.votes.filter((vote) => vote.eid?._id === election._id);
        return <div className="card" key={election._id}><b>{election.title}</b><Table headers={['প্রার্থী', 'ভোট']} rows={election.cands.map((cand) => [cand, bn(votes.filter((vote) => vote.cand === cand).length)])} /><button onClick={() => toggle(election._id, !election.open)}>{election.open ? 'ভোট বন্ধ করুন' : 'ভোট চালু করুন'}</button></div>;
      })}
      <div className="card narrow"><h2>নতুন নির্বাচন</h2><form onSubmit={createElection}>
        <input name="title" placeholder="নির্বাচনের নাম" required />
        <select name="level"><option value="central">কেন্দ্রীয়</option><option value="district">জেলা</option><option value="upazila">উপজেলা</option><option value="union">ইউনিয়ন</option></select>
        <input name="area" placeholder="এলাকার নাম (কেন্দ্রীয় হলে ফাঁকা)" />
        <input name="cands" placeholder="প্রার্থী, কমা দিয়ে আলাদা" required />
        <button>নির্বাচন তৈরি করুন</button>
      </form></div>
    </>;
  };

  return <>
    <header><div className="brand"><img className="brand-logo small" src="/zcf-logo.jpg" alt="ZCF লোগো" /><b>জিয়া সাইবার ফোর্স - ZCF</b></div><nav>{nav.map(([key, label]) => key === 'logout' ? <button className="nav-button" key={key} onClick={logout}>{label}</button> : <a key={key} href={`#${key}`} className={page === key ? 'on' : ''}>{label}</a>)}</nav></header>
    <main>{error && <div className="alert">{error}</div>}
      {page === 'home' && <Home />}
      {page === 'login' && <Login />}
      {page === 'register' && <Register />}
      {page === 'dash' && <Dashboard />}
      {page === 'vote' && <VotePage />}
      {page === 'admin' && <Admin />}
      {page === 'contact' && <div className="card"><h2>যোগাযোগ</h2><p>সহায়তার জন্য আপনার ইউনিটের দায়িত্বশীলের সাথে যোগাযোগ করুন।</p></div>}
    </main>
  </>;
}
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

const LANGUAGES = ['javascript', 'typescript', 'python', 'java', 'cpp', 'html', 'css', 'json'];

export default function Dashboard({ session, onLogout }) {
  const { token, user } = session;
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [name, setName] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    api('/api/rooms', { token })
      .then((d) => setRooms(d.rooms))
      .catch((e) => {
        setError(e.message);
        if (/expired|Login/.test(e.message)) onLogout();
      });
  }, [token]);

  const create = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { room } = await api('/api/rooms', { method: 'POST', token, body: { name, language } });
      navigate(`/room/${room._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const copyLink = async (id) => {
    await navigator.clipboard.writeText(`${window.location.origin}/room/${id}`);
    setCopied(id);
    setTimeout(() => setCopied(''), 1500);
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-10">
        <h1 className="text-xl font-semibold">CodeRoom</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-mute">{user.name}</span>
          <button onClick={onLogout} className="text-mute hover:text-text">Log out</button>
        </div>
      </header>

      <form onSubmit={create} className="flex flex-wrap gap-3 mb-3">
        <input className="flex-1 min-w-[12rem]" placeholder="Room name, e.g. DSA practice" value={name} onChange={(e) => setName(e.target.value)} required />
        <select value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <button className="rounded bg-accent text-ink font-medium px-4 hover:bg-[#f5c868]">Create room</button>
      </form>
      {error && <p role="alert" className="text-sm text-[#F29B6B] mb-3">{error}</p>}

      <h2 className="text-sm text-mute mt-10 mb-3">Your rooms</h2>
      {rooms.length === 0 ? (
        <p className="text-mute">No rooms yet. Create one above, then send its link to a friend.</p>
      ) : (
        <ul className="divide-y divide-line border border-line rounded">
          {rooms.map((r) => (
            <li key={r._id} className="flex items-center justify-between px-4 py-3">
              <Link to={`/room/${r._id}`} className="hover:text-accent">
                {r.name} <span className="font-mono text-xs text-mute ml-2">{r.language}</span>
              </Link>
              <button onClick={() => copyLink(r._id)} className="text-sm text-mute hover:text-text">
                {copied === r._id ? 'Link copied' : 'Copy invite link'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

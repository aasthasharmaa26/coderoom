import { useState } from 'react';
import { api } from '../api.js';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: form });
      onLogin({ token: data.token, user: data.user });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-full grid md:grid-cols-2">
      <section className="hidden md:flex flex-col justify-between p-12 bg-panel border-r border-line">
        <h1 className="text-2xl font-semibold">CodeRoom</h1>
        <pre className="font-mono text-sm leading-7 text-mute whitespace-pre-wrap">
{`function pairUp(room) {
  const you = room.join('you');
  const friend = room.join('friend');
  // you both type here, at the same time
  return [you, friend];
}`}
        </pre>
        <p className="text-mute max-w-sm">Open a room, share the link, and write code together with live cursors.</p>
      </section>

      <section className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h2 className="text-xl font-semibold">{mode === 'login' ? 'Log in' : 'Create your account'}</h2>

          {mode === 'register' && (
            <label className="block space-y-1">
              <span className="text-sm text-mute">Name</span>
              <input className="w-full" value={form.name} onChange={set('name')} required />
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-sm text-mute">Email</span>
            <input className="w-full" type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-mute">Password</span>
            <input className="w-full" type="password" minLength={6} value={form.password} onChange={set('password')} required />
          </label>

          {error && <p role="alert" className="text-sm text-[#F29B6B]">{error}</p>}

          <button disabled={busy} className="w-full rounded bg-accent text-ink font-medium py-2 hover:bg-[#f5c868] disabled:opacity-60">
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>

          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="text-sm text-mute hover:text-text">
            {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Log in'}
          </button>
        </form>
      </section>
    </main>
  );
}

import { useEffect, useState } from 'react';
import './design.css';
import Intro from './components/Intro';
import Login from './components/Login';
import DashboardLayout from './components/DashboardLayout';
import { request } from './config';

export default function App() {
  const [intro, setIntro] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [session, setSession] = useState();
  const [error, setError] = useState('');

  async function restore(user) {
    try {
      const account = user || await request('/api/auth/me');
      const history = await request('/api/history');
      setSession({ account, history });
      setError('');
    } catch (err) {
      setSession(null);
      if (err.status !== 401) setError('Cannot load your session. Check the local server.');
    }
  }

  useEffect(() => {
    const expire = () => setSession(null);
    window.addEventListener('ev-expired', expire);
    const timer = setTimeout(() => restore(), 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('ev-expired', expire);
    };
  }, []);

  async function logout() {
    try {
      await request('/api/auth/logout', { method: 'POST' });
      setSession(null);
      setError('');
    } catch { setError('Sign-out failed. Check your connection and try again.'); }
  }

  if (intro) return <Intro finish={setIntro} />;
  if (session === undefined) return <main className="min-h-screen grid place-items-center bg-darkBg text-glowCyan">Opening EV.AI…</main>;
  return <>
    {error && <p role="alert" className="fixed top-0 z-50 w-full text-center bg-red-950 text-white p-2">{error}</p>}
    {session ? <DashboardLayout key={session.account.id} {...session} onLogout={logout} /> : <Login onLogin={restore} />}
  </>;
}

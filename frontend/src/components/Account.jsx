import { useState } from 'react';
import { request, submit } from '../config';

export default function Account({ account, onLogout, messages, setMessages, isDetecting }) {
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState(false);

  async function change(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.password !== data.repeat) return setNotice('New passwords do not match.');
    try {
      await submit('/api/auth/password', { current: data.current, password: data.password });
      form.reset();
      setNotice('Password updated. Other sessions have been signed out.');
    } catch (error) { setNotice(error.message); }
  }

  async function clear() {
    try {
      await request('/api/history', { method: 'DELETE' });
      setMessages(prev => prev.slice(0, 1));
      setConfirm(false);
      setNotice('Diagnostic history cleared.');
    } catch (error) { setNotice(error.message); }
  }

  function download() {
    const report = messages.slice(1).map(m => [m.role, m.text, ...(m.sources || [])].join('\n')).join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([report], { type: 'text/plain' }));
    a.download = 'EV-diagnostics.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  return <section className="glass-panel p-6 rounded-2xl space-y-4 text-sm">
    <div className="flex items-center justify-between flex-wrap gap-2">
      <span className="break-all">{account.email}</span>
      <button className="text-red-300" onClick={onLogout}>Sign out</button>
    </div>
    <p className="text-gray-400">The server saves your last 50 diagnostic queries and answers.</p>
    <div className="flex gap-5 flex-wrap">
      <button disabled={isDetecting || messages.length < 2} className="text-glowCyan disabled:opacity-40" onClick={download}>Export history</button>
      <button disabled={isDetecting || messages.length < 2} className="text-red-300 disabled:opacity-40" onClick={() => confirm ? clear() : setConfirm(true)}>{confirm ? 'Delete saved history permanently' : 'Clear history'}</button>
      {confirm && <button onClick={() => setConfirm(false)}>Cancel</button>}
    </div>
    <details>
      <summary className="cursor-pointer text-glowCyan">Change password</summary>
      <form onSubmit={change} className="mt-3 space-y-3">
        {['current','password','repeat'].map((name,i) => <label key={name} className="block">{['Current password','New password (12 characters minimum)','Repeat new password'][i]}
          <input className="block w-full p-3 mt-1 bg-black/40 border border-white/20 rounded-lg" type="password" name={name} minLength={12} maxLength={256} autoComplete={i ? 'new-password' : 'current-password'} required />
        </label>)}
        <button className="bg-glowCyan rounded-xl text-black font-bold py-2 px-4">Update password</button>
      </form>
    </details>
    <p role="status">{notice}</p>
  </section>;
}

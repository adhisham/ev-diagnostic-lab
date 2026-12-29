import { useState, useRef } from 'react';
import { ArrowRight, Eye, EyeOff, X, Search, Activity, History, ArrowDown } from 'lucide-react';
import { submit } from '../config';

import { Brand, Vehicle } from './Vehicle';

const samples = [
  ['Battery', 'BMS_001', 'Cell capacity mismatch', 'One or more cells may hold less charge than the rest of the pack. Compare the reported cell readings.'],
  ['Charging', 'CHG_002', 'Charging interrupted', 'The charger lost its control signal. Review the station message and when the session stopped.'],
  ['Motor', 'MOT_001', 'Position sensor signal', 'The motor controller received an unexpected position reading. Compare the speed and position logs.'],
];

export default function Login({ onLogin }) {
  const dialog = useRef(null);
  const [selected, setSelected] = useState(0);
  const [, code, title, description] = samples[selected];
  function openForm(create) {
    setRegister(create);
    setError('');
    setVisible(false);
    dialog.current.querySelector('form')?.reset();
    dialog.current.showModal();
    requestAnimationFrame(() => dialog.current?.querySelector('input')?.focus());
  }
  const [register, setRegister] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function authenticate(event) {
    event.preventDefault();
    const { email, password, confirm } = Object.fromEntries(new FormData(event.currentTarget));
    if (register && password !== confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const account = await submit(register ? '/api/auth/register' : '/api/auth/login', { email, password });
      await onLogin(account);
    } catch (err) {
      setError(err.status ? err.message : 'Cannot connect to the diagnostic server.');
    } finally { setBusy(false); }
  }

  const field = 'block w-full mt-2 px-4 py-3 rounded-xl bg-black/40 text-white border border-white/15 focus:outline-none focus:border-glowCyan';
  return (
    <div className="ev-home">
      <header className="ev-wrap ev-nav">
        <Brand />
        <a href="#guide">How it works</a>
        <button onClick={() => openForm(false)}>Sign in</button>
        <button className="ev-outline-btn" onClick={() => openForm(true)}>Create account</button>
      </header>
      <main>
        <div className="ev-wrap ev-hero">
          <section>
            <p className="ev-kicker">Electric vehicle diagnostics</p>
            <h1>Understand EV<br/> <em>fault codes.</em></h1>
            <p className="ev-lead">EV.AI helps EV owners, students and technicians turn a scanner code into a plain-language explanation, possible causes and questions to bring to a service visit.</p>
            <div className="ev-actions">
              <button onClick={() => openForm(true)}>Get started <ArrowRight size={18}/></button>
              <a href="#guide">How it works <ArrowDown size={16}/></a>
            </div>
          </section>
          <section className="ev-example" aria-label="Interactive fault examples">
            <div className="ev-switch">{samples.map(([name],i) =>
              <button key={name} aria-pressed={i === selected} onClick={() => setSelected(i)}>{name}</button>
            )}</div>
            <Vehicle point={selected} />
            <div className="ev-result" aria-live="polite">
              <div><strong>{code}</strong><span>Simulator example</span></div>
              <h2>{title}</h2><p>{description}</p>
            </div>
          </section>
        </div>
        <section id="guide" className="ev-wrap ev-guide">
          <h2>How it works</h2>
          <div className="ev-columns">
            <article><Search/><h3>Look up a code</h3><p>Type or speak a code from your scanner. Search 9,533 OBD-II entries and see when a definition needs manufacturer confirmation.</p></article>
            <article><Activity/><h3>Explore an example</h3><p>Practice with simulated battery, motor and charging alerts. Open an alert in the terminal to see what it means.</p></article>
            <article><History/><h3>Keep a record</h3><p>Review your last 50 questions and answers. Export your history to share with a technician or revisit it later.</p></article>
          </div>
        </section>
      </main>
      <footer className="ev-wrap">EV.AI is a learning and reference tool. It does not connect to your vehicle. Ask a qualified EV technician to confirm real faults.</footer>
      <dialog ref={dialog} aria-labelledby="form-title" className="ev-dialog">
        <button aria-label="Close" className="absolute top-5 right-5 text-gray-400 hover:text-white" onClick={() => dialog.current.close()}><X size={20}/></button>
        <section>
          <h2 id="form-title" className="text-2xl font-bold">{register ? 'Create your account' : 'Sign in'}</h2>
          <p className="mt-2 text-sm text-gray-400">Accounts are stored on this diagnostic server.</p>
          <form key={String(register)} onSubmit={authenticate} className="mt-6 space-y-5 text-sm">
            <label className="block">Email address<input className={field} type="email" name="email" autoComplete="username" maxLength={254} required /></label>
            <div>
              <label htmlFor="password">Password</label>
              <div className="relative">
                <input id="password" className={field + ' pr-14'} type={visible ? 'text' : 'password'} name="password" minLength={12} maxLength={256} autoComplete={register ? 'new-password' : 'current-password'} required />
                <button type="button" className="absolute right-4 top-3 text-gray-300" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
              </div>
            </div>
            {register && <label className="block">Confirm password<input className={field} name="confirm" type="password" autoComplete="new-password" required /><span className="block text-gray-400 mt-2">Use at least 12 characters.</span></label>}
            {error && <p role="alert" className="text-red-300">{error}</p>}
            <button disabled={busy} className="flex justify-center gap-3 items-center bg-glowCyan hover:bg-white text-black font-bold rounded-xl p-3 w-full disabled:opacity-60">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18}/></button>
          </form>
          <button disabled={busy} onClick={() => { setRegister(!register); setError(''); setVisible(false); }} className="mt-6 text-sm text-glowCyan">{register ? 'Already registered? Sign in' : 'New here? Create an account'}</button>
        </section>
      </dialog>
    </div>
  );
}

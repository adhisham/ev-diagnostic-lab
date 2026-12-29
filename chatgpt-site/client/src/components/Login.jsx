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
  const [selected, setSelected] = useState(0);
  const [, code, title, description] = samples[selected];
  return (
    <div className="ev-home">
      <header className="ev-wrap ev-nav">
        <Brand />
        <a href="#guide">How it works</a>
        <button className="ev-outline-btn" onClick={onLogin}>Open dashboard</button>
      </header>
      <main>
        <div className="ev-wrap ev-hero">
          <section>
            <p className="ev-kicker">Electric vehicle diagnostics</p>
            <h1>Understand EV<br/> <em>fault codes.</em></h1>
            <p className="ev-lead">EV.AI helps EV owners, students and technicians turn a scanner code into a plain-language explanation, possible causes and questions to bring to a service visit.</p>
            <div className="ev-actions">
              <button onClick={onLogin}>Open dashboard</button>
              <a href="#guide">How it works</a>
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
    </div>
  );
}

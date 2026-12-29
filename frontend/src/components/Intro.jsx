import { useEffect } from 'react';
import { Brand } from './Vehicle';

export default function Intro({ finish }) {
  useEffect(() => {
    const end = () => finish(false);
    const timer = setTimeout(end, 1650);
    const escape = e => { if (e.key === 'Escape') end(); };
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('keydown', escape);
      clearTimeout(timer);
    };
  }, [finish]);

  return <main className="ev-intro">
    <Brand />


    <button onClick={() => finish(false)}>Skip intro →</button>
  </main>;
}

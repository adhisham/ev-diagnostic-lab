import { request } from '../config';
import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, BookOpen, AlertTriangle, Zap, Shield, Cpu, Radio, Battery, ChevronDown, ChevronUp } from 'lucide-react';

import DTC_CODES from '../codes.json';

const PREFIX_META = {
  BMS: { label: 'Battery Mgmt', color: 'text-green-400 border-green-500/40 bg-green-500/10', dot: 'bg-green-400', icon: <Battery size={14} /> },
  CHG: { label: 'Charging',     color: 'text-yellow-400 border-yellow-400/40 bg-yellow-500/10', dot: 'bg-yellow-400', icon: <Zap size={14} /> },
  MOT: { label: 'Motor',        color: 'text-elecPurple border-purple-500/40 bg-purple-500/10',   dot: 'bg-purple-400', icon: <Cpu size={14} /> },
  CAN: { label: 'CAN Bus',      color: 'text-blue-400 border-blue-400/40 bg-blue-500/10',   dot: 'bg-blue-400',   icon: <Radio size={14} /> },
  SAF: { label: 'Safety',       color: 'text-red-400 border-red-500/40 bg-red-500/10',     dot: 'bg-red-400',    icon: <Shield size={14} /> },
  INV: { label: 'Inverter',     color: 'text-glowCyan border-glowCyan/40 bg-glowCyan/10',  dot: 'bg-glowCyan',   icon: <Zap size={14} /> },
};

function DtcCard({ dtc, index }) {
  const [expanded, setExpanded] = useState(false);
  const meta = PREFIX_META[dtc.prefix];
  const isCritical = dtc.severity === 'critical';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, ease: 'easeOut' }}
      className={`glass-panel rounded-2xl border overflow-hidden ${isCritical ? 'border-red-500/20' : 'border-white/5'} shadow-[0_4px_20px_rgba(0,0,0,0.4)] group`}
    >
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full text-left px-6 py-5 flex items-start gap-4 hover:bg-white/[0.02] transition-colors duration-200"
      >
        {/* Severity dot */}
        <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${isCritical ? 'bg-red-500 shadow-[0_0_8px_rgba(248,113,113,0.8)] animate-pulse' : 'bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.6)]'}`} />

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <span className="font-mono text-xs font-bold tracking-widest text-white/90">{dtc.id}</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${meta.color}`}>
              {meta.icon} {meta.label}
            </span>
            <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${isCritical ? 'text-red-400 border-red-500/30 bg-red-500/10' : 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'}`}>
              {dtc.severity.toUpperCase()}
            </span>
          </div>
          <p className="text-sm text-gray-300 leading-snug font-medium">{dtc.title}</p>
          <p className="text-[10px] font-mono text-gray-600 mt-1">Simulator · {dtc.system}</p>
        </div>

        <div className="text-gray-500 shrink-0 mt-1">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 border-t border-white/5 pt-5 space-y-5">
              <div>
                <p className="text-[9px] font-mono text-gray-500 uppercase tracking-widest mb-2">Root Cause</p>
                <p className="text-sm text-gray-300 leading-relaxed">{dtc.cause}</p>
              </div>
              <div>
                <p className="text-[9px] font-mono text-gray-500 uppercase tracking-widest mb-3">Next steps</p>
                <ol className="space-y-2">
                  {dtc.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-gray-300">
                      <span className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black ${meta.color} border`}>{i + 1}</span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              {isCritical && (
                <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-mono">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>CRITICAL SAFETY EVENT — Refer real faults to qualified EV service personnel.</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function KnowledgeBase({ openCode }) {
  const [query, setQuery] = useState('');
  const [obd, setObd] = useState([]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const rows = await request('/api/codes?q=' + encodeURIComponent(query), { signal: controller.signal });
        setObd(rows);
      } catch { if (!controller.signal.aborted) setObd([]); }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const [activeFilter, setActiveFilter] = useState('ALL');

  const prefixes = ['ALL', 'BMS', 'CHG', 'MOT', 'CAN', 'SAF', 'INV'];

  const filtered = useMemo(() => {
    return DTC_CODES.filter(d => {
      const matchPrefix = activeFilter === 'ALL' || d.prefix === activeFilter;
      const q = query.toLowerCase();
      const matchSearch = !q || d.id.toLowerCase().includes(q) || d.title.toLowerCase().includes(q) || d.cause.toLowerCase().includes(q);
      return matchPrefix && matchSearch;
    });
  }, [query, activeFilter]);

  const criticalCount = DTC_CODES.filter(d => d.severity === 'critical').length;

  return (
    <div className="flex flex-col h-full w-full p-6 md:p-10 overflow-y-auto scrollbar-thin scrollbar-thumb-glowCyan/20 z-10 relative">

      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-white tracking-widest uppercase drop-shadow-[0_0_15px_rgba(255,255,255,0.4)] flex items-center gap-4">
            <BookOpen className="text-glowCyan drop-shadow-[0_0_10px_rgba(0,240,255,0.6)]" size={28} />
            Knowledge Base
          </h2>
          <p className="text-glowCyan/60 font-mono text-xs uppercase tracking-[0.2em] mt-2 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            9,533 OBD-II · {DTC_CODES.length} simulated DTCs · {criticalCount} Critical Codes
          </p>
        </div>
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search code, keyword..."
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-white placeholder-gray-600 focus:outline-none focus:border-glowCyan/50 focus:shadow-[0_0_20px_rgba(0,240,255,0.1)] transition-all"
          />
        </div>
      </div>

      {/* Prefix Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-8">
        {prefixes.map(p => {
          const meta = p === 'ALL' ? null : PREFIX_META[p];
          const isActive = activeFilter === p;
          return (
            <button
              key={p}
              onClick={() => setActiveFilter(p)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono text-[11px] uppercase tracking-widest border transition-all duration-200 ${
                isActive
                  ? (meta ? `${meta.color} font-bold shadow-lg` : 'text-white bg-white/10 border-white/30 font-bold')
                  : 'text-gray-500 border-white/10 hover:text-white hover:border-white/20 bg-black/20'
              }`}
            >
              {meta && <span>{meta.icon}</span>}
              {p}
            </button>
          );
        })}
      </div>

      {query.trim() && activeFilter === 'ALL' && <div className="mb-6 space-y-2">
        <button className="text-glowCyan text-sm underline" onClick={() => openCode(query.trim())}>Open query in terminal →</button>
        {obd.map(row => <button key={row.code} onClick={() => openCode(row.code)} className="flex text-left w-full rounded-xl border border-white/10 hover:border-glowCyan p-4 gap-4 text-sm"><span className="text-glowCyan">{row.code}</span>{row.title}</button>)}
      </div>}
      {/* DTC Cards */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 text-gray-600 font-mono text-sm gap-4">
          <Search size={48} className="opacity-20" />
          <p>No matching simulator cards.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((dtc, i) => <DtcCard key={dtc.id} dtc={dtc} index={i} />)}
        </div>
      )}
    </div>
  );
}

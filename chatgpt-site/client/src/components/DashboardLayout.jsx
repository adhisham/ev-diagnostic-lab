import { Brand } from './Vehicle';
import { preferences } from '../config';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TerminalSquare, Activity, BookOpen, Settings, LogOut, Info } from 'lucide-react';
import DiagnosticTerminal from './DiagnosticTerminal';
import TelemetryDashboard from './TelemetryDashboard';
import KnowledgeBase from './KnowledgeBase';
import SystemConfig from './SystemConfig';

export default function DashboardLayout({ onLogout, account, history }) {
  const [activeTab, setActiveTab] = useState('terminal'); // 'terminal', 'telemetry', 'manuals', 'settings'

  const [prefs] = useState(() => preferences(account.id));
  const [draft, setDraft] = useState('');
  const openCode = code => { setDraft(code); setActiveTab('terminal'); };
  const [messages, setMessages] = useState(() => [{
    id: 1, role: 'ai',
    text: 'Enter one or more codes, such as P0A80, CHG_002 or ENC_001. The last 50 results are saved to your account.\n\nTraining only. Lookup uses the OBDex catalog and simulator examples. Confirm vehicle-specific faults with a technician.',
    sources: ['System'], mode: 'system',
  }, ...history.flatMap(row => [
    { id: 'q' + row.id, role: 'user', text: row.query },
    { id: 'a' + row.id, role: 'ai', text: row.answer, sources: row.sources, mode: row.mode, model: row.model, dbUsed: row.db_used },
  ])]);
  const [isDetecting, setIsDetecting] = useState(false);
  const navItems = [
    { id: 'terminal', label: 'Diagnostic Terminal', icon: <TerminalSquare size={18} /> },
    { id: 'telemetry', label: 'Fleet Telemetry', icon: <Activity size={18} /> },
    { id: 'manuals', label: 'Knowledge Base', icon: <BookOpen size={18} /> },
    { id: 'settings', label: 'System Config', icon: <Settings size={18} /> },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'terminal':
        return <DiagnosticTerminal prefs={prefs} inputValue={draft} setInputValue={setDraft} messages={messages} setMessages={setMessages} isDetecting={isDetecting} setIsDetecting={setIsDetecting} />;
      case 'telemetry':
        return <TelemetryDashboard openCode={openCode} />;
      case 'manuals':
        return <KnowledgeBase openCode={openCode} />;
      case 'settings':
        return <SystemConfig {...{ prefs, account, onLogout, isDetecting, messages, setMessages }} />;
      default:
        return <DiagnosticTerminal prefs={prefs} inputValue={draft} setInputValue={setDraft} messages={messages} setMessages={setMessages} isDetecting={isDetecting} setIsDetecting={setIsDetecting} />;
    }
  };

  return (
    <div className="ev-workspace flex flex-col md:flex-row h-dvh w-full bg-darkBg text-white overflow-hidden font-sans selection:bg-glowCyan selection:text-black">

      {/* Modern Sci-Fi Background FX */}
      <div className="absolute inset-0 bg-circuit opacity-[0.02] pointer-events-none"></div>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyberBlue/10 via-darkBg to-black pointer-events-none"></div>

      {/* Sidebar Navigation */}
      <nav className="w-full md:w-[260px] flex md:flex-col shrink-0 glass-panel border-r border-white/5 z-20 relative bg-darkBg/60 backdrop-blur-2xl shadow-[5px_0_30px_rgba(0,0,0,0.5)]">
        <div className="hidden md:flex p-8 border-b border-white/5 items-center justify-between">
          <Brand />
        </div>

        <div className="flex-1 flex md:block md:py-8 md:space-y-3 md:px-5 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id} aria-label={item.label} title={item.label}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-center md:justify-start gap-4 md:px-5 py-4 rounded-2xl font-mono text-xs tracking-widest uppercase transition-all duration-300 relative group overflow-hidden ${
                 activeTab === item.id
                ? 'text-black bg-glowCyan shadow-[0_0_20px_rgba(0,240,255,0.4)] font-bold border border-glowCyan'
                : 'text-gray-400 border border-transparent hover:text-white hover:bg-white/5 hover:border-white/10'
                }`}
            >
              {activeTab === item.id && (
                <motion.div layoutId="sidebar-active" className="absolute inset-0 bg-gradient-to-r from-glowCyan to-neonBlue opacity-90 -z-10"></motion.div>
              )}
              {activeTab !== item.id && (
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/5 to-white/0 -translate-x-full group-hover:animate-shimmer"></div>
              )}
              <span className={`transition-transform duration-300 ${activeTab === item.id ? 'scale-110' : ''}`}>
                 {item.icon}
              </span>
              <span className="hidden md:inline mt-0.5">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="hidden md:block p-5 border-t border-white/5 bg-black/20">
          <div className="bg-black/40 p-5 rounded-2xl border border-white/5 mb-4 shadow-[inset_0_2px_10px_rgba(0,0,0,0.3)]">
            <div className="text-[9px] text-gray-500 font-mono mb-3 tracking-widest uppercase">Signed in</div>
            <div className="flex items-center gap-3 text-sm text-white font-mono">
              <div className="relative flex items-center justify-center w-3 h-3">
                 <div className="absolute w-full h-full rounded-full bg-green-500 animate-ping opacity-70"></div>
                 <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_#22c55e]"></div>
              </div>
              <span className="truncate" title={account.email}>{account.email}</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-black font-mono text-[11px] uppercase tracking-widest transition-all duration-300"
          >
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 min-w-0 relative z-10 flex flex-col overflow-hidden">
        {/* Top Navbar / Title Bar */}
        <header className="h-12 md:h-20 border-b border-white/5 glass-panel bg-darkBg/40 flex items-center justify-between px-3 md:px-8 shrink-0 shadow-sm backdrop-blur-md">
          <h1 className="text-white font-black tracking-widest uppercase text-sm md:text-lg flex items-center gap-3">
            <span className="text-glowCyan opacity-90 drop-shadow-[0_0_8px_rgba(0,240,255,0.5)]">{navItems.find(item => item.id === activeTab).label}</span>
          </h1>
          <div className="flex items-center gap-4">
             <div className="h-6 w-[1px] bg-white/10 hidden md:block"></div>
             <div className="text-[10px] font-mono text-gray-400 tracking-[0.2em] uppercase flex items-center gap-2">
               <Info size={12} className="text-glowCyan" />
               Training
             </div>
          </div>
        </header>

        {/* Dynamic View Component */}
        <div className="flex-1 relative overflow-hidden bg-gradient-to-b from-transparent to-black/30">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="h-full w-full"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

    </div>
  );
}

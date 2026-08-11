import React, { useState } from 'react';
import {
  Layers,
  Send,
  ArrowLeftRight,
  Database,
  Link as LinkIcon,
  Users,
  Activity,
  Server,
  RefreshCw,
  Terminal,
  Wifi,
  WifiOff,
  Radio,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenConnectModal: () => void;
  onOpenDockerModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenConnectModal,
  onOpenDockerModal,
}) => {
  const { config, wsConnected, statistics, refreshAll, loading } = useRabbitMQ();

  const tabs = [
    { id: 'topology', label: 'Topology Visualizer', icon: Layers },
    { id: 'publisher', label: 'Publish Message', icon: Send },
    { id: 'exchanges', label: 'Exchanges', icon: ArrowLeftRight },
    { id: 'queues', label: 'Queues', icon: Database },
    { id: 'bindings', label: 'Bindings', icon: LinkIcon },
    { id: 'consumers', label: 'Consumers & Inbox', icon: Users },
    { id: 'events', label: 'Live Audit Log', icon: Activity },
  ];

  return (
    <header className="sticky top-0 z-40 p-4 sm:p-6 pb-0">
      <div className="max-w-[1400px] mx-auto bg-[#161B22] border border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl space-y-4">
        {/* Main Header Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Brand Logo & Connection Info */}
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 shrink-0">
              <Radio className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight flex items-center gap-2">
                <span>RabbitPulse</span>
                <span className="text-slate-500 font-normal text-xs font-mono bg-[#0B0E14] px-2 py-0.5 rounded-md border border-slate-800">
                  v2.4.0 AMQP
                </span>
              </h1>
              <p className="text-xs text-slate-500 font-mono truncate max-w-xs sm:max-w-md">
                {config.connected
                  ? `amqp://${config.host}:${config.port}/${config.vhost}`
                  : 'Disconnected from AMQP broker'}
              </p>
            </div>
          </div>

          {/* Controls & Badges */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Health Badge */}
            <button
              id="btn-connection-status"
              onClick={onOpenConnectModal}
              className={`flex items-center gap-2 bg-[#0B0E14] border border-slate-800 rounded-full px-3.5 py-1.5 transition text-xs font-mono cursor-pointer hover:border-slate-700 ${
                config.connected ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  config.connected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className="font-bold">{config.connected ? 'HEALTHY' : 'OFFLINE'}</span>
            </button>

            {/* Quick Live Rates Badge */}
            <div className="hidden sm:flex items-center gap-3 bg-[#0B0E14] border border-slate-800 rounded-full px-4 py-1.5 text-xs font-mono">
              <span className="text-slate-400">
                Pub: <strong className="text-emerald-400">{statistics.publishRate} msg/s</strong>
              </span>
              <span className="text-slate-700">•</span>
              <span className="text-slate-400">
                Sub: <strong className="text-orange-400">{statistics.consumeRate} msg/s</strong>
              </span>
            </div>

            {/* Docker Guide Button */}
            <button
              id="btn-docker-guide"
              onClick={onOpenDockerModal}
              className="bg-[#0B0E14] hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-medium px-3.5 py-2 rounded-xl transition flex items-center gap-1.5"
              title="Docker Setup Instructions"
            >
              <Terminal className="w-3.5 h-3.5 text-orange-400" />
              <span className="hidden sm:inline">Docker Guide</span>
            </button>

            {/* Refresh button */}
            <button
              id="btn-refresh-state"
              onClick={refreshAll}
              disabled={loading}
              className="p-2 bg-[#0B0E14] hover:bg-slate-800 border border-slate-800 rounded-xl text-slate-300 hover:text-white transition"
              title="Refresh State"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-orange-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* View Tabs Bar - Bento Pill Nav */}
        <div className="flex space-x-1.5 overflow-x-auto pb-1 pt-2 border-t border-slate-800/80 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                    : 'bg-[#0B0E14] text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 border border-slate-800/80'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.id === 'consumers' && statistics.totalUnacked > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-orange-400 text-slate-950">
                    {statistics.totalUnacked}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};

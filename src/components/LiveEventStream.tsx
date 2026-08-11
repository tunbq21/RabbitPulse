import React, { useState } from 'react';
import { Activity, Trash2, Filter, Wifi, CheckCircle2, AlertCircle, Radio, Send, Database, Users } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';
import { RealtimeEvent } from '../types';

export const LiveEventStream: React.FC = () => {
  const { realtimeEvents, clearEventLog, wsConnected } = useRabbitMQ();

  const [filterType, setFilterType] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<RealtimeEvent | null>(null);

  const filteredEvents = realtimeEvents.filter((e) => {
    if (filterType === 'all') return true;
    return e.type.includes(filterType);
  });

  const getEventBadge = (type: string) => {
    if (type === 'message:published') {
      return { label: 'PUBLISHED', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' };
    } else if (type === 'message:routed') {
      return { label: 'ROUTED', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' };
    } else if (type === 'message:consumed') {
      return { label: 'CONSUMED', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
    } else if (type === 'message:acked') {
      return { label: 'ACKED', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' };
    } else if (type === 'message:nacked' || type === 'message:requeued') {
      return { label: 'NACKED', color: 'bg-rose-500/20 text-rose-400 border-rose-500/30' };
    } else if (type.includes('consumer')) {
      return { label: 'CONSUMER', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' };
    }
    return { label: type.toUpperCase(), color: 'bg-slate-500/20 text-slate-400 border-slate-500/30' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
            <Activity className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <span>Real-Time Audit Log & Message Stream</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${wsConnected ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border-rose-500/30'}`}>
                {wsConnected ? 'WebSocket Live' : 'WS Offline'}
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Live broadcast feed of all broker events: publishing, routing, consumer ACKs, and NACK requeues.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-[#0B0E14] px-3.5 py-2 rounded-xl border border-slate-800 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none font-medium"
            >
              <option value="all">All Events</option>
              <option value="published">Published</option>
              <option value="routed">Routed</option>
              <option value="consumed">Consumed</option>
              <option value="ack">ACK / NACK</option>
              <option value="consumer">Consumer Events</option>
            </select>
          </div>

          <button
            onClick={clearEventLog}
            className="p-2.5 bg-[#0B0E14] hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition"
            title="Clear Stream Log"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stream List */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-3 max-h-[600px] overflow-y-auto">
        {filteredEvents.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs font-mono bg-[#0B0E14] rounded-2xl border border-slate-800/50">
            No events logged yet. Publish a message or start a consumer to see real-time updates!
          </div>
        ) : (
          filteredEvents.map((evt) => {
            const badge = getEventBadge(evt.type);
            const isSelected = selectedEvent?.id === evt.id;

            return (
              <div
                key={evt.id}
                onClick={() => setSelectedEvent(evt)}
                className={`p-4 bg-[#0B0E14] border rounded-2xl transition cursor-pointer hover:border-slate-700 text-xs space-y-2 ${
                  isSelected ? 'border-orange-500 bg-[#161B22]' : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${badge.color}`}>
                      {badge.label}
                    </span>
                    <span className="font-mono text-slate-300 font-medium">
                      {evt.type}
                    </span>
                  </div>

                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(evt.timestamp).toLocaleTimeString()}
                  </span>
                </div>

                {/* Event summary preview */}
                <div className="text-[11px] font-mono text-slate-400 bg-[#161B22] p-2.5 rounded-xl border border-slate-800/80 truncate">
                  {JSON.stringify(evt.data)}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Event Details Drawer */}
      {selectedEvent && (
        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-3 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="font-bold text-sm text-white font-mono">
              Event Details: {selectedEvent.id}
            </h3>
            <button
              onClick={() => setSelectedEvent(null)}
              className="text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-xl bg-[#0B0E14] border border-slate-800"
            >
              Close
            </button>
          </div>

          <pre className="p-4 bg-[#0B0E14] rounded-2xl text-emerald-400 font-mono text-xs overflow-x-auto border border-slate-800">
            {JSON.stringify(selectedEvent, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

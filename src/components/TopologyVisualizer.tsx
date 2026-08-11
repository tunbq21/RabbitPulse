import React, { useState } from 'react';
import {
  Send,
  ArrowLeftRight,
  Database,
  Users,
  Plus,
  Play,
  Zap,
  Info,
  ExternalLink,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Radio,
} from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';
import { Exchange, Queue, Binding, Consumer, ExchangeType } from '../types';

interface TopologyVisualizerProps {
  onNavigateToPublisher: (exchangeName?: string) => void;
  onNavigateToExchanges: () => void;
  onNavigateToQueues: () => void;
  onNavigateToBindings: () => void;
  onNavigateToConsumers: (queueName?: string) => void;
}

export const TopologyVisualizer: React.FC<TopologyVisualizerProps> = ({
  onNavigateToPublisher,
  onNavigateToExchanges,
  onNavigateToQueues,
  onNavigateToBindings,
  onNavigateToConsumers,
}) => {
  const { exchanges, queues, bindings, consumers, activeParticles, config, statistics } = useRabbitMQ();

  const [selectedNode, setSelectedNode] = useState<{
    type: 'exchange' | 'queue' | 'binding' | 'consumer';
    id: string;
    data: any;
  } | null>(null);

  const totalMessagesInQueues = queues.reduce((acc, q) => acc + q.messageCount, 0);

  // Group bindings by exchange
  const getBindingsForExchange = (exchangeName: string) => {
    return bindings.filter((b) => b.sourceExchange === exchangeName);
  };

  // Group consumers by queue
  const getConsumersForQueue = (queueName: string) => {
    return consumers.filter((c) => c.queueName === queueName);
  };

  const getExchangeTypeBadgeColor = (type: ExchangeType) => {
    switch (type) {
      case 'direct':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'fanout':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'topic':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      case 'headers':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Bento Top Header Banner */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-500/10 border border-orange-500/20 rounded-xl text-orange-400">
              <Zap className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Real-Time Broker Topology Flow</h2>
              <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
                Live AMQP pipeline directly synchronized with RabbitMQ. Publish test messages to see instant exchange topic routing and queue dispatching.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            id="btn-topo-quick-publish"
            onClick={() => onNavigateToPublisher()}
            className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-orange-500/10"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish Test Payload</span>
          </button>
        </div>
      </div>

      {/* Disconnected Warning overlay */}
      {!config.connected && (
        <div className="p-4 bg-orange-500/10 border border-orange-500/30 rounded-2xl text-orange-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Radio className="w-5 h-5 shrink-0 text-orange-400 animate-pulse" />
            <div>
              <span className="font-bold">Broker Disconnected: </span>
              <span>
                Please verify your RabbitMQ host configuration or launch local AMQP via <code className="bg-[#0B0E14] px-1.5 py-0.5 rounded text-orange-200 font-mono">docker compose up -d</code>.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Bento Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-5">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Total Queue Depth</div>
          <div className="text-3xl font-mono font-bold text-white">{totalMessagesInQueues}</div>
          <div className="mt-2 text-xs text-emerald-500 flex items-center gap-1 font-mono">
            <span>●</span> {statistics.publishRate} msg/sec in
          </div>
        </div>

        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-5">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Unacked Msgs</div>
          <div className="text-3xl font-mono font-bold text-orange-400">{statistics.totalUnacked}</div>
          <div className="mt-2 text-xs text-slate-500 font-mono">Pending consumer ACK</div>
        </div>

        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-5">
          <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Active Consumers</div>
          <div className="text-3xl font-mono font-bold text-white">{consumers.length}</div>
          <div className="mt-2 text-xs text-blue-400 font-mono">Listening to queues</div>
        </div>

        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-5 bg-gradient-to-br from-orange-500/10 to-transparent">
          <div className="text-[10px] font-bold text-orange-500 uppercase tracking-widest mb-2">Total Bindings</div>
          <div className="text-3xl font-mono font-bold text-white">{bindings.length}</div>
          <div className="mt-2 text-xs text-slate-500 font-mono">Across {exchanges.length} exchanges</div>
        </div>
      </div>

      {/* Main Bento Flow Grid */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        {/* Animated Particles Overlay */}
        {activeParticles.map((p) => (
          <div
            key={p.id}
            className="absolute z-30 px-3 py-1 bg-orange-500 text-white text-[11px] font-mono font-bold rounded-full shadow-xl border border-white/40 pointer-events-none animate-ping"
            style={{
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            🚀 {p.label}
          </div>
        ))}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Column 1: Publisher Entry */}
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-400" />
                <span>1. Publishers</span>
              </span>
              <span className="text-[10px] bg-[#0B0E14] text-slate-400 px-2.5 py-0.5 rounded-md font-mono border border-slate-800">
                PRODUCER
              </span>
            </div>

            <div className="bg-[#0B0E14] border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">Active AMQP Client</span>
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Sends JSON or text payloads using AMQP routing keys and headers directly to broker exchanges.
              </p>
              <button
                onClick={() => onNavigateToPublisher()}
                className="w-full py-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Publish New Message</span>
              </button>
            </div>
          </div>

          {/* Column 2: Exchanges */}
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-orange-400" />
                <span>2. Exchanges ({exchanges.length})</span>
              </span>
              <button
                onClick={onNavigateToExchanges}
                className="text-[11px] text-orange-400 hover:underline font-semibold"
              >
                Manage
              </button>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {exchanges.map((ex) => {
                const exBindings = getBindingsForExchange(ex.name);
                const isSelected = selectedNode?.id === ex.name;

                return (
                  <div
                    key={ex.name}
                    onClick={() => setSelectedNode({ type: 'exchange', id: ex.name, data: ex })}
                    className={`bg-[#0B0E14] border-l-4 border-orange-500 border-r border-t border-b border-slate-800 rounded-2xl p-4 transition cursor-pointer hover:border-orange-500/60 ${
                      isSelected ? 'border-orange-500 bg-[#161B22] shadow-xl' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white truncate max-w-[140px]" title={ex.name}>
                        {ex.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${getExchangeTypeBadgeColor(
                          ex.type
                        )}`}
                      >
                        {ex.type}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Bound to {exBindings.length} queues</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateToPublisher(ex.name);
                        }}
                        className="text-orange-400 hover:underline text-[10px] font-semibold flex items-center gap-1"
                      >
                        <span>Send Message</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Column 3: Queues */}
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <Database className="w-4 h-4 text-emerald-400" />
                <span>3. Queues ({queues.length})</span>
              </span>
              <button
                onClick={onNavigateToQueues}
                className="text-[11px] text-orange-400 hover:underline font-semibold"
              >
                Manage
              </button>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {queues.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs">
                  No queues declared.
                  <button
                    onClick={onNavigateToQueues}
                    className="block mx-auto mt-2 text-orange-400 font-semibold hover:underline"
                  >
                    + Declare Queue
                  </button>
                </div>
              ) : (
                queues.map((q) => {
                  const qConsumers = getConsumersForQueue(q.name);
                  const isSelected = selectedNode?.id === q.name;

                  return (
                    <div
                      key={q.name}
                      onClick={() => setSelectedNode({ type: 'queue', id: q.name, data: q })}
                      className={`bg-[#0B0E14] border-l-4 border-emerald-500 border-r border-t border-b border-slate-800 rounded-2xl p-4 transition cursor-pointer hover:border-emerald-500/60 ${
                        isSelected ? 'border-emerald-500 bg-[#161B22] shadow-xl' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white truncate max-w-[130px]" title={q.name}>
                          {q.name}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 font-bold">
                          {q.messageCount} msgs
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-1 text-[10px] text-slate-400 font-mono">
                        <div>Ready: <span className="text-slate-200 font-bold">{q.messagesReady}</span></div>
                        <div>Unacked: <span className="text-orange-400 font-bold">{q.messagesUnacked}</span></div>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                        <span>Consumers: {qConsumers.length}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToConsumers(q.name);
                          }}
                          className="text-orange-400 hover:underline text-[10px] font-semibold flex items-center gap-1"
                        >
                          <span>+ Consumer</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Column 4: Consumers */}
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-400" />
                <span>4. Consumers ({consumers.length})</span>
              </span>
              <button
                onClick={() => onNavigateToConsumers()}
                className="text-[11px] text-orange-400 hover:underline font-semibold"
              >
                Manage
              </button>
            </div>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {consumers.length === 0 ? (
                <div className="p-6 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs">
                  No active consumers.
                  <button
                    onClick={() => onNavigateToConsumers()}
                    className="block mx-auto mt-2 text-orange-400 font-semibold hover:underline"
                  >
                    + Add Consumer
                  </button>
                </div>
              ) : (
                consumers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedNode({ type: 'consumer', id: c.id, data: c })}
                    className="bg-[#0B0E14] border-l-4 border-purple-500 border-r border-t border-b border-slate-800 rounded-2xl p-4 text-xs space-y-2 cursor-pointer hover:border-purple-500/60 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white truncate max-w-[120px]" title={c.queueName}>
                        {c.queueName}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-md font-mono font-bold">
                        {c.autoAck ? 'Auto-ACK' : 'Manual ACK'}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 flex justify-between font-mono">
                      <span>Consumed: <strong className="text-white">{c.messagesConsumed}</strong></span>
                      <span>Prefetch: <strong className="text-white">{c.prefetch}</strong></span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Entity Drawer / Details */}
      {selectedNode && (
        <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl animate-fadeIn space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-orange-400" />
              <h3 className="font-bold text-sm uppercase tracking-widest text-white">
                {selectedNode.type} Details: {selectedNode.id}
              </h3>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-xl bg-[#0B0E14] border border-slate-800 font-medium"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
            {selectedNode.type === 'exchange' && (
              <>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800">
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Exchange Type</span>
                  <span className="font-bold text-orange-400 text-sm uppercase">{selectedNode.data.type}</span>
                </div>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800">
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Properties</span>
                  <span className="text-slate-200">
                    Durable: {String(selectedNode.data.durable)} | AutoDelete: {String(selectedNode.data.autoDelete)}
                  </span>
                </div>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Quick Action</span>
                    <span className="text-slate-300 text-[11px]">Publish to exchange</span>
                  </div>
                  <button
                    onClick={() => onNavigateToPublisher(selectedNode.data.name)}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl text-xs font-sans transition shadow-lg shadow-orange-500/20"
                  >
                    Publish Message
                  </button>
                </div>
              </>
            )}

            {selectedNode.type === 'queue' && (
              <>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800">
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Queue Depth</span>
                  <span className="text-emerald-400 font-bold text-sm">
                    {selectedNode.data.messagesReady} ready / {selectedNode.data.messagesUnacked} unacked
                  </span>
                </div>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800">
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Configuration</span>
                  <span className="text-slate-200">
                    Durable: {String(selectedNode.data.durable)} | AutoDelete: {String(selectedNode.data.autoDelete)}
                  </span>
                </div>
                <div className="bg-[#0B0E14] p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">Quick Action</span>
                    <span className="text-slate-300 text-[11px]">Attach consumer</span>
                  </div>
                  <button
                    onClick={() => onNavigateToConsumers(selectedNode.data.name)}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl text-xs font-sans transition shadow-lg shadow-orange-500/20"
                  >
                    Start Consumer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

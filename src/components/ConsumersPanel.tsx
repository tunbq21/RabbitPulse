import React, { useState } from 'react';
import { Users, Plus, Trash2, CheckCircle2, XCircle, RotateCcw, ShieldAlert, X, Mail, Inbox } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

interface ConsumersPanelProps {
  initialQueue?: string;
}

export const ConsumersPanel: React.FC<ConsumersPanelProps> = ({ initialQueue }) => {
  const { queues, consumers, unackedMessages, startConsumer, cancelConsumer, ackMessage, nackMessage } = useRabbitMQ();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedQueue, setSelectedQueue] = useState(initialQueue || queues[0]?.name || '');
  const [autoAck, setAutoAck] = useState(false);
  const [prefetch, setPrefetch] = useState(1);
  const [processDelayMs, setProcessDelayMs] = useState(500);

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQueue) {
      setModalError('Please select a queue to consume from');
      return;
    }

    setSubmitting(true);
    setModalError(null);

    try {
      await startConsumer({
        queueName: selectedQueue,
        autoAck,
        prefetch,
        processDelayMs,
      });

      setIsModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'Failed to start consumer');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (consumerId: string) => {
    if (confirm('Stop and cancel this consumer in RabbitMQ?')) {
      try {
        await cancelConsumer(consumerId);
      } catch (err: any) {
        alert(`Error cancelling consumer: ${err.message}`);
      }
    }
  };

  const handleAck = async (consumerId: string, deliveryTag: number) => {
    try {
      await ackMessage(consumerId, deliveryTag);
    } catch (err: any) {
      alert(`Error ACK message: ${err.message}`);
    }
  };

  const handleNack = async (consumerId: string, deliveryTag: number, requeue: boolean) => {
    try {
      await nackMessage(consumerId, deliveryTag, requeue);
    } catch (err: any) {
      alert(`Error NACK message: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Active AMQP Consumers ({consumers.length})</h2>
            <p className="text-xs text-slate-400">
              Real consumers connected over AMQP listening to queues. Supports Auto-ACK and Manual ACK/NACK requeue workflows.
            </p>
          </div>
        </div>

        <button
          id="btn-start-consumer"
          onClick={() => {
            if (queues.length > 0) setSelectedQueue(queues[0].name);
            setIsModalOpen(true);
          }}
          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>Start Consumer</span>
        </button>
      </div>

      {/* Active Consumers Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {consumers.length === 0 ? (
          <div className="col-span-full p-12 text-center border border-dashed border-slate-800 rounded-3xl text-slate-500 text-xs bg-[#161B22]">
            No active consumers running on RabbitMQ.
            <button
              onClick={() => setIsModalOpen(true)}
              className="block mx-auto mt-3 text-orange-400 font-semibold hover:underline"
            >
              + Start a Consumer
            </button>
          </div>
        ) : (
          consumers.map((c) => (
            <div
              key={c.id}
              className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4 hover:border-slate-700 transition"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-sm text-white truncate max-w-[160px]" title={c.queueName}>
                    {c.queueName}
                  </h3>
                  <span className="text-[10px] text-slate-500 font-mono">Tag: {c.consumerTag}</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                    c.autoAck
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                      : 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                  }`}
                >
                  {c.autoAck ? 'Auto-ACK' : 'Manual ACK'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono p-3 bg-[#0B0E14] rounded-2xl border border-slate-800/80">
                <div>
                  <span className="text-slate-500 block text-[10px]">CONSUMED</span>
                  <span className="text-slate-200 font-bold">{c.messagesConsumed}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">PREFETCH</span>
                  <span className="text-slate-200 font-bold">{c.prefetch}</span>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-800 pt-4">
                <button
                  onClick={() => handleCancel(c.id)}
                  className="px-3.5 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Stop Consumer</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Manual Consumer Inbox (Unacknowledged Messages) */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Inbox className="w-5 h-5 text-orange-400" />
            <h3 className="font-bold text-base text-white tracking-tight">Manual Consumer Inbox (Unacked Messages)</h3>
          </div>
          <span className="px-3 py-1 bg-orange-500/10 border border-orange-500/30 text-orange-400 text-xs font-mono font-bold rounded-full">
            {unackedMessages.length} Pending Unacked
          </span>
        </div>

        {unackedMessages.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs font-mono bg-[#0B0E14] rounded-2xl border border-slate-800/50">
            Inbox clear. No unacknowledged messages waiting for manual ACK/NACK.
          </div>
        ) : (
          <div className="space-y-3">
            {unackedMessages.map((m) => (
              <div
                key={`${m.consumerId}_${m.deliveryTag}`}
                className="p-4 bg-[#0B0E14] border border-slate-800 rounded-2xl text-xs space-y-2 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1 font-mono flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Queue:</span>
                    <span className="font-bold text-white">{m.queueName}</span>
                    <span className="text-slate-500">| Key:</span>
                    <span className="text-orange-400 font-bold">{m.routingKey}</span>
                  </div>
                  <div className="text-slate-300 bg-[#161B22] p-2.5 rounded-xl border border-slate-800 text-[11px] overflow-x-auto font-mono">
                    {m.payload}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleAck(m.consumerId || '', m.deliveryTag || 0)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ACK</span>
                  </button>

                  <button
                    onClick={() => handleNack(m.consumerId || '', m.deliveryTag || 0, true)}
                    className="px-3.5 py-2 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>NACK (Requeue)</span>
                  </button>

                  <button
                    onClick={() => handleNack(m.consumerId || '', m.deliveryTag || 0, false)}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition flex items-center gap-1.5 shadow"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>NACK (Reject/DLX)</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Start Consumer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#161B22] border border-slate-800 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B0E14]">
              <h3 className="font-bold text-base text-white">Start Real RabbitMQ Consumer</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleStart} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Queue Name</label>
                <select
                  value={selectedQueue}
                  onChange={(e) => setSelectedQueue(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                >
                  {queues.map((q) => (
                    <option key={q.name} value={q.name}>
                      {q.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoAck}
                    onChange={(e) => setAutoAck(e.target.checked)}
                    className="rounded bg-[#0B0E14] border-slate-800 text-orange-500"
                  />
                  <span className="font-semibold text-slate-300">
                    Auto-ACK (Automatically acknowledge message immediately upon receipt)
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-slate-400 mb-1">Prefetch Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={prefetch}
                    onChange={(e) => setPrefetch(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Process Delay (ms)</label>
                  <input
                    type="number"
                    min={0}
                    value={processDelayMs}
                    onChange={(e) => setProcessDelayMs(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                  />
                </div>
              </div>

              {modalError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs">
                  {modalError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[#0B0E14] border border-slate-800 rounded-xl text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl shadow-lg"
                >
                  {submitting ? 'Starting...' : 'Start Consumer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

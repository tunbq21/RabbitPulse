import React, { useState } from 'react';
import { Database, Plus, Trash2, RefreshCw, Users, ShieldAlert, X, Flame } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

interface QueuesPanelProps {
  onNavigateToConsumers: (queueName: string) => void;
  onNavigateToBindings: () => void;
}

export const QueuesPanel: React.FC<QueuesPanelProps> = ({ onNavigateToConsumers, onNavigateToBindings }) => {
  const { queues, createQueue, deleteQueue, purgeQueue } = useRabbitMQ();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [durable, setDurable] = useState(true);
  const [autoDelete, setAutoDelete] = useState(false);
  const [exclusive, setExclusive] = useState(false);

  // Queue arguments
  const [dlx, setDlx] = useState('');
  const [dlk, setDlk] = useState('');
  const [messageTtl, setMessageTtl] = useState<number | ''>('');
  const [maxPriority, setMaxPriority] = useState<number | ''>('');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);

    const args: Record<string, any> = {};
    if (dlx.trim()) args['x-dead-letter-exchange'] = dlx.trim();
    if (dlk.trim()) args['x-dead-letter-routing-key'] = dlk.trim();
    if (typeof messageTtl === 'number' && messageTtl > 0) args['x-message-ttl'] = messageTtl;
    if (typeof maxPriority === 'number' && maxPriority > 0) args['x-max-priority'] = maxPriority;

    try {
      await createQueue({
        name: name.trim(),
        durable,
        autoDelete,
        exclusive,
        arguments: args,
      });

      setName('');
      setDlx('');
      setDlk('');
      setMessageTtl('');
      setMaxPriority('');
      setIsModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'Failed to declare queue');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (qName: string) => {
    if (confirm(`Are you sure you want to delete queue "${qName}" from RabbitMQ?`)) {
      try {
        await deleteQueue(qName);
      } catch (err: any) {
        alert(`Error deleting queue: ${err.message}`);
      }
    }
  };

  const handlePurge = async (qName: string) => {
    if (confirm(`Purge all messages in queue "${qName}"?`)) {
      try {
        const count = await purgeQueue(qName);
        alert(`Purged ${count} messages from ${qName}`);
      } catch (err: any) {
        alert(`Error purging queue: ${err.message}`);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-emerald-400">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Queues ({queues.length})</h2>
            <p className="text-xs text-slate-400">
              Message buffers hosted inside RabbitMQ. Inspect message counts, unacked states, and Dead Letter Exchanges.
            </p>
          </div>
        </div>

        <button
          id="btn-declare-queue"
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>Declare Queue</span>
        </button>
      </div>

      {/* Queues List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {queues.length === 0 ? (
          <div className="col-span-full p-12 text-center border border-dashed border-slate-800 rounded-3xl text-slate-500 text-sm bg-[#161B22]">
            No queues declared in RabbitMQ.
            <button
              onClick={() => setIsModalOpen(true)}
              className="block mx-auto mt-3 px-5 py-2.5 bg-orange-600 text-white font-bold text-xs rounded-xl shadow-lg"
            >
              + Declare First Queue
            </button>
          </div>
        ) : (
          queues.map((q) => (
            <div
              key={q.name}
              className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4 hover:border-slate-700 transition"
            >
              <div>
                <div className="flex items-start justify-between">
                  <h3 className="font-bold text-sm text-white truncate max-w-[180px]" title={q.name}>
                    {q.name}
                  </h3>
                  <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold rounded-md border border-emerald-500/30">
                    {q.messageCount} msgs
                  </span>
                </div>

                {/* Queue Stats breakdown */}
                <div className="mt-4 p-3 bg-[#0B0E14] rounded-2xl border border-slate-800/80 grid grid-cols-2 gap-2 text-xs font-mono">
                  <div>
                    <span className="text-slate-500 block text-[10px]">READY</span>
                    <span className="text-emerald-400 font-bold">{q.messagesReady}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">UNACKED</span>
                    <span className="text-orange-400 font-bold">{q.messagesUnacked}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">CONSUMERS</span>
                    <span className="text-blue-400 font-bold">{q.consumerCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">DURABLE</span>
                    <span className="text-slate-300 font-bold">{String(q.durable)}</span>
                  </div>
                </div>

                {/* Special arguments display */}
                {q.arguments && Object.keys(q.arguments).length > 0 && (
                  <div className="mt-3 text-[10px] font-mono text-orange-400 bg-orange-500/10 p-2.5 rounded-xl border border-orange-500/20 space-y-0.5">
                    {q.arguments['x-dead-letter-exchange'] && (
                      <div>DLX: {q.arguments['x-dead-letter-exchange']}</div>
                    )}
                    {q.arguments['x-message-ttl'] && (
                      <div>TTL: {q.arguments['x-message-ttl']}ms</div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                <div className="flex gap-2">
                  <button
                    onClick={() => onNavigateToConsumers(q.name)}
                    className="px-3 py-1.5 bg-[#0B0E14] hover:bg-slate-800 text-orange-400 rounded-xl text-xs font-semibold border border-slate-800 transition flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>+ Consumer</span>
                  </button>

                  <button
                    onClick={() => handlePurge(q.name)}
                    className="p-2 text-slate-400 hover:text-orange-400 rounded-xl hover:bg-orange-500/10 transition"
                    title="Purge Queue Messages"
                  >
                    <Flame className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => handleDelete(q.name)}
                  className="p-2 text-slate-500 hover:text-rose-400 rounded-xl hover:bg-rose-500/10 transition"
                  title="Delete Queue"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Declare Queue Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#161B22] border border-slate-800 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B0E14]">
              <h3 className="font-bold text-base text-white">Declare Queue</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Queue Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. orders_queue"
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={durable}
                    onChange={(e) => setDurable(e.target.checked)}
                    className="rounded bg-[#0B0E14] border-slate-800 text-orange-500"
                  />
                  <span className="font-semibold text-slate-300">Durable (Survives broker restart)</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoDelete}
                    onChange={(e) => setAutoDelete(e.target.checked)}
                    className="rounded bg-[#0B0E14] border-slate-800 text-orange-500"
                  />
                  <span className="font-semibold text-slate-300">Auto-delete (Deleted when last consumer unsubscribes)</span>
                </label>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-800">
                <span className="font-bold text-slate-400 block uppercase tracking-wider text-[11px]">
                  Advanced Arguments (DLX & TTL)
                </span>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Dead Letter Ex</label>
                    <input
                      type="text"
                      value={dlx}
                      onChange={(e) => setDlx(e.target.value)}
                      placeholder="e.g. dlx_exchange"
                      className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Dead Letter Key</label>
                    <input
                      type="text"
                      value={dlk}
                      onChange={(e) => setDlk(e.target.value)}
                      placeholder="e.g. dead.orders"
                      className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Message TTL (ms)</label>
                    <input
                      type="number"
                      value={messageTtl}
                      onChange={(e) => setMessageTtl(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                      placeholder="e.g. 60000"
                      className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Max Priority (0-255)</label>
                    <input
                      type="number"
                      value={maxPriority}
                      onChange={(e) => setMaxPriority(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                      placeholder="e.g. 10"
                      className="w-full px-3 py-1.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono"
                    />
                  </div>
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
                  {submitting ? 'Declaring...' : 'Declare Queue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

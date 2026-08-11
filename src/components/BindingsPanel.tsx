import React, { useState } from 'react';
import { Link as LinkIcon, Plus, Trash2, ArrowRight, HelpCircle, X, ShieldAlert, Sparkles } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

export const BindingsPanel: React.FC = () => {
  const { exchanges, queues, bindings, createBinding, removeBinding } = useRabbitMQ();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sourceExchange, setSourceExchange] = useState(exchanges[0]?.name || '');
  const [destinationQueue, setDestinationQueue] = useState(queues[0]?.name || '');
  const [routingKey, setRoutingKey] = useState('order.*');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceExchange || !destinationQueue) {
      setModalError('Please select both an exchange and a queue');
      return;
    }

    setSubmitting(true);
    setModalError(null);

    try {
      await createBinding({
        sourceExchange,
        destinationQueue,
        routingKey: routingKey.trim(),
      });

      setIsModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'Failed to create binding');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (confirm('Remove this queue binding from RabbitMQ?')) {
      try {
        await removeBinding(id);
      } catch (err: any) {
        alert(`Error removing binding: ${err.message}`);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
            <LinkIcon className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Exchange-to-Queue Bindings ({bindings.length})</h2>
            <p className="text-xs text-slate-400">
              Rules that tell RabbitMQ how to route messages from an Exchange into a Queue based on routing keys or headers.
            </p>
          </div>
        </div>

        <button
          id="btn-create-binding"
          onClick={() => {
            if (exchanges.length > 0) setSourceExchange(exchanges[0].name);
            if (queues.length > 0) setDestinationQueue(queues[0].name);
            setIsModalOpen(true);
          }}
          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>Create Binding</span>
        </button>
      </div>

      {/* Pattern explanation helper banner */}
      <div className="p-5 bg-[#0B0E14] border border-slate-800 rounded-2xl text-xs space-y-3">
        <div className="flex items-center gap-2 text-orange-400 font-bold">
          <Sparkles className="w-4 h-4" />
          <span>RabbitMQ Topic Wildcard Cheat Sheet:</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-300 font-mono text-[11px]">
          <div className="p-3 bg-[#161B22] rounded-xl border border-slate-800">
            <strong className="text-orange-400">#</strong> (hash): Matches zero or more words.
            <div className="text-slate-500 mt-1">e.g. `order.#` matches `order.created.v1`</div>
          </div>
          <div className="p-3 bg-[#161B22] rounded-xl border border-slate-800">
            <strong className="text-orange-400">*</strong> (star): Matches exactly one word.
            <div className="text-slate-500 mt-1">e.g. `order.*` matches `order.created`</div>
          </div>
          <div className="p-3 bg-[#161B22] rounded-xl border border-slate-800">
            <strong className="text-orange-400">exact</strong>: Direct match with exact key.
            <div className="text-slate-500 mt-1">e.g. `order.created`</div>
          </div>
        </div>
      </div>

      {/* Bindings Table / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {bindings.length === 0 ? (
          <div className="col-span-full p-12 text-center border border-dashed border-slate-800 rounded-3xl text-slate-500 text-sm bg-[#161B22]">
            No bindings configured in RabbitMQ.
            <button
              onClick={() => setIsModalOpen(true)}
              className="block mx-auto mt-3 px-5 py-2.5 bg-orange-600 text-white font-bold text-xs rounded-xl shadow-lg"
            >
              + Create First Binding
            </button>
          </div>
        ) : (
          bindings.map((b) => (
            <div
              key={b.id}
              className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl flex items-center justify-between gap-4 hover:border-slate-700 transition"
            >
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="px-3 py-1 bg-[#0B0E14] border border-slate-800 rounded-lg font-bold text-emerald-400">
                    Ex: {b.sourceExchange}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="px-3 py-1 bg-[#0B0E14] border border-slate-800 rounded-lg font-bold text-purple-400">
                    Queue: {b.destinationQueue}
                  </span>
                </div>

                <div className="text-xs">
                  <span className="text-slate-500 font-mono">Routing Key Pattern: </span>
                  <span className="font-mono text-orange-400 font-bold bg-orange-500/10 px-2.5 py-1 rounded-md border border-orange-500/20">
                    {b.routingKey || '(empty / match all)'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => handleRemove(b.id)}
                className="p-2.5 text-slate-500 hover:text-rose-400 rounded-xl hover:bg-rose-500/10 transition shrink-0"
                title="Remove Binding"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {/* Create Binding Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#161B22] border border-slate-800 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B0E14]">
              <h3 className="font-bold text-base text-white">Create Binding</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Source Exchange</label>
                <select
                  value={sourceExchange}
                  onChange={(e) => setSourceExchange(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                >
                  {exchanges.map((ex) => (
                    <option key={ex.name} value={ex.name}>
                      {ex.name} ({ex.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Destination Queue</label>
                <select
                  value={destinationQueue}
                  onChange={(e) => setDestinationQueue(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                >
                  {queues.map((q) => (
                    <option key={q.name} value={q.name}>
                      {q.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Routing Key Pattern</label>
                <input
                  type="text"
                  value={routingKey}
                  onChange={(e) => setRoutingKey(e.target.value)}
                  placeholder="e.g. order.* or order.#"
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                />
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
                  {submitting ? 'Creating...' : 'Create Binding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

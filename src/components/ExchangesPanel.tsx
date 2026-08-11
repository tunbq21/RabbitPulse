import React, { useState } from 'react';
import { ArrowLeftRight, Plus, Trash2, Send, HelpCircle, Check, X, ShieldAlert } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';
import { ExchangeType } from '../types';

interface ExchangesPanelProps {
  onNavigateToPublisher: (exchangeName: string) => void;
}

export const ExchangesPanel: React.FC<ExchangesPanelProps> = ({ onNavigateToPublisher }) => {
  const { exchanges, createExchange, deleteExchange } = useRabbitMQ();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<ExchangeType>('direct');
  const [durable, setDurable] = useState(true);
  const [autoDelete, setAutoDelete] = useState(false);
  const [internal, setInternal] = useState(false);
  const [alternateExchange, setAlternateExchange] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);

    const args: Record<string, any> = {};
    if (alternateExchange.trim()) {
      args['alternate-exchange'] = alternateExchange.trim();
    }

    try {
      await createExchange({
        name: name.trim(),
        type,
        durable,
        autoDelete,
        internal,
        arguments: args,
      });

      setName('');
      setAlternateExchange('');
      setIsModalOpen(false);
    } catch (err: any) {
      setModalError(err.message || 'Failed to declare exchange');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (exName: string) => {
    if (confirm(`Are you sure you want to delete exchange "${exName}" from RabbitMQ?`)) {
      try {
        await deleteExchange(exName);
      } catch (err: any) {
        alert(`Error deleting exchange: ${err.message}`);
      }
    }
  };

  const getTypeBadge = (exType: ExchangeType) => {
    switch (exType) {
      case 'direct':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'fanout':
        return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
      case 'topic':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'headers':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-2xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
            <ArrowLeftRight className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Exchanges ({exchanges.length})</h2>
            <p className="text-xs text-slate-400">
              RabbitMQ message routers that deliver published messages to queues using bindings and keys.
            </p>
          </div>
        </div>

        <button
          id="btn-declare-exchange"
          onClick={() => setIsModalOpen(true)}
          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-orange-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>Declare Exchange</span>
        </button>
      </div>

      {/* Exchanges Table / Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {exchanges.map((ex) => (
          <div
            key={ex.name}
            className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between space-y-4 hover:border-slate-700 transition"
          >
            <div>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-sm text-white truncate max-w-[180px]" title={ex.name}>
                    {ex.name}
                  </h3>
                  {ex.isSystem && (
                    <span className="inline-block mt-1 text-[10px] text-slate-500 font-mono">
                      System Exchange
                    </span>
                  )}
                </div>
                <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${getTypeBadge(ex.type)}`}>
                  {ex.type}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-400 font-mono bg-[#0B0E14] p-3 rounded-2xl border border-slate-800">
                <div>Durable: <strong className="text-slate-200">{String(ex.durable)}</strong></div>
                <div>AutoDelete: <strong className="text-slate-200">{String(ex.autoDelete)}</strong></div>
                <div>Internal: <strong className="text-slate-200">{String(ex.internal)}</strong></div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 pt-4">
              <button
                onClick={() => onNavigateToPublisher(ex.name)}
                className="px-4 py-2 bg-[#0B0E14] hover:bg-slate-800 text-orange-400 rounded-xl text-xs font-semibold border border-slate-800 transition flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish</span>
              </button>

              {!ex.isSystem && ex.name !== '(AMQP default)' && (
                <button
                  onClick={() => handleDelete(ex.name)}
                  className="p-2 text-slate-500 hover:text-rose-400 rounded-xl hover:bg-rose-500/10 transition"
                  title="Delete Exchange"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Declare Exchange Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[#161B22] border border-slate-800 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden text-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B0E14]">
              <h3 className="font-bold text-base text-white">Declare Exchange</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Exchange Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="e.g. orders_exchange"
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as ExchangeType)}
                  className="w-full px-4 py-2.5 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono focus:outline-none focus:border-orange-500"
                >
                  <option value="direct">Direct (Exact routing key match)</option>
                  <option value="fanout">Fanout (Broadcasts to all bound queues)</option>
                  <option value="topic">Topic (Wildcard pattern matching e.g. order.*)</option>
                  <option value="headers">Headers (Matches message headers)</option>
                </select>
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
                  <span className="font-semibold text-slate-300">Auto-delete (Deleted when queues unbind)</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={internal}
                    onChange={(e) => setInternal(e.target.checked)}
                    className="rounded bg-[#0B0E14] border-slate-800 text-orange-500"
                  />
                  <span className="font-semibold text-slate-300">Internal (Can only be published to by other exchanges)</span>
                </label>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Alternate Exchange (Optional)</label>
                <input
                  type="text"
                  value={alternateExchange}
                  onChange={(e) => setAlternateExchange(e.target.value)}
                  placeholder="e.g. unrouted_exchange"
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
                  {submitting ? 'Declaring...' : 'Declare Exchange'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

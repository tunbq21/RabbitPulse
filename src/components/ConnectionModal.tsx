import React, { useState } from 'react';
import { X, Server, Key, Globe, Radio, AlertTriangle, Check, Terminal } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({ isOpen, onClose }) => {
  const { config, connectRabbitMQ, loading, error } = useRabbitMQ();

  const [useUri, setUseUri] = useState<boolean>(false);
  const [amqpUrl, setAmqpUrl] = useState<string>(config.url || 'amqp://guest:guest@localhost:5672/');

  const [host, setHost] = useState<string>(config.host || 'localhost');
  const [port, setPort] = useState<number>(config.port || 5672);
  const [user, setUser] = useState<string>(config.user || 'guest');
  const [pass, setPass] = useState<string>('guest');
  const [vhost, setVhost] = useState<string>(config.vhost || '/');

  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    let success = false;
    if (useUri) {
      success = await connectRabbitMQ({ url: amqpUrl });
    } else {
      success = await connectRabbitMQ({ host, port, user, pass, vhost });
    }

    if (success) {
      onClose();
    }
  };

  const handleQuickPreset = (presetType: 'local' | 'docker' | 'cloudamqp') => {
    setUseUri(false);
    if (presetType === 'local') {
      setHost('localhost');
      setPort(5672);
      setUser('guest');
      setPass('guest');
      setVhost('/');
    } else if (presetType === 'docker') {
      setHost('rabbitmq');
      setPort(5672);
      setUser('guest');
      setPass('guest');
      setVhost('/');
    } else if (presetType === 'cloudamqp') {
      setUseUri(true);
      setAmqpUrl('amqps://user:password@hostname.rmq.cloudamqp.com/vhost');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-xl shadow-2xl max-w-lg w-full overflow-hidden text-slate-100">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center space-x-2">
            <Server className="w-5 h-5 text-amber-500" />
            <h2 className="font-semibold text-lg">RabbitMQ Connection Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Active Connection Banner */}
          <div
            className={`p-3.5 rounded-lg border text-xs flex items-start space-x-3 ${
              config.connected
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            <Radio className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">
                Status: {config.connected ? 'Connected to AMQP Broker' : 'Disconnected'}
              </p>
              {config.connectionError && (
                <p className="mt-1 text-slate-300 font-mono text-[11px] break-all">
                  Error: {config.connectionError}
                </p>
              )}
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-2">
              Quick Connect Presets:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickPreset('local')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs rounded-lg border border-slate-700 font-medium transition text-center"
              >
                Localhost (5672)
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('docker')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs rounded-lg border border-slate-700 font-medium transition text-center"
              >
                Docker ('rabbitmq')
              </button>
              <button
                type="button"
                onClick={() => handleQuickPreset('cloudamqp')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs rounded-lg border border-slate-700 font-medium transition text-center"
              >
                CloudAMQP / URI
              </button>
            </div>
          </div>

          {/* Mode toggle */}
          <div className="flex border-b border-slate-800">
            <button
              type="button"
              onClick={() => setUseUri(false)}
              className={`pb-2 text-xs font-semibold mr-4 transition border-b-2 ${
                !useUri
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Standard Parameters
            </button>
            <button
              type="button"
              onClick={() => setUseUri(true)}
              className={`pb-2 text-xs font-semibold transition border-b-2 ${
                useUri
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Full AMQP URI
            </button>
          </div>

          {!useUri ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-medium text-slate-300 mb-1">Host (RABBITMQ_HOST)</label>
                  <input
                    type="text"
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                    placeholder="localhost"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Port</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(parseInt(e.target.value, 10))}
                    required
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                    placeholder="5672"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Username (RABBITMQ_USER)</label>
                  <input
                    type="text"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                    placeholder="guest"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">Password</label>
                  <input
                    type="password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                    placeholder="guest"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">Virtual Host (VHost)</label>
                <input
                  type="text"
                  value={vhost}
                  onChange={(e) => setVhost(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono"
                  placeholder="/"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">AMQP Connection URI</label>
              <input
                type="text"
                value={amqpUrl}
                onChange={(e) => setAmqpUrl(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-100 focus:outline-none focus:border-amber-500 font-mono text-xs"
                placeholder="amqp://guest:guest@localhost:5672/"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Supports standard AMQP / AMQPS URIs (e.g. CloudAMQP, Amazon MQ for RabbitMQ, Docker instance).
              </p>
            </div>
          )}

          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg text-xs flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium text-slate-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold transition flex items-center space-x-1.5 shadow-lg shadow-amber-500/10"
            >
              {loading ? (
                <span>Connecting...</span>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Connect to AMQP</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

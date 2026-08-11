import React, { useState, useEffect } from 'react';
import { Send, Key, Layers, Code, CheckCircle, AlertCircle, Sparkles, HelpCircle } from 'lucide-react';
import { useRabbitMQ } from '../context/RabbitMQContext';

interface PublisherPanelProps {
  initialExchange?: string;
}

export const PublisherPanel: React.FC<PublisherPanelProps> = ({ initialExchange }) => {
  const { exchanges, publishMessage, bindings, queues } = useRabbitMQ();

  const [selectedExchange, setSelectedExchange] = useState<string>(initialExchange || '(AMQP default)');
  const [routingKey, setRoutingKey] = useState<string>('order.created');
  const [payload, setPayload] = useState<string>(
    JSON.stringify({ orderId: 'ORD-98231', amount: 149.99, customer: 'Alice Johnson', timestamp: new Date().toISOString() }, null, 2)
  );

  const [headers, setHeaders] = useState<Array<{ key: string; value: string }>>([
    { key: 'app-id', value: 'checkout-service' },
    { key: 'environment', value: 'production' },
  ]);

  const [persistent, setPersistent] = useState<boolean>(true);
  const [priority, setPriority] = useState<number>(0);
  const [ttl, setTtl] = useState<number | ''>('');

  const [publishing, setPublishing] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<{ messageId: string; routedQueues: string[] } | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    if (initialExchange) {
      setSelectedExchange(initialExchange);
    }
  }, [initialExchange]);

  const handleAddHeader = () => {
    setHeaders([...headers, { key: '', value: '' }]);
  };

  const handleRemoveHeader = (index: number) => {
    setHeaders(headers.filter((_, i) => i !== index));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    setPublishError(null);
    setLastResult(null);

    // Format headers object
    const headersObj: Record<string, string> = {};
    headers.forEach((h) => {
      if (h.key.trim()) {
        headersObj[h.key.trim()] = h.value.trim();
      }
    });

    try {
      const res = await publishMessage({
        exchange: selectedExchange,
        routingKey,
        payload,
        headers: headersObj,
        properties: {
          persistent,
          priority: priority > 0 ? priority : undefined,
          ttl: typeof ttl === 'number' && ttl > 0 ? ttl : undefined,
        },
      });

      setLastResult({
        messageId: res.message.id,
        routedQueues: res.routedQueues || [],
      });
    } catch (err: any) {
      setPublishError(err.message || 'Failed to publish message to RabbitMQ');
    } finally {
      setPublishing(false);
    }
  };

  // Preview expected queue routing based on exchange rules
  const currentExchangeObj = exchanges.find((e) => e.name === selectedExchange);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl text-orange-400">
              <Send className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Publish Message to RabbitMQ</h2>
              <p className="text-xs text-slate-400">
                Send real messages through AMQP exchanges with routing keys and custom headers.
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPayload(
                  JSON.stringify(
                    { event: 'USER_REGISTERED', userId: 'usr_' + Math.floor(Math.random() * 90000 + 10000), email: 'user@example.com' },
                    null,
                    2
                  )
                )
              }
              className="px-3.5 py-1.5 bg-[#0B0E14] hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold border border-slate-800 transition"
            >
              Preset: User Event
            </button>
            <button
              type="button"
              onClick={() =>
                setPayload(
                  JSON.stringify(
                    { orderId: 'ORD-' + Math.floor(Math.random() * 90000 + 10000), status: 'PAID', total: 89.5 },
                    null,
                    2
                  )
                )
              }
              className="px-3.5 py-1.5 bg-[#0B0E14] hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-semibold border border-slate-800 transition"
            >
              Preset: Order Event
            </button>
          </div>
        </div>

        <form onSubmit={handlePublish} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Target Exchange */}
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                Target Exchange
              </label>
              <select
                value={selectedExchange}
                onChange={(e) => setSelectedExchange(e.target.value)}
                className="w-full px-4 py-3 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-medium text-xs focus:outline-none focus:border-orange-500 transition"
              >
                {exchanges.map((ex) => (
                  <option key={ex.name} value={ex.name}>
                    {ex.name} ({ex.type.toUpperCase()})
                  </option>
                ))}
              </select>
              {currentExchangeObj && (
                <p className="text-[11px] text-slate-400 mt-2 font-mono">
                  Type: <strong className="text-orange-400 uppercase">{currentExchangeObj.type}</strong> | Durable: {String(currentExchangeObj.durable)}
                </p>
              )}
            </div>

            {/* Routing Key */}
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
                Routing Key
              </label>
              <input
                type="text"
                value={routingKey}
                onChange={(e) => setRoutingKey(e.target.value)}
                required
                className="w-full px-4 py-3 bg-[#0B0E14] border border-slate-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-orange-500 transition"
                placeholder="e.g. order.created"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="text-[10px] text-slate-500 self-center font-mono">Suggestions:</span>
                {['order.created', 'order.shipped', 'order.#', 'user.signup', 'logs.error'].map((rk) => (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setRoutingKey(rk)}
                    className="px-2.5 py-0.5 bg-[#0B0E14] hover:bg-slate-800 text-slate-300 text-[10px] font-mono rounded-lg border border-slate-800"
                  >
                    {rk}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Message Payload Editor */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Code className="w-4 h-4 text-orange-400" />
                <span>Message Body (Payload)</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(payload);
                    setPayload(JSON.stringify(parsed, null, 2));
                  } catch {}
                }}
                className="text-[10px] text-orange-400 font-semibold hover:underline"
              >
                Format JSON
              </button>
            </div>
            <textarea
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              rows={6}
              required
              className="w-full p-4 bg-[#0B0E14] border border-slate-800 rounded-2xl text-white font-mono text-xs focus:outline-none focus:border-orange-500 leading-relaxed"
            />
          </div>

          {/* Custom Headers */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                Message Headers (For Headers Exchange & Metadata)
              </label>
              <button
                type="button"
                onClick={handleAddHeader}
                className="text-xs text-orange-400 hover:underline font-semibold"
              >
                + Add Header
              </button>
            </div>

            <div className="space-y-2">
              {headers.map((h, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={h.key}
                    onChange={(e) => {
                      const next = [...headers];
                      next[i].key = e.target.value;
                      setHeaders(next);
                    }}
                    placeholder="Header Key"
                    className="flex-1 px-3.5 py-2 bg-[#0B0E14] border border-slate-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-orange-500"
                  />
                  <input
                    type="text"
                    value={h.value}
                    onChange={(e) => {
                      const next = [...headers];
                      next[i].value = e.target.value;
                      setHeaders(next);
                    }}
                    placeholder="Header Value"
                    className="flex-1 px-3.5 py-2 bg-[#0B0E14] border border-slate-800 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveHeader(i)}
                    className="px-2 py-1 text-slate-500 hover:text-rose-400 text-xs font-bold"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Options: Delivery mode, Priority, TTL */}
          <div className="p-5 bg-[#0B0E14] border border-slate-800 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="chk-persistent"
                checked={persistent}
                onChange={(e) => setPersistent(e.target.checked)}
                className="rounded border-slate-800 bg-[#0B0E14] text-orange-500 focus:ring-orange-500 h-4 w-4"
              />
              <label htmlFor="chk-persistent" className="font-semibold text-slate-200">
                Persistent Delivery (Mode 2)
              </label>
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-mono">Priority (0-9)</label>
              <input
                type="number"
                min={0}
                max={9}
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-1.5 bg-[#161B22] border border-slate-800 rounded-xl text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-400 mb-1 font-mono">Message TTL (ms)</label>
              <input
                type="number"
                value={ttl}
                onChange={(e) => setTtl(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                placeholder="Optional TTL"
                className="w-full px-3 py-1.5 bg-[#161B22] border border-slate-800 rounded-xl text-white font-mono"
              />
            </div>
          </div>

          {/* Error Banner */}
          {publishError && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{publishError}</span>
            </div>
          )}

          {/* Success Banner */}
          {lastResult && (
            <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs space-y-2 animate-fadeIn">
              <div className="flex items-center gap-2 font-bold text-emerald-400">
                <CheckCircle className="w-5 h-5" />
                <span>Message Published to Real RabbitMQ!</span>
              </div>
              <p className="font-mono text-[11px]">Message ID: {lastResult.messageId}</p>
              <div className="flex items-center gap-2">
                <span>Routed to Queues:</span>
                {lastResult.routedQueues.length === 0 ? (
                  <span className="text-orange-400 font-semibold">(No queue matched key / unrouted)</span>
                ) : (
                  lastResult.routedQueues.map((q) => (
                    <span key={q} className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 font-mono rounded-md font-bold">
                      {q}
                    </span>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Submit button */}
          <div className="flex justify-end pt-2">
            <button
              id="btn-publish-submit"
              type="submit"
              disabled={publishing}
              className="px-7 py-3 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center gap-2 shadow-xl shadow-orange-500/20"
            >
              <Send className="w-4 h-4" />
              <span>{publishing ? 'Publishing to Broker...' : 'Publish to RabbitMQ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

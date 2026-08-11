import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  Exchange,
  Queue,
  Binding,
  Consumer,
  RabbitMQConfig,
  RabbitMQMessage,
  RealtimeEvent,
  QueueStatistics,
  ExchangeType,
} from '../types';

interface AnimatedParticle {
  id: string;
  fromType: 'publisher' | 'exchange' | 'binding' | 'queue';
  fromId: string;
  toType: 'exchange' | 'binding' | 'queue' | 'consumer';
  toId: string;
  label: string;
  color: string;
  timestamp: number;
}

interface RabbitMQContextType {
  config: RabbitMQConfig;
  exchanges: Exchange[];
  queues: Queue[];
  bindings: Binding[];
  consumers: Consumer[];
  unackedMessages: RabbitMQMessage[];
  statistics: QueueStatistics;
  realtimeEvents: RealtimeEvent[];
  activeParticles: AnimatedParticle[];
  wsConnected: boolean;
  loading: boolean;
  error: string | null;

  // Actions
  connectRabbitMQ: (params?: { host?: string; port?: number; user?: string; pass?: string; vhost?: string; url?: string }) => Promise<boolean>;
  disconnectRabbitMQ: () => Promise<void>;
  createExchange: (data: { name: string; type: ExchangeType; durable?: boolean; autoDelete?: boolean; internal?: boolean; arguments?: Record<string, any> }) => Promise<void>;
  deleteExchange: (name: string, ifUnused?: boolean) => Promise<void>;
  createQueue: (data: { name: string; durable?: boolean; autoDelete?: boolean; exclusive?: boolean; arguments?: Record<string, any> }) => Promise<void>;
  deleteQueue: (name: string, ifUnused?: boolean, ifEmpty?: boolean) => Promise<void>;
  purgeQueue: (name: string) => Promise<number>;
  createBinding: (data: { sourceExchange: string; destinationQueue: string; routingKey: string; arguments?: Record<string, any> }) => Promise<void>;
  removeBinding: (id: string) => Promise<void>;
  publishMessage: (params: { exchange: string; routingKey: string; payload: string; headers?: Record<string, any>; properties?: any }) => Promise<{ message: RabbitMQMessage; routedQueues: string[] }>;
  startConsumer: (params: { queueName: string; autoAck?: boolean; prefetch?: number; processDelayMs?: number }) => Promise<void>;
  cancelConsumer: (id: string) => Promise<void>;
  ackMessage: (consumerId: string, deliveryTag: number) => Promise<void>;
  nackMessage: (consumerId: string, deliveryTag: number, requeue?: boolean) => Promise<void>;
  refreshAll: () => Promise<void>;
  clearEventLog: () => void;
}

const RabbitMQContext = createContext<RabbitMQContextType | null>(null);

export const RabbitMQProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<RabbitMQConfig>({
    host: 'localhost',
    port: 5672,
    user: 'guest',
    vhost: '/',
    connected: false,
  });

  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [queues, setQueues] = useState<Queue[]>([]);
  const [bindings, setBindings] = useState<Binding[]>([]);
  const [consumers, setConsumers] = useState<Consumer[]>([]);
  const [unackedMessages, setUnackedMessages] = useState<RabbitMQMessage[]>([]);
  const [statistics, setStatistics] = useState<QueueStatistics>({
    totalMessages: 0,
    totalReady: 0,
    totalUnacked: 0,
    totalConsumers: 0,
    totalExchanges: 0,
    totalQueues: 0,
    totalBindings: 0,
    publishRate: 0,
    consumeRate: 0,
    queueDetails: [],
  });

  const [realtimeEvents, setRealtimeEvents] = useState<RealtimeEvent[]>([]);
  const [activeParticles, setActiveParticles] = useState<AnimatedParticle[]>([]);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  const triggerParticle = useCallback((
    fromType: AnimatedParticle['fromType'],
    fromId: string,
    toType: AnimatedParticle['toType'],
    toId: string,
    label: string,
    color = '#3b82f6'
  ) => {
    const pId = `particle_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const newParticle: AnimatedParticle = {
      id: pId,
      fromType,
      fromId,
      toType,
      toId,
      label,
      color,
      timestamp: Date.now(),
    };

    setActiveParticles((prev) => [...prev, newParticle]);

    // Cleanup particle after animation duration
    setTimeout(() => {
      setActiveParticles((prev) => prev.filter((p) => p.id !== pId));
    }, 1500);
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      setLoading(true);
      const [statusRes, topoRes, unackedRes] = await Promise.all([
        fetch('/api/rabbitmq/status'),
        fetch('/api/topology'),
        fetch('/api/unacked-messages'),
      ]);

      if (statusRes.ok) {
        const data = await statusRes.json();
        setConfig(data.config);
        if (data.statistics) setStatistics(data.statistics);
      }

      if (topoRes.ok) {
        const topo = await topoRes.json();
        setExchanges(topo.exchanges || []);
        setQueues(topo.queues || []);
        setBindings(topo.bindings || []);
        setConsumers(topo.consumers || []);
      }

      if (unackedRes.ok) {
        const unacked = await unackedRes.json();
        setUnackedMessages(unacked || []);
      }
      setError(null);
    } catch (err: any) {
      console.error('Error fetching RabbitMQ state:', err);
      setError(err.message || 'Failed to reach backend API');
    } finally {
      setLoading(false);
    }
  }, []);

  // Connect WebSocket for real-time events
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let socket: WebSocket;

    const connectWs = () => {
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        console.log('Real-time WebSocket connected');
        setWsConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const parsed: RealtimeEvent = JSON.parse(event.data);
          
          setRealtimeEvents((prev) => [parsed, ...prev.slice(0, 99)]);

          // Handle event types
          if (parsed.type === 'connection:changed') {
            if (parsed.data.config) setConfig(parsed.data.config);
            if (parsed.data.topology) {
              setExchanges(parsed.data.topology.exchanges || []);
              setQueues(parsed.data.topology.queues || []);
              setBindings(parsed.data.topology.bindings || []);
              setConsumers(parsed.data.topology.consumers || []);
            }
          } else if (parsed.type === 'topology:updated') {
            setExchanges(parsed.data.exchanges || []);
            setQueues(parsed.data.queues || []);
            setBindings(parsed.data.bindings || []);
            setConsumers(parsed.data.consumers || []);
          } else if (parsed.type === 'stats:updated') {
            setStatistics(parsed.data);
          } else if (parsed.type === 'message:published') {
            const { message, routedQueues } = parsed.data;
            // Spawn particle from Publisher to Exchange
            triggerParticle('publisher', 'publisher_node', 'exchange', message.exchange, message.routingKey || 'publish', '#3b82f6');

            // Spawn particles from Exchange to Queues
            if (routedQueues && routedQueues.length > 0) {
              routedQueues.forEach((qName: string) => {
                setTimeout(() => {
                  triggerParticle('exchange', message.exchange, 'queue', qName, message.routingKey || 'route', '#10b981');
                }, 300);
              });
            }
          } else if (parsed.type === 'message:consumed') {
            const { consumerId, queueName, message } = parsed.data;
            // Spawn particle from Queue to Consumer
            triggerParticle('queue', queueName, 'consumer', consumerId, message.id || 'consumed', '#f59e0b');
            refreshAll();
          } else if (parsed.type === 'message:acked' || parsed.type === 'message:nacked' || parsed.type === 'message:requeued') {
            refreshAll();
          } else if (parsed.type === 'consumer:connected' || parsed.type === 'consumer:disconnected') {
            refreshAll();
          }
        } catch (e) {
          console.error('Error handling WS event:', e);
        }
      };

      socket.onclose = () => {
        console.log('WebSocket disconnected, retrying in 3s...');
        setWsConnected(false);
        setTimeout(connectWs, 3000);
      };

      socket.onerror = (err) => {
        console.error('WebSocket error:', err);
      };
    };

    connectWs();
    refreshAll();

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [refreshAll, triggerParticle]);

  // REST API Actions
  const connectRabbitMQ = async (params?: { host?: string; port?: number; user?: string; pass?: string; vhost?: string; url?: string }) => {
    setLoading(true);
    try {
      const res = await fetch('/api/rabbitmq/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params || {}),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to connect');
      
      setConfig(data.config);
      await refreshAll();
      return true;
    } catch (err: any) {
      setError(err.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const disconnectRabbitMQ = async () => {
    try {
      await fetch('/api/rabbitmq/disconnect', { method: 'POST' });
      await refreshAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const createExchange = async (data: { name: string; type: ExchangeType; durable?: boolean; autoDelete?: boolean; internal?: boolean; arguments?: Record<string, any> }) => {
    const res = await fetch('/api/exchanges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create exchange');
    }
    await refreshAll();
  };

  const deleteExchange = async (name: string, ifUnused = false) => {
    const res = await fetch(`/api/exchanges/${encodeURIComponent(name)}?ifUnused=${ifUnused}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to delete exchange');
    }
    await refreshAll();
  };

  const createQueue = async (data: { name: string; durable?: boolean; autoDelete?: boolean; exclusive?: boolean; arguments?: Record<string, any> }) => {
    const res = await fetch('/api/queues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create queue');
    }
    await refreshAll();
  };

  const deleteQueue = async (name: string, ifUnused = false, ifEmpty = false) => {
    const res = await fetch(`/api/queues/${encodeURIComponent(name)}?ifUnused=${ifUnused}&ifEmpty=${ifEmpty}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to delete queue');
    }
    await refreshAll();
  };

  const purgeQueue = async (name: string) => {
    const res = await fetch(`/api/queues/${encodeURIComponent(name)}/purge`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to purge queue');
    }
    const data = await res.json();
    await refreshAll();
    return data.messageCount;
  };

  const createBinding = async (data: { sourceExchange: string; destinationQueue: string; routingKey: string; arguments?: Record<string, any> }) => {
    const res = await fetch('/api/bindings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to create binding');
    }
    await refreshAll();
  };

  const removeBinding = async (id: string) => {
    const res = await fetch(`/api/bindings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to remove binding');
    }
    await refreshAll();
  };

  const publishMessage = async (params: { exchange: string; routingKey: string; payload: string; headers?: Record<string, any>; properties?: any }) => {
    const res = await fetch('/api/messages/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to publish message');
    }
    const data = await res.json();
    await refreshAll();
    return data;
  };

  const startConsumer = async (params: { queueName: string; autoAck?: boolean; prefetch?: number; processDelayMs?: number }) => {
    const res = await fetch('/api/consumers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to start consumer');
    }
    await refreshAll();
  };

  const cancelConsumer = async (id: string) => {
    const res = await fetch(`/api/consumers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to cancel consumer');
    }
    await refreshAll();
  };

  const ackMessage = async (consumerId: string, deliveryTag: number) => {
    const res = await fetch(`/api/messages/${encodeURIComponent(consumerId)}/${deliveryTag}/ack`, {
      method: 'POST',
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to ACK message');
    }
    await refreshAll();
  };

  const nackMessage = async (consumerId: string, deliveryTag: number, requeue = true) => {
    const res = await fetch(`/api/messages/${encodeURIComponent(consumerId)}/${deliveryTag}/nack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requeue }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to NACK message');
    }
    await refreshAll();
  };

  const clearEventLog = () => {
    setRealtimeEvents([]);
  };

  return (
    <RabbitMQContext.Provider
      value={{
        config,
        exchanges,
        queues,
        bindings,
        consumers,
        unackedMessages,
        statistics,
        realtimeEvents,
        activeParticles,
        wsConnected,
        loading,
        error,
        connectRabbitMQ,
        disconnectRabbitMQ,
        createExchange,
        deleteExchange,
        createQueue,
        deleteQueue,
        purgeQueue,
        createBinding,
        removeBinding,
        publishMessage,
        startConsumer,
        cancelConsumer,
        ackMessage,
        nackMessage,
        refreshAll,
        clearEventLog,
      }}
    >
      {children}
    </RabbitMQContext.Provider>
  );
};

export const useRabbitMQ = () => {
  const context = useContext(RabbitMQContext);
  if (!context) {
    throw new Error('useRabbitMQ must be used within a RabbitMQProvider');
  }
  return context;
};

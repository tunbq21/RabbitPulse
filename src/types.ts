export type ExchangeType = 'direct' | 'fanout' | 'topic' | 'headers';

export interface RabbitMQConfig {
  host: string;
  port: number;
  user: string;
  vhost: string;
  connected: boolean;
  connectionError?: string | null;
  connectedAt?: string | null;
  url?: string;
}

export interface Exchange {
  name: string;
  type: ExchangeType;
  durable: boolean;
  autoDelete: boolean;
  internal: boolean;
  arguments?: Record<string, any>;
  isSystem?: boolean;
}

export interface Queue {
  name: string;
  durable: boolean;
  autoDelete: boolean;
  exclusive: boolean;
  arguments?: {
    'x-dead-letter-exchange'?: string;
    'x-dead-letter-routing-key'?: string;
    'x-message-ttl'?: number;
    'x-max-priority'?: number;
    [key: string]: any;
  };
  messageCount: number;
  consumerCount: number;
  messagesReady: number;
  messagesUnacked: number;
}

export interface Binding {
  id: string;
  sourceExchange: string;
  destinationQueue: string;
  routingKey: string;
  arguments?: Record<string, any>;
}

export interface Consumer {
  id: string;
  queueName: string;
  consumerTag: string;
  autoAck: boolean;
  prefetch: number;
  processDelayMs: number;
  status: 'active' | 'paused' | 'cancelled';
  messagesConsumed: number;
  connectedAt: string;
}

export interface RabbitMQMessage {
  id: string;
  exchange: string;
  routingKey: string;
  payload: string;
  headers?: Record<string, any>;
  properties?: {
    persistent?: boolean;
    priority?: number;
    ttl?: number;
    contentType?: string;
    messageId?: string;
    timestamp?: number;
    [key: string]: any;
  };
  timestamp: string;
  status: 'published' | 'routed' | 'queued' | 'consumed' | 'acked' | 'nacked';
  queueName?: string;
  consumerId?: string;
  requeuedCount?: number;
  deliveryTag?: number;
}

export type RealtimeEventType =
  | 'connection:changed'
  | 'topology:updated'
  | 'message:published'
  | 'message:routed'
  | 'message:queued'
  | 'message:consumed'
  | 'message:acked'
  | 'message:nacked'
  | 'message:requeued'
  | 'consumer:connected'
  | 'consumer:disconnected'
  | 'stats:updated';

export interface RealtimeEvent {
  id: string;
  type: RealtimeEventType;
  timestamp: string;
  data: any;
}

export interface QueueStatistics {
  totalMessages: number;
  totalReady: number;
  totalUnacked: number;
  totalConsumers: number;
  totalExchanges: number;
  totalQueues: number;
  totalBindings: number;
  publishRate: number; // msgs/sec
  consumeRate: number; // msgs/sec
  queueDetails: Array<{
    name: string;
    ready: number;
    unacked: number;
    total: number;
    consumers: number;
  }>;
}

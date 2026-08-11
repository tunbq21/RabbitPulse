import amqp, { Channel, ConsumeMessage } from 'amqplib';
import { WebSocketServer, WebSocket } from 'ws';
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
} from '../types.js';

export class RabbitMQManager {
  private connection: any = null;
  private channel: Channel | null = null;
  private wss: WebSocketServer | null = null;

  private config: RabbitMQConfig = {
    host: process.env.RABBITMQ_HOST || 'localhost',
    port: parseInt(process.env.RABBITMQ_PORT || '5672', 10),
    user: process.env.RABBITMQ_USER || 'guest',
    vhost: process.env.RABBITMQ_VHOST || '/',
    connected: false,
    connectionError: null,
  };

  // Topology tracking
  private exchanges: Map<string, Exchange> = new Map();
  private queues: Map<string, Queue> = new Map();
  private bindings: Map<string, Binding> = new Map();
  private activeConsumers: Map<string, { consumer: Consumer; cancelTag: string }> = new Map();
  private pendingUnackedMessages: Map<string, { msg: ConsumeMessage; messageObj: RabbitMQMessage }> = new Map();

  // Statistics and metrics
  private publishedCount = 0;
  private consumedCount = 0;
  private lastStatReset = Date.now();
  private publishRate = 0;
  private consumeRate = 0;
  private statsInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.initDefaultExchanges();
  }

  public setWebSocketServer(wss: WebSocketServer) {
    this.wss = wss;
    
    this.wss.on('connection', (ws: WebSocket) => {
      // Send initial state upon connection
      ws.send(JSON.stringify({
        type: 'connection:changed',
        timestamp: new Date().toISOString(),
        data: {
          config: this.getConfig(),
          topology: this.getTopology(),
        },
      }));
    });
  }

  public broadcast(type: string, data: any) {
    if (!this.wss) return;
    const event: RealtimeEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      type: type as any,
      timestamp: new Date().toISOString(),
      data,
    };

    const payload = JSON.stringify(event);
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }

  private initDefaultExchanges() {
    // Add default RabbitMQ exchanges
    const defaults: Exchange[] = [
      { name: '(AMQP default)', type: 'direct', durable: true, autoDelete: false, internal: false, isSystem: true },
      { name: 'amq.direct', type: 'direct', durable: true, autoDelete: false, internal: false, isSystem: true },
      { name: 'amq.fanout', type: 'fanout', durable: true, autoDelete: false, internal: false, isSystem: true },
      { name: 'amq.topic', type: 'topic', durable: true, autoDelete: false, internal: false, isSystem: true },
      { name: 'amq.headers', type: 'headers', durable: true, autoDelete: false, internal: false, isSystem: true },
    ];

    defaults.forEach((e) => this.exchanges.set(e.name, e));
  }

  public getConfig(): RabbitMQConfig {
    return { ...this.config };
  }

  public async connect(overrideConfig?: Partial<{ host: string; port: number; user: string; pass: string; vhost: string; url: string }>) {
    // Close existing connection if any
    await this.disconnect();

    let amqpUrl = '';
    if (overrideConfig?.url) {
      amqpUrl = overrideConfig.url;
    } else {
      const host = overrideConfig?.host || process.env.RABBITMQ_HOST || 'localhost';
      const port = overrideConfig?.port || parseInt(process.env.RABBITMQ_PORT || '5672', 10);
      const user = overrideConfig?.user || process.env.RABBITMQ_USER || 'guest';
      const pass = overrideConfig?.pass || process.env.RABBITMQ_PASSWORD || 'guest';
      const vhost = overrideConfig?.vhost || process.env.RABBITMQ_VHOST || '/';

      const encodedVhost = encodeURIComponent(vhost);
      amqpUrl = `amqp://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}/${encodedVhost === '%2F' ? '' : encodedVhost}`;
      
      this.config.host = host;
      this.config.port = port;
      this.config.user = user;
      this.config.vhost = vhost;
    }

    this.config.url = amqpUrl;

    try {
      console.log(`Connecting to RabbitMQ at ${amqpUrl.replace(/:[^:@]+@/, ':***@')}...`);
      this.connection = await amqp.connect(amqpUrl, { timeout: 10000 });
      
      this.connection.on('error', (err) => {
        console.error('RabbitMQ connection error:', err);
        this.config.connected = false;
        this.config.connectionError = err.message || 'Connection error';
        this.broadcast('connection:changed', { config: this.getConfig() });
      });

      this.connection.on('close', () => {
        console.log('RabbitMQ connection closed.');
        this.config.connected = false;
        this.broadcast('connection:changed', { config: this.getConfig() });
      });

      this.channel = await this.connection.createChannel();
      
      this.config.connected = true;
      this.config.connectionError = null;
      this.config.connectedAt = new Date().toISOString();

      console.log('Successfully connected to real RabbitMQ instance!');

      // Start statistics loop
      this.startStatsLoop();

      // Re-assert tracked topology if reconnecting
      await this.syncTopologyWithRabbitMQ();

      this.broadcast('connection:changed', {
        config: this.getConfig(),
        topology: this.getTopology(),
      });

      return { success: true, config: this.getConfig() };
    } catch (error: any) {
      console.error('Failed to connect to RabbitMQ:', error.message);
      this.config.connected = false;
      this.config.connectionError = error.message || 'Failed to establish connection';
      this.broadcast('connection:changed', { config: this.getConfig() });
      return { success: false, error: this.config.connectionError };
    }
  }

  public async disconnect() {
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = null;
    }

    if (this.channel) {
      try { await this.channel.close(); } catch {}
      this.channel = null;
    }

    if (this.connection) {
      try { await this.connection.close(); } catch {}
      this.connection = null;
    }

    this.config.connected = false;
    this.broadcast('connection:changed', { config: this.getConfig() });
  }

  private startStatsLoop() {
    if (this.statsInterval) clearInterval(this.statsInterval);

    this.statsInterval = setInterval(async () => {
      const now = Date.now();
      const elapsedSec = (now - this.lastStatReset) / 1000;
      if (elapsedSec >= 1) {
        this.publishRate = Math.round((this.publishedCount / elapsedSec) * 10) / 10;
        this.consumeRate = Math.round((this.consumedCount / elapsedSec) * 10) / 10;
        this.publishedCount = 0;
        this.consumedCount = 0;
        this.lastStatReset = now;
      }

      // Update queue stats from real RabbitMQ channel
      if (this.channel && this.config.connected) {
        for (const [qName, qObj] of this.queues.entries()) {
          try {
            const check = await this.channel.checkQueue(qName);
            qObj.messageCount = check.messageCount;
            qObj.consumerCount = check.consumerCount;
            qObj.messagesReady = check.messageCount; // simplified representation
          } catch (e) {
            // queue might not exist or channel error
          }
        }
      }

      this.broadcast('stats:updated', this.getStatistics());
    }, 2000);
  }

  private async syncTopologyWithRabbitMQ() {
    if (!this.channel) return;

    // Assert exchanges
    for (const exchange of this.exchanges.values()) {
      if (exchange.isSystem || exchange.name === '(AMQP default)') continue;
      try {
        await this.channel.assertExchange(exchange.name, exchange.type, {
          durable: exchange.durable,
          autoDelete: exchange.autoDelete,
          internal: exchange.internal,
          arguments: exchange.arguments,
        });
      } catch (e) {
        console.warn(`Could not assert exchange ${exchange.name}:`, e);
      }
    }

    // Assert queues
    for (const queue of this.queues.values()) {
      try {
        await this.channel.assertQueue(queue.name, {
          durable: queue.durable,
          autoDelete: queue.autoDelete,
          exclusive: queue.exclusive,
          arguments: queue.arguments,
        });
      } catch (e) {
        console.warn(`Could not assert queue ${queue.name}:`, e);
      }
    }

    // Assert bindings
    for (const binding of this.bindings.values()) {
      try {
        await this.channel.bindQueue(
          binding.destinationQueue,
          binding.sourceExchange,
          binding.routingKey,
          binding.arguments
        );
      } catch (e) {
        console.warn(`Could not assert binding ${binding.id}:`, e);
      }
    }
  }

  // --- Exchange Management ---

  public getExchanges(): Exchange[] {
    return Array.from(this.exchanges.values());
  }

  public async declareExchange(exchangeData: {
    name: string;
    type: ExchangeType;
    durable?: boolean;
    autoDelete?: boolean;
    internal?: boolean;
    arguments?: Record<string, any>;
  }): Promise<Exchange> {
    const exchange: Exchange = {
      name: exchangeData.name,
      type: exchangeData.type,
      durable: exchangeData.durable ?? true,
      autoDelete: exchangeData.autoDelete ?? false,
      internal: exchangeData.internal ?? false,
      arguments: exchangeData.arguments || {},
      isSystem: false,
    };

    if (this.channel && this.config.connected) {
      await this.channel.assertExchange(exchange.name, exchange.type, {
        durable: exchange.durable,
        autoDelete: exchange.autoDelete,
        internal: exchange.internal,
        arguments: exchange.arguments,
      });
    }

    this.exchanges.set(exchange.name, exchange);
    this.broadcast('topology:updated', this.getTopology());
    return exchange;
  }

  public async deleteExchange(name: string, ifUnused = false): Promise<boolean> {
    if (this.exchanges.get(name)?.isSystem) {
      throw new Error('Cannot delete system exchange');
    }

    if (this.channel && this.config.connected) {
      await this.channel.deleteExchange(name, { ifUnused });
    }

    this.exchanges.delete(name);

    // Remove associated bindings
    for (const [id, binding] of this.bindings.entries()) {
      if (binding.sourceExchange === name) {
        this.bindings.delete(id);
      }
    }

    this.broadcast('topology:updated', this.getTopology());
    return true;
  }

  // --- Queue Management ---

  public getQueues(): Queue[] {
    return Array.from(this.queues.values());
  }

  public async declareQueue(queueData: {
    name: string;
    durable?: boolean;
    autoDelete?: boolean;
    exclusive?: boolean;
    arguments?: Record<string, any>;
  }): Promise<Queue> {
    const queue: Queue = {
      name: queueData.name,
      durable: queueData.durable ?? true,
      autoDelete: queueData.autoDelete ?? false,
      exclusive: queueData.exclusive ?? false,
      arguments: queueData.arguments || {},
      messageCount: 0,
      consumerCount: 0,
      messagesReady: 0,
      messagesUnacked: 0,
    };

    if (this.channel && this.config.connected) {
      const res = await this.channel.assertQueue(queue.name, {
        durable: queue.durable,
        autoDelete: queue.autoDelete,
        exclusive: queue.exclusive,
        arguments: queue.arguments,
      });
      queue.messageCount = res.messageCount;
      queue.consumerCount = res.consumerCount;
      queue.messagesReady = res.messageCount;
    }

    this.queues.set(queue.name, queue);
    this.broadcast('topology:updated', this.getTopology());
    return queue;
  }

  public async deleteQueue(name: string, ifUnused = false, ifEmpty = false): Promise<boolean> {
    if (this.channel && this.config.connected) {
      await this.channel.deleteQueue(name, { ifUnused, ifEmpty });
    }

    this.queues.delete(name);

    // Clean up bindings & consumers
    for (const [id, binding] of this.bindings.entries()) {
      if (binding.destinationQueue === name) {
        this.bindings.delete(id);
      }
    }

    for (const [consumerId, item] of this.activeConsumers.entries()) {
      if (item.consumer.queueName === name) {
        this.cancelConsumer(consumerId);
      }
    }

    this.broadcast('topology:updated', this.getTopology());
    return true;
  }

  public async purgeQueue(name: string): Promise<number> {
    let count = 0;
    if (this.channel && this.config.connected) {
      const res = await this.channel.purgeQueue(name);
      count = res.messageCount;
    }

    const q = this.queues.get(name);
    if (q) {
      q.messageCount = 0;
      q.messagesReady = 0;
    }

    this.broadcast('topology:updated', this.getTopology());
    return count;
  }

  // --- Binding Management ---

  public getBindings(): Binding[] {
    return Array.from(this.bindings.values());
  }

  public async createBinding(bindingData: {
    sourceExchange: string;
    destinationQueue: string;
    routingKey: string;
    arguments?: Record<string, any>;
  }): Promise<Binding> {
    const id = `bind_${bindingData.sourceExchange}_${bindingData.destinationQueue}_${bindingData.routingKey}`;
    
    const binding: Binding = {
      id,
      sourceExchange: bindingData.sourceExchange,
      destinationQueue: bindingData.destinationQueue,
      routingKey: bindingData.routingKey || '',
      arguments: bindingData.arguments || {},
    };

    if (this.channel && this.config.connected) {
      const source = binding.sourceExchange === '(AMQP default)' ? '' : binding.sourceExchange;
      await this.channel.bindQueue(
        binding.destinationQueue,
        source,
        binding.routingKey,
        binding.arguments
      );
    }

    this.bindings.set(id, binding);
    this.broadcast('topology:updated', this.getTopology());
    return binding;
  }

  public async removeBinding(id: string): Promise<boolean> {
    const binding = this.bindings.get(id);
    if (!binding) return false;

    if (this.channel && this.config.connected) {
      const source = binding.sourceExchange === '(AMQP default)' ? '' : binding.sourceExchange;
      await this.channel.unbindQueue(
        binding.destinationQueue,
        source,
        binding.routingKey,
        binding.arguments
      );
    }

    this.bindings.delete(id);
    this.broadcast('topology:updated', this.getTopology());
    return true;
  }

  // --- Message Publishing ---

  public async publishMessage(params: {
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
    };
  }): Promise<{ message: RabbitMQMessage; routedQueues: string[] }> {
    const { exchange, routingKey, payload, headers, properties } = params;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    
    const targetExchange = exchange === '(AMQP default)' ? '' : exchange;

    const messageObj: RabbitMQMessage = {
      id: msgId,
      exchange,
      routingKey,
      payload,
      headers: headers || {},
      properties: properties || {},
      timestamp: new Date().toISOString(),
      status: 'published',
    };

    // Determine target queues based on binding rules for visual feedback
    const routedQueues = this.determineRoutedQueues(exchange, routingKey, headers);

    if (this.channel && this.config.connected) {
      const publishOpts: amqp.Options.Publish = {
        headers: headers || {},
        persistent: properties?.persistent ?? true,
        priority: properties?.priority,
        expiration: properties?.ttl ? properties.ttl.toString() : undefined,
        contentType: properties?.contentType || 'text/plain',
        messageId: msgId,
        timestamp: Date.now(),
      };

      const buffer = Buffer.from(payload);
      const ok = this.channel.publish(targetExchange, routingKey, buffer, publishOpts);
      if (!ok) {
        console.warn('Channel write buffer full while publishing message');
      }

      this.publishedCount++;
    }

    // Broadcast publish event
    this.broadcast('message:published', {
      message: messageObj,
      routedQueues,
    });

    // Update message status to enqueued
    setTimeout(() => {
      this.broadcast('message:routed', {
        messageId: msgId,
        exchange,
        routingKey,
        routedQueues,
      });
    }, 100);

    return { message: messageObj, routedQueues };
  }

  private determineRoutedQueues(exchangeName: string, routingKey: string, headers?: Record<string, any>): string[] {
    const ex = this.exchanges.get(exchangeName);
    const routed: string[] = [];

    // System default exchange routes directly to queue with name equal to routing key
    if (exchangeName === '(AMQP default)' || exchangeName === '') {
      if (this.queues.has(routingKey)) {
        routed.push(routingKey);
      }
      return routed;
    }

    if (!ex) return routed;

    const relevantBindings = Array.from(this.bindings.values()).filter(
      (b) => b.sourceExchange === exchangeName
    );

    for (const binding of relevantBindings) {
      let matches = false;

      if (ex.type === 'fanout') {
        matches = true;
      } else if (ex.type === 'direct') {
        matches = binding.routingKey === routingKey;
      } else if (ex.type === 'topic') {
        matches = this.matchTopicPattern(binding.routingKey, routingKey);
      } else if (ex.type === 'headers') {
        matches = this.matchHeaders(binding.arguments, headers);
      }

      if (matches && !routed.includes(binding.destinationQueue)) {
        routed.push(binding.destinationQueue);
      }
    }

    return routed;
  }

  private matchTopicPattern(pattern: string, key: string): boolean {
    if (pattern === '#' || pattern === key) return true;

    // Convert RabbitMQ wildcard pattern to regex
    // * matches exactly one word
    // # matches zero or more words
    const regexPattern = pattern
      .split('.')
      .map((part) => {
        if (part === '*') return '[^.]+';
        if (part === '#') return '(?:[^.]+\\.?)*';
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      })
      .join('\\.');

    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(key);
  }

  private matchHeaders(bindingArgs?: Record<string, any>, messageHeaders?: Record<string, any>): boolean {
    if (!bindingArgs || !messageHeaders) return false;

    const xMatch = bindingArgs['x-match'] || 'all';
    const keysToCheck = Object.keys(bindingArgs).filter((k) => k !== 'x-match');

    if (keysToCheck.length === 0) return true;

    if (xMatch === 'any') {
      return keysToCheck.some((k) => messageHeaders[k] === bindingArgs[k]);
    } else {
      return keysToCheck.every((k) => messageHeaders[k] === bindingArgs[k]);
    }
  }

  // --- Consumer Management ---

  public getConsumers(): Consumer[] {
    return Array.from(this.activeConsumers.values()).map((c) => c.consumer);
  }

  public async startConsumer(params: {
    queueName: string;
    autoAck?: boolean;
    prefetch?: number;
    processDelayMs?: number;
  }): Promise<Consumer> {
    const { queueName, autoAck = false, prefetch = 1, processDelayMs = 500 } = params;

    const consumerId = `consumer_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const consumerTag = `tag_${consumerId}`;

    const consumer: Consumer = {
      id: consumerId,
      queueName,
      consumerTag,
      autoAck,
      prefetch,
      processDelayMs,
      status: 'active',
      messagesConsumed: 0,
      connectedAt: new Date().toISOString(),
    };

    if (this.channel && this.config.connected) {
      if (prefetch > 0) {
        await this.channel.prefetch(prefetch);
      }

      const consumeResult = await this.channel.consume(
        queueName,
        async (msg) => {
          if (!msg) return;

          this.consumedCount++;
          consumer.messagesConsumed++;

          const msgContent = msg.content.toString();
          const messageObj: RabbitMQMessage = {
            id: msg.properties.messageId || `msg_${Date.now()}`,
            exchange: msg.fields.exchange || '(AMQP default)',
            routingKey: msg.fields.routingKey,
            payload: msgContent,
            headers: msg.properties.headers || {},
            properties: {
              persistent: msg.properties.deliveryMode === 2,
              priority: msg.properties.priority,
              contentType: msg.properties.contentType,
              timestamp: msg.properties.timestamp,
            },
            timestamp: new Date().toISOString(),
            status: 'consumed',
            queueName,
            consumerId,
            deliveryTag: msg.fields.deliveryTag,
          };

          this.broadcast('message:consumed', {
            consumerId,
            queueName,
            message: messageObj,
          });

          if (autoAck) {
            setTimeout(() => {
              if (this.channel) {
                try {
                  this.channel.ack(msg);
                  messageObj.status = 'acked';
                  this.broadcast('message:acked', {
                    consumerId,
                    queueName,
                    messageId: messageObj.id,
                  });
                } catch (e) {
                  console.error('Error auto-ack message:', e);
                }
              }
            }, processDelayMs);
          } else {
            // Keep in pending unacked for manual ACK/NACK
            const unackedKey = `${consumerId}_${msg.fields.deliveryTag}`;
            this.pendingUnackedMessages.set(unackedKey, { msg, messageObj });

            const q = this.queues.get(queueName);
            if (q) q.messagesUnacked++;
          }
        },
        { noAck: autoAck, consumerTag }
      );

      consumer.consumerTag = consumeResult.consumerTag;
    }

    this.activeConsumers.set(consumerId, { consumer, cancelTag: consumer.consumerTag });
    this.broadcast('consumer:connected', consumer);
    this.broadcast('topology:updated', this.getTopology());

    return consumer;
  }

  public async cancelConsumer(consumerId: string): Promise<boolean> {
    const item = this.activeConsumers.get(consumerId);
    if (!item) return false;

    if (this.channel && this.config.connected && item.cancelTag) {
      try {
        await this.channel.cancel(item.cancelTag);
      } catch (e) {
        console.warn('Error cancelling consumer tag:', e);
      }
    }

    item.consumer.status = 'cancelled';
    this.activeConsumers.delete(consumerId);

    this.broadcast('consumer:disconnected', { consumerId });
    this.broadcast('topology:updated', this.getTopology());
    return true;
  }

  public async ackMessage(consumerId: string, deliveryTag: number): Promise<boolean> {
    const unackedKey = `${consumerId}_${deliveryTag}`;
    const pending = this.pendingUnackedMessages.get(unackedKey);

    if (this.channel && pending) {
      this.channel.ack(pending.msg);
      this.pendingUnackedMessages.delete(unackedKey);

      const q = this.queues.get(pending.messageObj.queueName || '');
      if (q && q.messagesUnacked > 0) q.messagesUnacked--;

      this.broadcast('message:acked', {
        consumerId,
        queueName: pending.messageObj.queueName,
        messageId: pending.messageObj.id,
      });
      return true;
    }
    return false;
  }

  public async nackMessage(consumerId: string, deliveryTag: number, requeue = true): Promise<boolean> {
    const unackedKey = `${consumerId}_${deliveryTag}`;
    const pending = this.pendingUnackedMessages.get(unackedKey);

    if (this.channel && pending) {
      this.channel.nack(pending.msg, false, requeue);
      this.pendingUnackedMessages.delete(unackedKey);

      const q = this.queues.get(pending.messageObj.queueName || '');
      if (q && q.messagesUnacked > 0) q.messagesUnacked--;

      this.broadcast(requeue ? 'message:requeued' : 'message:nacked', {
        consumerId,
        queueName: pending.messageObj.queueName,
        messageId: pending.messageObj.id,
        requeued: requeue,
      });
      return true;
    }
    return false;
  }

  // --- Topology and Statistics ---

  public getTopology() {
    return {
      exchanges: this.getExchanges(),
      queues: this.getQueues(),
      bindings: this.getBindings(),
      consumers: this.getConsumers(),
    };
  }

  public getStatistics(): QueueStatistics {
    const queuesArr = Array.from(this.queues.values());
    const totalMessages = queuesArr.reduce((acc, q) => acc + q.messageCount, 0);
    const totalReady = queuesArr.reduce((acc, q) => acc + q.messagesReady, 0);
    const totalUnacked = queuesArr.reduce((acc, q) => acc + q.messagesUnacked, 0);

    return {
      totalMessages,
      totalReady,
      totalUnacked,
      totalConsumers: this.activeConsumers.size,
      totalExchanges: this.exchanges.size,
      totalQueues: this.queues.size,
      totalBindings: this.bindings.size,
      publishRate: this.publishRate,
      consumeRate: this.consumeRate,
      queueDetails: queuesArr.map((q) => ({
        name: q.name,
        ready: q.messagesReady,
        unacked: q.messagesUnacked,
        total: q.messageCount,
        consumers: q.consumerCount,
      })),
    };
  }

  public getPendingUnackedMessagesList(): RabbitMQMessage[] {
    return Array.from(this.pendingUnackedMessages.values()).map((p) => p.messageObj);
  }
}

export const rabbitMQManager = new RabbitMQManager();

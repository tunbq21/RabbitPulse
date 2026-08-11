import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { rabbitMQManager } from './src/server/rabbitmqService.js';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Create HTTP server & WebSocket server on the same server
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Attach WebSocket server to RabbitMQ Manager
  rabbitMQManager.setWebSocketServer(wss);

  // Attempt initial auto-connection to RabbitMQ from environment variables
  rabbitMQManager.connect().catch((err) => {
    console.warn('Initial RabbitMQ connection attempt notice:', err.message);
  });

  // --- REST API ROUTES ---

  // Connection status & management
  app.get('/api/rabbitmq/status', (req, res) => {
    res.json({
      config: rabbitMQManager.getConfig(),
      statistics: rabbitMQManager.getStatistics(),
    });
  });

  app.post('/api/rabbitmq/connect', async (req, res) => {
    const { host, port, user, pass, vhost, url } = req.body || {};
    const result = await rabbitMQManager.connect({ host, port, user, pass, vhost, url });
    if (result.success) {
      res.json({ status: 'connected', config: result.config });
    } else {
      res.status(400).json({ status: 'error', error: result.error });
    }
  });

  app.post('/api/rabbitmq/disconnect', async (req, res) => {
    await rabbitMQManager.disconnect();
    res.json({ status: 'disconnected' });
  });

  // Exchanges
  app.get('/api/exchanges', (req, res) => {
    res.json(rabbitMQManager.getExchanges());
  });

  app.post('/api/exchanges', async (req, res) => {
    try {
      const exchange = await rabbitMQManager.declareExchange(req.body);
      res.status(201).json(exchange);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/exchanges/:name', async (req, res) => {
    try {
      const { ifUnused } = req.query;
      await rabbitMQManager.deleteExchange(req.params.name, ifUnused === 'true');
      res.json({ success: true, name: req.params.name });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Queues
  app.get('/api/queues', (req, res) => {
    res.json(rabbitMQManager.getQueues());
  });

  app.post('/api/queues', async (req, res) => {
    try {
      const queue = await rabbitMQManager.declareQueue(req.body);
      res.status(201).json(queue);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/queues/:name', async (req, res) => {
    try {
      const { ifUnused, ifEmpty } = req.query;
      await rabbitMQManager.deleteQueue(
        req.params.name,
        ifUnused === 'true',
        ifEmpty === 'true'
      );
      res.json({ success: true, name: req.params.name });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/queues/:name/purge', async (req, res) => {
    try {
      const count = await rabbitMQManager.purgeQueue(req.params.name);
      res.json({ success: true, messageCount: count });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Bindings
  app.get('/api/bindings', (req, res) => {
    res.json(rabbitMQManager.getBindings());
  });

  app.post('/api/bindings', async (req, res) => {
    try {
      const binding = await rabbitMQManager.createBinding(req.body);
      res.status(201).json(binding);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/bindings/:id', async (req, res) => {
    try {
      const ok = await rabbitMQManager.removeBinding(req.params.id);
      res.json({ success: ok, id: req.params.id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Messages
  app.post('/api/messages/publish', async (req, res) => {
    try {
      const result = await rabbitMQManager.publishMessage(req.body);
      res.json(result);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Consumers
  app.get('/api/consumers', (req, res) => {
    res.json(rabbitMQManager.getConsumers());
  });

  app.post('/api/consumers', async (req, res) => {
    try {
      const consumer = await rabbitMQManager.startConsumer(req.body);
      res.status(201).json(consumer);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/consumers/:id', async (req, res) => {
    try {
      const ok = await rabbitMQManager.cancelConsumer(req.params.id);
      res.json({ success: ok, id: req.params.id });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Manual ACK / NACK
  app.get('/api/unacked-messages', (req, res) => {
    res.json(rabbitMQManager.getPendingUnackedMessagesList());
  });

  app.post('/api/messages/:consumerId/:deliveryTag/ack', async (req, res) => {
    try {
      const { consumerId, deliveryTag } = req.params;
      const ok = await rabbitMQManager.ackMessage(consumerId, parseInt(deliveryTag, 10));
      res.json({ success: ok });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/messages/:consumerId/:deliveryTag/nack', async (req, res) => {
    try {
      const { consumerId, deliveryTag } = req.params;
      const { requeue } = req.body || {};
      const ok = await rabbitMQManager.nackMessage(
        consumerId,
        parseInt(deliveryTag, 10),
        requeue ?? true
      );
      res.json({ success: ok });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // Topology & Statistics
  app.get('/api/topology', (req, res) => {
    res.json(rabbitMQManager.getTopology());
  });

  app.get('/api/statistics', (req, res) => {
    res.json(rabbitMQManager.getStatistics());
  });

  // --- VITE MIDDLEWARE / PRODUCTION STATIC SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RabbitMQ App Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
});

import React, { useState } from 'react';
import { RabbitMQProvider } from './context/RabbitMQContext';
import { Navbar } from './components/Navbar';
import { ConnectionModal } from './components/ConnectionModal';
import { DockerHelpModal } from './components/DockerHelpModal';
import { TopologyVisualizer } from './components/TopologyVisualizer';
import { PublisherPanel } from './components/PublisherPanel';
import { ExchangesPanel } from './components/ExchangesPanel';
import { QueuesPanel } from './components/QueuesPanel';
import { BindingsPanel } from './components/BindingsPanel';
import { ConsumersPanel } from './components/ConsumersPanel';
import { LiveEventStream } from './components/LiveEventStream';

function AppContent() {
  const [activeTab, setActiveTab] = useState<string>('topology');
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);
  const [isDockerModalOpen, setIsDockerModalOpen] = useState<boolean>(false);

  // Contextual preloads
  const [selectedExchangeForPublish, setSelectedExchangeForPublish] = useState<string | undefined>(undefined);
  const [selectedQueueForConsumer, setSelectedQueueForConsumer] = useState<string | undefined>(undefined);

  const handleNavigateToPublisher = (exchangeName?: string) => {
    setSelectedExchangeForPublish(exchangeName);
    setActiveTab('publisher');
  };

  const handleNavigateToConsumers = (queueName?: string) => {
    setSelectedQueueForConsumer(queueName);
    setActiveTab('consumers');
  };

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-300 font-sans selection:bg-orange-500 selection:text-slate-950 flex flex-col">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenConnectModal={() => setIsConnectModalOpen(true)}
        onOpenDockerModal={() => setIsDockerModalOpen(true)}
      />

      <main className="flex-1 max-w-[1400px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {activeTab === 'topology' && (
          <TopologyVisualizer
            onNavigateToPublisher={handleNavigateToPublisher}
            onNavigateToExchanges={() => setActiveTab('exchanges')}
            onNavigateToQueues={() => setActiveTab('queues')}
            onNavigateToBindings={() => setActiveTab('bindings')}
            onNavigateToConsumers={handleNavigateToConsumers}
          />
        )}

        {activeTab === 'publisher' && (
          <PublisherPanel initialExchange={selectedExchangeForPublish} />
        )}

        {activeTab === 'exchanges' && (
          <ExchangesPanel onNavigateToPublisher={handleNavigateToPublisher} />
        )}

        {activeTab === 'queues' && (
          <QueuesPanel
            onNavigateToConsumers={handleNavigateToConsumers}
            onNavigateToBindings={() => setActiveTab('bindings')}
          />
        )}

        {activeTab === 'bindings' && <BindingsPanel />}

        {activeTab === 'consumers' && (
          <ConsumersPanel initialQueue={selectedQueueForConsumer} />
        )}

        {activeTab === 'events' && <LiveEventStream />}
      </main>

      {/* Modals */}
      <ConnectionModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
      />

      <DockerHelpModal
        isOpen={isDockerModalOpen}
        onClose={() => setIsDockerModalOpen(false)}
      />

      {/* Footer */}
      <footer className="border-t border-slate-900/80 bg-[#0B0E14] py-4 text-center text-xs text-slate-500 font-mono">
        RabbitMQ Real AMQP Broker • Bento Grid Architecture • {new Date().getFullYear()}
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <RabbitMQProvider>
      <AppContent />
    </RabbitMQProvider>
  );
}

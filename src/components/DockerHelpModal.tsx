import React, { useState } from 'react';
import { X, Terminal, Copy, Check, ExternalLink, Server, Layers } from 'lucide-react';

interface DockerHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DockerHelpModal: React.FC<DockerHelpModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const composeCommand = 'docker compose up -d';

  const handleCopy = () => {
    navigator.clipboard.writeText(composeCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#161B22] border border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0B0E14]">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-orange-400" />
            <h2 className="font-bold text-lg text-white">Docker Compose Instructions</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-xl hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          <p className="text-slate-300">
            This project contains a full <code className="text-orange-400 font-mono bg-[#0B0E14] px-1.5 py-0.5 rounded-md border border-slate-800">docker-compose.yml</code> setup including the official RabbitMQ server with the Management Plugin.
          </p>

          <div className="space-y-2">
            <label className="block font-bold text-slate-300">Run Locally with Docker Compose:</label>
            <div className="flex items-center justify-between p-3 bg-[#0B0E14] border border-slate-800 rounded-2xl font-mono text-emerald-400">
              <span>{composeCommand}</span>
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 bg-[#161B22] hover:bg-slate-800 text-slate-200 rounded-xl text-[11px] font-sans flex items-center gap-1.5 border border-slate-800"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h4 className="font-bold text-white">Exposed Ports & Interfaces:</h4>
            <ul className="space-y-2 text-slate-300 font-mono">
              <li className="flex items-center justify-between p-3 bg-[#0B0E14] rounded-2xl border border-slate-800">
                <span>AMQP Protocol Port:</span>
                <strong className="text-orange-400">5672</strong>
              </li>
              <li className="flex items-center justify-between p-3 bg-[#0B0E14] rounded-2xl border border-slate-800">
                <span>RabbitMQ Management UI:</span>
                <a
                  href="http://localhost:15672"
                  target="_blank"
                  rel="noreferrer"
                  className="text-orange-400 hover:underline flex items-center gap-1"
                >
                  <span>http://localhost:15672</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li className="flex items-center justify-between p-3 bg-[#0B0E14] rounded-2xl border border-slate-800">
                <span>Default Credentials:</span>
                <span className="text-slate-200">guest / guest</span>
              </li>
            </ul>
          </div>

          <div className="p-4 bg-orange-500/10 border border-orange-500/20 text-orange-300 rounded-2xl">
            <strong>Note:</strong> All exchanges, queues, and bindings created through this application will immediately appear in the official RabbitMQ Management UI and vice versa!
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={onClose}
              className="px-5 py-2.5 bg-orange-600 hover:bg-orange-500 text-white font-bold rounded-xl shadow-lg"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

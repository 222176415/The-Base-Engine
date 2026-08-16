'use client';

import React, { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { Send, Bot, User, Database, BarChart3, Layers } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

const mockDepartmentData = [
    { name: 'Engineering', employees: 42 },
    { name: 'Product', employees: 15 },
    { name: 'Design', employees: 10 },
    { name: 'Operations', employees: 25 },
    { name: 'Marketing', employees: 18 },
];

export default function ChatDashboard() {
    const { messages, input, handleInputChange, handleSubmit } = useChat();
    const [activeTab, setActiveTab] = useState<'chat' | 'analytics'>('chat');

    return (
        <div className="flex h-screen bg-black text-white overflow-hidden font-sans">
            {/* Sidebar */}
            <aside className="w-72 border-r border-neutral-900 flex flex-col justify-between p-4 bg-neutral-950/50">
                <div>
                    <div className="flex items-center gap-2 font-bold text-sm tracking-wider px-2 py-3 mb-6 border-b border-neutral-900">
                        <Database className="w-4 h-4 text-indigo-400" />
                        <span>BASE ENGINE // v1.0</span>
                    </div>

                    <div className="space-y-1">
                        <button
                            onClick={() => setActiveTab('chat')}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeTab === 'chat' ? 'bg-neutral-900 text-white font-medium' : 'text-neutral-400 hover:text-white'}`}
                        >
                            <Bot className="w-4 h-4 text-indigo-400" /> AI Employee Chat
                        </button>
                        <button
                            onClick={() => setActiveTab('analytics')}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeTab === 'analytics' ? 'bg-neutral-900 text-white font-medium' : 'text-neutral-400 hover:text-white'}`}
                        >
                            <BarChart3 className="w-4 h-4 text-purple-400" /> Workforce Analytics
                        </button>
                    </div>
                </div>

                <div className="p-3 rounded-xl bg-neutral-900/50 border border-neutral-800/60 text-xs text-neutral-400 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Ollama Connected (Llama 3)</span>
                </div>
            </aside>

            {/* Main Panel */}
            <main className="flex-1 flex flex-col justify-between relative bg-black">
                {activeTab === 'chat' ? (
                    <>
                        {/* Chat Feed */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-6 max-w-4xl mx-auto w-full">
                            {messages.length === 0 && (
                                <div className="h-full flex flex-col items-center justify-center text-center text-neutral-500 mt-32">
                                    <Layers className="w-10 h-10 text-neutral-700 mb-4" />
                                    <h3 className="text-lg font-medium text-neutral-300">How can I help you analyze your workforce today?</h3>
                                    <p className="text-sm mt-1 max-w-sm">Try asking: "How many engineers do we have?" or "List senior staff members in New York."</p>
                                </div>
                            )}

                            {messages.map((m) => (
                                <div key={m.id} className={`flex items-start gap-4 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    {m.role === 'assistant' && (
                                        <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
                                            <Bot className="w-4 h-4 text-indigo-400" />
                                        </div>
                                    )}
                                    <div className={`p-4 rounded-2xl text-sm max-w-2xl leading-relaxed ${m.role === 'user' ? 'bg-white text-black font-medium' : 'bg-neutral-900/80 border border-neutral-800 text-neutral-200'}`}>
                                        {m.content}
                                    </div>
                                    {m.role === 'user' && (
                                        <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                                            <User className="w-4 h-4 text-white" />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Input Bar */}
                        <div className="p-6 border-t border-neutral-900 max-w-4xl mx-auto w-full">
                            <form onSubmit={handleSubmit} className="relative flex items-center">
                                <input
                                    type="text"
                                    value={input}
                                    onChange={handleInputChange}
                                    placeholder="Ask a question about employees, roles, departments..."
                                    className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl py-4 pl-5 pr-14 text-sm text-white focus:outline-none focus:border-neutral-600 transition placeholder:text-neutral-600 shadow-inner"
                                />
                                <button type="submit" className="absolute right-3 p-2 bg-white text-black rounded-xl hover:bg-neutral-200 transition">
                                    <Send className="w-4 h-4" />
                                </button>
                            </form>
                        </div>
                    </>
                ) : (
                    /* Analytics Tab using Recharts */
                    <div className="p-10 max-w-5xl mx-auto w-full overflow-y-auto">
                        <h2 className="text-2xl font-bold tracking-tight mb-2">Workforce Distribution</h2>
                        <p className="text-sm text-neutral-400 mb-8">Real-time metrics parsed directly from your PostgreSQL employee database tables.</p>

                        <div className="p-6 rounded-2xl bg-neutral-950 border border-neutral-900 h-[400px]">
                            <h3 className="text-sm font-medium text-neutral-300 mb-6">Headcount by Department</h3>
                            <ResponsiveContainer width="100%" height="85%">
                                <BarChart data={mockDepartmentData}>
                                    <XAxis dataKey="name" stroke="#525252" fontSize={12} tickLine={false} />
                                    <YAxis stroke="#525252" fontSize={12} tickLine={false} />
                                    <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', borderColor: '#262626', borderRadius: '8px' }} />
                                    <Bar dataKey="employees" fill="#818cf8" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
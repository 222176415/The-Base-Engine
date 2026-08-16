"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    generateChartConfig,
    generateQuery,
    runGenerateSQLQuery,
} from "@/app/route/actions";
import { Config, Result } from "@/lib/types";
import { Loader2, ArrowLeft, Cpu, MessageSquareText, BarChart3, Database } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { SuggestedQueries } from "@/components/Basic Components/suggested-queries";
/*import { Results } from "@/components/results";*/
import {QueryViewer} from "@/components/Basic Components/query-viewer";
import {Results} from "@/components/Basic Components/results";
/*
import { QueryViewer } from "@/components/query-viewer";
*/

export default function ChatPage() {
    const [activeTab, setActiveTab] = useState<"chat" | "analytics">("chat");
    const [inputValue, setInputValue] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [results, setResults] = useState<Result[]>([]);
    const [columns, setColumns] = useState<string[]>([]);
    const [activeQuery, setActiveQuery] = useState("");
    const [loading, setLoading] = useState(false);
    const [loadingStep, setLoadingStep] = useState(1);
    const [chartConfig, setChartConfig] = useState<Config | null>(null);

    const handleSubmit = async (suggestion?: string) => {
        const question = suggestion ?? inputValue;
        if (inputValue.length === 0 && !suggestion) return;
        clearExistingData();
        if (question.trim()) {
            setSubmitted(true);
        }
        setLoading(true);
        setLoadingStep(1);
        setActiveQuery("");

        try {
            const query = await generateQuery(question);
            if (!query) {
                toast.error("Failed to generate SQL query.");
                setLoading(false);
                return;
            }
            setActiveQuery(query);
            setLoadingStep(2);

            const rows = await runGenerateSQLQuery(query);
            const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
            setResults(rows);
            setColumns(cols);
            setLoading(false);

            const generation = await generateChartConfig(rows, question);
            setChartConfig(generation.config);
        } catch (e: any) {
            toast.error(e.message || "An error occurred executing your request.");
            setLoading(false);
        }
    };

    const handleSuggestionClick = async (suggestion: string) => {
        setInputValue(suggestion);
        setActiveTab("chat");
        await handleSubmit(suggestion);
    };

    const clearExistingData = () => {
        setActiveQuery("");
        setResults([]);
        setColumns([]);
        setChartConfig(null);
    };

    const handleClear = () => {
        setSubmitted(false);
        setInputValue("");
        clearExistingData();
    };

    return (
        <div className="flex h-screen bg-black text-white overflow-hidden font-sans">
            {/* Sidebar Navigation */}
            <aside className="w-72 border-r border-neutral-900 flex flex-col justify-between p-4 bg-neutral-950/50">
                <div>
                    {/* Header branding & back link */}
                    <div className="flex items-center justify-between px-2 py-3 mb-6 border-b border-neutral-900">
                        <div className="flex items-center gap-2 font-bold text-xs tracking-wider">
                            <Cpu className="w-4 h-4 text-indigo-400" />
                            <span>THE BASE ENGINE</span>
                        </div>
                        <Link href="/" className="text-neutral-500 hover:text-white transition" title="Return to Landing">
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                    </div>

                    {/* Sidebar Tabs */}
                    <div className="space-y-1">
                        <button
                            onClick={() => setActiveTab("chat")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeTab === "chat" ? "bg-neutral-900 text-white font-medium" : "text-neutral-400 hover:text-white"}`}
                        >
                            <MessageSquareText className="w-4 h-4 text-indigo-400" /> AI Database Chat
                        </button>
                        <button
                            onClick={() => setActiveTab("analytics")}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${activeTab === "analytics" ? "bg-neutral-900 text-white font-medium" : "text-neutral-400 hover:text-white"}`}
                        >
                            <BarChart3 className="w-4 h-4 text-purple-400" /> Schema & Analytics
                        </button>
                    </div>
                </div>

                {/* Database Connection Indicator Widget */}
                <div className="p-3 rounded-xl bg-neutral-900/50 border border-neutral-800/60 text-xs text-neutral-400 flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Postgres Live Introspection Active</span>
                </div>
            </aside>

            {/* Main Dashboard Panel */}
            <main className="flex-1 flex flex-col justify-between relative bg-black overflow-y-auto">
                {activeTab === "chat" ? (
                    <div className="max-w-4xl mx-auto w-full p-8 flex flex-col flex-grow">
                        {/* Top Input Field Bar */}
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                await handleSubmit();
                            }}
                            className="mb-6"
                        >
                            <div className="flex items-center space-x-3">
                                <div className="relative flex-grow">
                                    <input
                                        type="text"
                                        placeholder="Ask a question about your database (e.g., 'Show total salaries by department')..."
                                        value={inputValue}
                                        onChange={(e) => setInputValue(e.target.value)}
                                        className="w-full bg-neutral-950 border border-neutral-800 rounded-2xl py-3.5 px-5 text-sm text-white focus:outline-none focus:border-neutral-600 transition placeholder:text-neutral-600 shadow-inner"
                                    />
                                </div>
                                {submitted ? (
                                    <button
                                        type="button"
                                        onClick={handleClear}
                                        className="px-5 py-3.5 bg-neutral-900 border border-neutral-800 text-sm font-medium rounded-2xl hover:bg-neutral-800 transition"
                                    >
                                        New Query
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        className="px-6 py-3.5 bg-white text-black font-semibold text-sm rounded-2xl hover:bg-neutral-200 transition shadow-lg shrink-0"
                                    >
                                        Run Engine
                                    </button>
                                )}
                            </div>
                        </form>

                        {/* Content Container (Suggestions vs Active Results/SQL Viewer) */}
                        <div className="flex-grow flex flex-col min-h-[450px]">
                            <AnimatePresence mode="wait">
                                {!submitted ? (
                                    <SuggestedQueries handleSuggestionClick={handleSuggestionClick} />
                                ) : (
                                    <motion.div
                                        key="results"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="h-full flex flex-col flex-grow relative"
                                    >
                                        {activeQuery.length > 0 && (
                                            <QueryViewer activeQuery={activeQuery} inputValue={inputValue} />
                                        )}

                                        {loading ? (
                                            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center space-y-4 rounded-xl">
                                                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                                                <p className="text-neutral-400 text-sm font-medium">
                                                    {loadingStep === 1
                                                        ? "Introspecting Schema & Generating SQL Query..."
                                                        : "Executing query against PostgreSQL..."}
                                                </p>
                                            </div>
                                        ) : results.length === 0 ? (
                                            <div className="flex-grow flex items-center justify-center">
                                                <p className="text-center text-neutral-500 text-sm">No records found matching criteria.</p>
                                            </div>
                                        ) : (
                                            <Results results={results} chartConfig={chartConfig} columns={columns} />
                                        )}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                ) : (
                    /* Schema & Analytics Tab */
                    <div className="p-10 max-w-5xl mx-auto w-full">
                        <h2 className="text-2xl font-bold tracking-tight mb-2">Workforce Analytics & Metadata</h2>
                        <p className="text-sm text-neutral-400 mb-8">System metrics derived from live PostgreSQL tables.</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                            <div className="p-6 rounded-2xl bg-neutral-950 border border-neutral-900">
                                <div className="flex items-center gap-2 text-indigo-400 mb-2 font-medium text-sm">
                                    <Database className="w-4 h-4" /> Introspection Engine
                                </div>
                                <p className="text-2xl font-bold">Active</p>
                                <p className="text-xs text-neutral-500 mt-1">Schema mapped dynamically via information_schema.</p>
                            </div>
                            <div className="p-6 rounded-2xl bg-neutral-950 border border-neutral-900">
                                <div className="flex items-center gap-2 text-purple-400 mb-2 font-medium text-sm">
                                    <BarChart3 className="w-4 h-4" /> Visualizer status
                                </div>
                                <p className="text-2xl font-bold">Ready</p>
                                <p className="text-xs text-neutral-500 mt-1">Automatic chart configuration generation enabled.</p>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
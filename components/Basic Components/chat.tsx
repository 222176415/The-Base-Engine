"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
    generateChartConfig,
    generateQuery, generateQueryWithRetry,
    runGenerateSQLQuery,
    streamExplanation,
} from "@/app/route/actions";
import { readStreamableValue } from "@ai-sdk/rsc";
import { Config, Result } from "@/lib/types";

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarTrigger,
    SidebarRail,
} from "@/components/ui/sidebar";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

// Lucide Icons
import {
    Loader2,
    Cpu,
    MessageSquareText,
    BarChart3,
    Database,
    Send,
    RotateCcw,
    Sparkles,
    ChevronRight,
    Terminal, Search, User, CircleUserRound,
} from "lucide-react";
import { toast } from "sonner";

// Custom Components
import { SuggestedQueries } from "@/components/Basic Components/suggested-queries";
import { QueryViewer } from "@/components/Basic Components/query-viewer";
import { Results } from "@/components/Basic Components/results";
import {ThemeToggle} from "@/components/Basic Components/theme-toggle";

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
    const [explanation, setExplanation] = useState<string>("");
    const [isExplaining, setIsExplaining] = useState(false);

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
            // Replaces separate generateQuery & runGenerateSQLQuery calls
            const { query, rows } = await generateQueryWithRetry(question);

            setActiveQuery(query);
            const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
            setResults(rows);
            setColumns(cols);

            // Generate chart configuration
            const generation = await generateChartConfig(rows, question);
            setChartConfig(generation.config);

            // Turn off loading once results are fetched so table/charts display
            setLoading(false);

            // Stream brief summary/explanation
            if (rows.length > 0) {
                setIsExplaining(true);
                const { output } = await streamExplanation(question, rows);
                for await (const delta of readStreamableValue(output)) {
                    setExplanation((prev) => prev + delta);
                }
                setIsExplaining(false);
            }
        } catch (e: any) {
            toast.error(e.message || "An error occurred executing your request.");
        } finally {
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
        setExplanation("");
        setIsExplaining(false);
    };

    const handleClear = () => {
        setSubmitted(false);
        setInputValue("");
        clearExistingData();
    };

    return (
        <div className="flex h-screen w-full bg-background text-foreground overflow-hidden">
    
            <Sidebar variant="inset" className="border-r border-border">
                <SidebarHeader className="h-14 border-b border-border justify-center px-4">
                    <div className="flex items-center gap-2 font-semibold text-sm tracking-wide">
                        <div className="p-1.5 rounded-lg bg-green-500/10 text-green-500 border border-green-500/20">
                            <Cpu className="w-4 h-4" />
                        </div>
                        <span>THE BASE ENGINE</span>
                    </div>
                </SidebarHeader>

                <SidebarContent>
                    <SidebarGroup>
                    
                        <SidebarGroupContent className="pt-1">
                            <SidebarMenu>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={activeTab === "chat"}
                                        onClick={() => setActiveTab("chat")}
                                        className="gap-3 rounded-lg"
                                    >
                                        <MessageSquareText className="w-4 h-4 text-green-400" />
                                        <span>AI Database Chat</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={activeTab === "analytics"}
                                        onClick={() => setActiveTab("analytics")}
                                        className="gap-3 rounded-lg"
                                    >
                                        <BarChart3 className="w-4 h-4 text-green-400" />
                                        <span>Schema & Analytics</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                </SidebarContent>

                <SidebarFooter className="p-3 border-t border-border">
                    <div className="p-3 rounded-2xl bg-card border border-border text-xs text-muted-foreground flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            <span className="font-medium text-xs">Smart Assistant</span>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-mono border-border">
                            Connected
                        </Badge>
                    </div>
                </SidebarFooter>
                <SidebarRail />
            </Sidebar>

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-background">
                {/* Header Navbar */}
                <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-card/40 backdrop-blur shrink-0">
                    <div className="flex items-center gap-3">
                        <SidebarTrigger/>
                     {/*   <Separator className="h-4" orientation="vertical"/>*/}
                        <Breadcrumb>
                            <BreadcrumbList>
                                <BreadcrumbItem>
                                    <Link className="hover:text-foreground text-muted-foreground text-xs font-medium transition" href="/">
                                        HR Portal
                                    </Link>
                                </BreadcrumbItem>
                                <BreadcrumbSeparator>
                                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground"/>
                                </BreadcrumbSeparator>
                                <BreadcrumbItem>
                                    <BreadcrumbPage className="text-xs font-semibold">
                                        {activeTab === "chat" ? "HR Assistant" : "Workforce Reports"}
                                    </BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                    </div>

                    <div className="flex items-center gap-2">
                        <ThemeToggle/>
                        <Separator className="h-auto" orientation="vertical"/>
                        <CircleUserRound className="bg-green-600 rounded-full text-white dark:bg-white dark:text-green-600"/>
                    </div>
                </header>

                {/* Main Content Body */}
                <main className="flex-1 overflow-y-auto p-6 md:p-8">
                    {activeTab === "chat" ? (
                        <div className="max-w-4xl mx-auto w-full flex flex-col h-full">
                            {/* Input Query Bar */}
                            <form
                                onSubmit={async (e) => {
                                    e.preventDefault();
                                    await handleSubmit();
                                }}
                                className="mb-6"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="relative flex-1">
                                        <Input
                                            type="text"
                                            placeholder="Ask anything about your team (e.g., 'What is our current headcount by department?')..."
                                            value={inputValue}
                                            onChange={(e) => setInputValue(e.target.value)}
                                            className="h-12 bg-card border-border rounded-xl px-4 text-sm text-foreground focus-visible:ring-green-500/30 placeholder:text-muted-foreground"
                                        />
                                    </div>
                                    {submitted ? (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleClear}
                                            className="h-12 px-5 rounded-2xl border-border hover:bg-accent gap-2 font-medium"
                                        >
                                            <RotateCcw className="w-4 h-4 text-muted-foreground" />
                                            New Question
                                        </Button>
                                    ) : (
                                        <Button
                                            type="submit"
                                            className="h-12 px-6 rounded-2xl  text-primary-foreground hover:opacity-90 transition font-medium gap-2 shrink-0 shadow-sm"
                                        >
                                            <span>Ask Assistant</span>
                                            <Search className="w-3.5 h-3.5"/>
                                        </Button>
                                    )}
                                </div>
                       
                            </form>

                            {/* Main Content Container */}
                            <div className="flex-1 flex flex-col min-h-[450px]">
                                <AnimatePresence mode="wait">
                                    {!submitted ? (
                                        <SuggestedQueries handleSuggestionClick={handleSuggestionClick} />
                                    ) : (
                                        <motion.div
                                            key="results"
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                            className="h-full flex flex-col flex-1 relative"
                                        >
                                            {loading ? (
                                                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-20 flex flex-col items-center justify-center space-y-4 rounded-xl border border-border">
                                                    <Loader2 className="h-8 w-8 animate-spin text-green-400" />
                                                    <p className="text-muted-foreground text-sm font-medium">
                                                        {loadingStep === 1
                                                            ? "Analyzing company records..."
                                                            : "Gathering workforce metrics..."}
                                                    </p>
                                                </div>
                                            ) : results.length === 0 ? (
                                                <div className="flex-1 flex items-center justify-center border border-dashed border-border rounded-2xl p-8">
                                                    <p className="text-center text-muted-foreground text-sm">
                                                        No records found matching criteria.
                                                    </p>
                                                </div>
                                            ) : (
                                                <div className="flex-grow flex flex-col min-h-0">
                                                    {(explanation || isExplaining) && (
                                                        <div className="mb-4 p-4 rounded-xl bg-green-500/5 border border-green-500/10 text-card-foreground">
                                                            <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-green-500">
                                                                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                                                <span>AI Summary</span>
                                                            </div>
                                                            <p className="text-sm leading-relaxed text-foreground/90 font-medium whitespace-pre-wrap">
                                                                {explanation}
                                                                {isExplaining && (
                                                                    <span className="inline-flex gap-1 ml-1 items-center">
                                                                        <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce" />
                                                                        <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                                                                        <span className="h-1.5 w-1.5 bg-green-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                                                                    </span>
                                                                )}
                                                            </p>
                                                        </div>
                                                    )}
                                                    <Results results={results} chartConfig={chartConfig} columns={columns} />
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    ) : (
                        /* Schema & Analytics Tab */
                        <div className="max-w-5xl mx-auto w-full">
                            <div className="mb-8">
                                <h2 className="text-2xl font-semibold tracking-tight">Workforce Analytics & Metadata</h2>
                                <p className="text-sm text-muted-foreground mt-1">System metrics derived from live PostgreSQL tables.</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                                <div className="p-6 rounded-2xl bg-card border border-border">
                                    <div className="flex items-center gap-2 text-green-400 mb-2 font-medium text-sm">
                                        <Database className="w-4 h-4" /> Introspection Engine
                                    </div>
                                    <p className="text-2xl font-bold">Active</p>
                                    <p className="text-xs text-muted-foreground mt-1">Schema mapped dynamically via information_schema.</p>
                                </div>
                                <div className="p-6 rounded-2xl bg-card border border-border">
                                    <div className="flex items-center gap-2 text-purple-400 mb-2 font-medium text-sm">
                                        <Terminal className="w-4 h-4" /> Visualizer Status
                                    </div>
                                    <p className="text-2xl font-bold">Ready</p>
                                    <p className="text-xs text-muted-foreground mt-1">Automatic chart configuration generation enabled.</p>
                                </div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
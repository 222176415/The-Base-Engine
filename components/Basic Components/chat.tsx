"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
    generateChartConfig,
    generateQueryWithRetry,
    streamExplanation,
    detectEmailIntent,
    generateEmailWorkflow,
    sendEmailsAction,
    streamEmailConfirmation,
} from "@/app/route/actions";
import { readStreamableValue } from "@ai-sdk/rsc";
import { Config, EmailDraft, EmailRecipient, EmailWorkflowResult, Result, SendEmailResult } from "@/lib/types";

import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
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
    RotateCcw,
    Sparkles,
    ChevronRight,
    Terminal,
    Search,
    CircleUserRound,
    Mail,
    Send,
    Users,
    CheckCircle2,
    XCircle,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { toast } from "sonner";

// Custom Components
import { SuggestedQueries } from "@/components/Basic Components/suggested-queries";
import { Results } from "@/components/Basic Components/results";
import { ThemeToggle } from "@/components/Basic Components/theme-toggle";

type ActiveTab = "chat" | "analytics" | "email-center";

export default function ChatPage() {
    // ─── Chat tab state ─────────────────────────────────────────────────────
    const [activeTab, setActiveTab] = useState<ActiveTab>("chat");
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

    // ─── Email Center state ─────────────────────────────────────────────────
    const [emailInput, setEmailInput] = useState("");
    const [emailLoading, setEmailLoading] = useState(false);
    const [emailLoadingMsg, setEmailLoadingMsg] = useState("");
    const [emailWorkflow, setEmailWorkflow] = useState<EmailWorkflowResult | null>(null);
    const [draftSubject, setDraftSubject] = useState("");
    const [draftBody, setDraftBody] = useState("");
    const [isSendingEmails, setIsSendingEmails] = useState(false);
    const [sendResult, setSendResult] = useState<SendEmailResult | null>(null);
    const [recipientsExpanded, setRecipientsExpanded] = useState(false);
    const [emailConfirmation, setEmailConfirmation] = useState("");
    const [isStreamingConfirmation, setIsStreamingConfirmation] = useState(false);

    // ─── Chat tab handlers ──────────────────────────────────────────────────
    const handleSubmit = async (suggestion?: string) => {
        const question = suggestion ?? inputValue;
        if (inputValue.length === 0 && !suggestion) return;
        clearExistingData();
        if (question.trim()) setSubmitted(true);
        setLoading(true);
        setLoadingStep(1);
        setActiveQuery("");

        try {
            const { query, rows } = await generateQueryWithRetry(question);
            setActiveQuery(query);
            const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
            setResults(rows);
            setColumns(cols);

            const generation = await generateChartConfig(rows, question);
            setChartConfig(generation.config);

            setLoading(false);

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

    // ─── Email Center handlers ──────────────────────────────────────────────
    const handleEmailGenerate = async () => {
        if (!emailInput.trim()) return;
        setEmailLoading(true);
        setEmailWorkflow(null);
        setSendResult(null);
        setEmailConfirmation("");
        setDraftSubject("");
        setDraftBody("");

        try {
            setEmailLoadingMsg("Understanding your request…");
            const isEmail = await detectEmailIntent(emailInput);

            if (!isEmail) {
                toast.error("This doesn't look like an email request. Try phrasing it like: 'Email all Finance employees to attend a meeting at 10am'.");
                setEmailLoading(false);
                return;
            }

            setEmailLoadingMsg("Finding matching employees…");
            const workflow = await generateEmailWorkflow(emailInput);
            setEmailWorkflow(workflow);
            setDraftSubject(workflow.draft.subject);
            setDraftBody(workflow.draft.body);

            if (workflow.recipients.length === 0) {
                toast.warning("No matching employees found. The email draft is ready but there are no recipients.");
            }
        } catch (e: any) {
            toast.error(e.message || "Failed to generate email workflow.");
        } finally {
            setEmailLoading(false);
            setEmailLoadingMsg("");
        }
    };

    const handleApproveSend = async () => {
        if (!emailWorkflow) return;
        setIsSendingEmails(true);

        try {
            const draft: EmailDraft = { subject: draftSubject, body: draftBody };
            const result = await sendEmailsAction(draft, emailWorkflow.recipients);
            setSendResult(result);

            if (result.preview) {
                toast.info("Running in preview mode — no emails were actually sent. Add a RESEND_API_KEY to .env to enable live sending.");
            } else {
                toast.success(`${result.sent} email(s) sent successfully!`);
            }

            // Stream confirmation
            setIsStreamingConfirmation(true);
            const { output } = await streamEmailConfirmation(draft, result);
            for await (const delta of readStreamableValue(output)) {
                setEmailConfirmation((prev) => prev + delta);
            }
            setIsStreamingConfirmation(false);
        } catch (e: any) {
            toast.error(e.message || "Failed to send emails.");
        } finally {
            setIsSendingEmails(false);
        }
    };

    const handleCancelEmail = () => {
        setEmailWorkflow(null);
        setSendResult(null);
        setEmailConfirmation("");
        setDraftSubject("");
        setDraftBody("");
        setEmailInput("");
    };

    // ─── Breadcrumb label ───────────────────────────────────────────────────
    const breadcrumbLabel =
        activeTab === "chat" ? "HR Assistant"
        : activeTab === "email-center" ? "Email Center"
        : "Workforce Reports";

    // ─── Render ─────────────────────────────────────────────────────────────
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
                                        <span>Schema &amp; Analytics</span>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                                <SidebarMenuItem>
                                    <SidebarMenuButton
                                        isActive={activeTab === "email-center"}
                                        onClick={() => setActiveTab("email-center")}
                                        className="gap-3 rounded-lg"
                                    >
                                        <Mail className="w-4 h-4 text-green-400" />
                                        <span>Email Center</span>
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

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col h-full overflow-hidden bg-background">
                {/* Header Navbar */}
                <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-card/40 backdrop-blur shrink-0">
                    <div className="flex items-center gap-3">
                        <SidebarTrigger />
                        <Breadcrumb>
                            <BreadcrumbList>
                                <BreadcrumbItem>
                                    <Link className="hover:text-foreground text-muted-foreground text-xs font-medium transition" href="/">
                                        HR Portal
                                    </Link>
                                </BreadcrumbItem>
                                <BreadcrumbSeparator>
                                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                                </BreadcrumbSeparator>
                                <BreadcrumbItem>
                                    <BreadcrumbPage className="text-xs font-semibold">
                                        {breadcrumbLabel}
                                    </BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                    </div>
                    <div className="flex items-center gap-2">
                        <ThemeToggle />
                        <Separator className="h-auto" orientation="vertical" />
                        <CircleUserRound className="bg-green-600 rounded-full text-white dark:bg-white dark:text-green-600" />
                    </div>
                </header>

                {/* Main Content Body */}
                <main className="flex-1 overflow-y-auto p-6 md:p-8">

                    {/* ── AI Database Chat ── */}
                    {activeTab === "chat" && (
                        <div className=" w-full flex flex-col h-full">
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
                                            className="h-12 px-6 rounded-2xl text-primary-foreground hover:opacity-90 transition font-medium gap-2 shrink-0 shadow-sm"
                                        >
                                            <span>Ask Assistant</span>
                                            <Search className="w-3.5 h-3.5" />
                                        </Button>
                                    )}
                                </div>
                            </form>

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
                    )}

                    {/* ── Schema & Analytics ── */}
                    {activeTab === "analytics" && (
                        <div className="w-full">
                            <div className="mb-8">
                                <h2 className="text-2xl font-semibold tracking-tight">Workforce Analytics &amp; Metadata</h2>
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

                    {/* ── Email Center ── */}
                    {activeTab === "email-center" && (
                        <div className=" w-full">
                            <div className="mb-6">
                                <h2 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
                                    <Mail className="w-5 h-5 text-green-400" />
                                    Email Center
                                </h2>
                                <p className="text-sm text-muted-foreground mt-1">
                                    Describe who you want to email and what to say — the assistant will draft and send it for you.
                                </p>
                            </div>

                            {/* Compose instruction */}
                            {!emailWorkflow && !sendResult && (
                                <div className="p-6 rounded-2xl bg-card border border-border mb-6">
                                    <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Campaign Instruction</p>
                                    <div className="flex gap-3">
                                        <Input
                                            placeholder='e.g. "Email all Finance employees to attend a meeting at 10am today"'
                                            value={emailInput}
                                            onChange={(e) => setEmailInput(e.target.value)}
                                            onKeyDown={(e) => e.key === "Enter" && handleEmailGenerate()}
                                            className="h-12 bg-background border-border rounded-xl px-4 text-sm focus-visible:ring-blue-500/30"
                                            disabled={emailLoading}
                                        />
                                        <Button
                                            onClick={handleEmailGenerate}
                                            disabled={emailLoading || !emailInput.trim()}
                                            className="h-12 px-5 rounded-xl gap-2 bg-blue-600 hover:bg-blue-700 text-white shrink-0"
                                        >
                                            {emailLoading ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Sparkles className="w-4 h-4" />
                                            )}
                                            {emailLoading ? "Working…" : "Draft Email"}
                                        </Button>
                                    </div>
                                    {emailLoading && (
                                        <p className="text-xs text-muted-foreground mt-3 flex items-center gap-2">
                                            <Loader2 className="w-3 h-3 animate-spin" />
                                            {emailLoadingMsg}
                                        </p>
                                    )}
                                    <div className="mt-4 space-y-1.5">
                                        {[
                                            "Email Themba that we're giving him a 10% salary increase",
                                            "Email all employees earning more than R20,000 to submit their pay slips to HR",
                                            "All employees should stop using the microwave today due to power shortages",
                                            "Employees in Finance should attend a meeting at 10am today",
                                        ].map((eg) => (
                                            <button
                                                key={eg}
                                                onClick={() => setEmailInput(eg)}
                                                className="block w-full text-left text-xs text-muted-foreground hover:text-foreground transition px-3 py-2 rounded-lg hover:bg-accent"
                                            >
                                                ↳ {eg}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Draft approval panel */}
                            {emailWorkflow && !sendResult && (
                                <motion.div
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-4"
                                >
                                    {/* Subject */}
                                    <div className="p-5 rounded-2xl bg-card border border-border">
                                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                                            Email Subject
                                        </label>
                                        <Input
                                            value={draftSubject}
                                            onChange={(e) => setDraftSubject(e.target.value)}
                                            className="bg-background border-border text-sm"
                                        />
                                    </div>

                                    {/* Body */}
                                    <div className="p-5 rounded-2xl bg-card border border-border">
                                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                                            Email Body
                                        </label>
                                        <textarea
                                            value={draftBody}
                                            onChange={(e) => setDraftBody(e.target.value)}
                                            rows={8}
                                            className="w-full bg-background border border-border rounded-lg px-4 py-3 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-blue-500/30 text-foreground"
                                        />
                                    </div>

                                    {/* Recipients */}
                                    <div className="p-5 rounded-2xl bg-card border border-border">
                                        <button
                                            onClick={() => setRecipientsExpanded((v) => !v)}
                                            className="flex items-center justify-between w-full"
                                        >
                                            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                <Users className="w-3.5 h-3.5" />
                                                Recipients ({emailWorkflow.recipients.length})
                                            </div>
                                            {recipientsExpanded
                                                ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
                                                : <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                            }
                                        </button>
                                        {recipientsExpanded && (
                                            <div className="mt-3 divide-y divide-border max-h-48 overflow-y-auto rounded-lg border border-border">
                                                {emailWorkflow.recipients.length === 0 ? (
                                                    <p className="text-sm text-muted-foreground p-3">No matching recipients found.</p>
                                                ) : (
                                                    emailWorkflow.recipients.map((r, i) => (
                                                        <div key={i} className="flex items-center justify-between px-3 py-2.5 text-sm hover:bg-accent/50 transition">
                                                            <span className="font-medium">{r.name}</span>
                                                            <span className="text-muted-foreground text-xs font-mono">{r.email}</span>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Actions */}
                                    <div className="flex gap-3">
                                        <Button
                                            onClick={handleApproveSend}
                                            disabled={isSendingEmails || emailWorkflow.recipients.length === 0}
                                            className="flex-1 h-12 gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium"
                                        >
                                            {isSendingEmails ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                            {isSendingEmails ? "Sending…" : "Approve & Send"}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={handleCancelEmail}
                                            className="h-12 px-6 rounded-xl border-border hover:bg-accent font-medium"
                                        >
                                            <XCircle className="w-4 h-4 mr-2 text-muted-foreground" />
                                            Cancel
                                        </Button>
                                    </div>
                                </motion.div>
                            )}

                            {/* Post-send confirmation */}
                            {sendResult && (
                                <motion.div
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-4"
                                >
                                    {/* Status cards */}
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-5 rounded-2xl bg-green-500/5 border border-green-500/20 flex items-center gap-3">
                                            <CheckCircle2 className="w-7 h-7 text-green-500 shrink-0" />
                                            <div>
                                                <p className="text-2xl font-bold text-green-500">{sendResult.preview ? "–" : sendResult.sent}</p>
                                                <p className="text-xs text-muted-foreground">{sendResult.preview ? "Preview mode" : "Sent successfully"}</p>
                                            </div>
                                        </div>
                                        <div className="p-5 rounded-2xl bg-card border border-border flex items-center gap-3">
                                            <Users className="w-7 h-7 text-blue-400 shrink-0" />
                                            <div>
                                                <p className="text-2xl font-bold">{sendResult.recipients.length}</p>
                                                <p className="text-xs text-muted-foreground">Total recipients</p>
                                            </div>
                                        </div>
                                    </div>

                                    {sendResult.preview && (
                                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-sm text-amber-600 dark:text-amber-400">
                                            <strong>Preview mode:</strong> Set a valid <code className="font-mono text-xs bg-amber-500/10 px-1 rounded">RESEND_API_KEY</code> in your <code className="font-mono text-xs bg-amber-500/10 px-1 rounded">.env</code> to enable live sending.
                                        </div>
                                    )}

                                    {/* Streamed confirmation */}
                                    {(emailConfirmation || isStreamingConfirmation) && (
                                        <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/10">
                                            <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-blue-500">
                                                <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                                                <span>AI Confirmation</span>
                                            </div>
                                            <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">
                                                {emailConfirmation}
                                                {isStreamingConfirmation && (
                                                    <span className="inline-flex gap-1 ml-1 items-center">
                                                        <span className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-bounce" />
                                                        <span className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                                                        <span className="h-1.5 w-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                    )}

                                    <Button
                                        variant="outline"
                                        onClick={handleCancelEmail}
                                        className="w-full h-11 rounded-xl border-border hover:bg-accent font-medium gap-2"
                                    >
                                        <Mail className="w-4 h-4" />
                                        Compose New Email
                                    </Button>
                                </motion.div>
                            )}
                        </div>
                    )}

                </main>
            </div>
        </div>
    );
}
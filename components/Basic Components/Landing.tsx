'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ArrowRight, Cpu, ShieldCheck, Users, Zap, Database } from 'lucide-react';

export default function LandingPage() {
    const heroRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        gsap.fromTo(
            heroRef.current,
            { opacity: 0, y: 30 },
            { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' }
        );
    }, []);

    return (
        <div className="min-h-screen bg-black text-white selection:bg-neutral-800 selection:text-white font-sans overflow-x-hidden">
            {/* Background Ambient Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-indigo-500/20 via-purple-500/10 to-transparent blur-[120px] pointer-events-none" />

            {/* Navigation */}
            <nav className="flex items-center justify-between px-8 py-6 max-w-7xl mx-auto border-b border-neutral-900 relative z-10">
                <div className="flex items-center gap-2 font-bold tracking-wider text-sm">
                    <Cpu className="w-5 h-5 text-indigo-400" />
                    <span>THE BASE ENGINE</span>
                </div>
                <div className="flex items-center gap-4">
                    <Link href="/chat" className="text-sm text-neutral-400 hover:text-white transition">Documentation</Link>
                    <Link href="/chat" className="px-4 py-2 text-xs uppercase tracking-wider bg-white text-black font-semibold rounded-full hover:bg-neutral-200 transition shadow-lg">
                        Launch Engine
                    </Link>
                </div>
            </nav>

            {/* Hero Section */}
            <section ref={heroRef} className="max-w-4xl mx-auto px-6 pt-32 pb-20 text-center relative z-10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-xs text-neutral-300 mb-6">
                    <Zap className="w-3.5 h-3.5 text-amber-400" /> Dynamic Schema Introspection & AI SQL Generation
                </div>
                <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-[1.1]">
                    Query Your Postgres Database with <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-300 to-white">Absolute Precision.</span>
                </h1>
                <p className="text-lg text-neutral-400 mb-10 max-w-2xl mx-auto font-light">
                    An enterprise internal intelligence tool. Type plain natural language questions, generate instant safe SQL, and visualize metrics instantly.
                </p>
                <div className="flex items-center justify-center gap-4">
                    <Link href="/chat" className="px-8 py-4 bg-white text-black font-semibold rounded-xl flex items-center gap-2 hover:bg-neutral-200 transition shadow-xl shadow-white/5">
                        Start Exploring Data <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            </section>

            {/* Feature Grid */}
            <section className="max-w-7xl mx-auto px-6 py-24 grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-neutral-900 relative z-10">
                <div className="p-8 rounded-2xl bg-neutral-950 border border-neutral-900">
                    <Database className="w-6 h-6 text-indigo-400 mb-4" />
                    <h3 className="text-xl font-semibold mb-2">Live Schema Mapping</h3>
                    <p className="text-neutral-400 text-sm">Automatically reads tables and columns directly from information_schema with zero manual schema definitions required.</p>
                </div>
                <div className="p-8 rounded-2xl bg-neutral-950 border border-neutral-900">
                    <Users className="w-6 h-6 text-purple-400 mb-4" />
                    <h3 className="text-xl font-semibold mb-2">Natural Language to SQL</h3>
                    <p className="text-neutral-400 text-sm">Powered by Vercel AI SDK to convert user queries instantly into production-grade safe SELECT statements.</p>
                </div>
                <div className="p-8 rounded-2xl bg-neutral-950 border border-neutral-900">
                    <ShieldCheck className="w-6 h-6 text-emerald-400 mb-4" />
                    <h3 className="text-xl font-semibold mb-2">Instant Visualizations</h3>
                    <p className="text-neutral-400 text-sm">Toggles seamlessly between comprehensive data tables and clean Recharts UI graphs customized dynamically.</p>
                </div>
            </section>
        </div>
    );
}
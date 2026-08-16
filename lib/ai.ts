import { createOllama } from "ollama-ai-provider-v2";

// 1. Initialize Ollama instance with base URL
export const ollama = createOllama({
    baseURL: process.env.OLLAMA_BASE_URL || "http://localhost:11434/api",
});

// 2. Export default model fallback
export const DEFAULT_MODEL = process.env.DEFAULT_OLLAMA_MODEL || "llama3.2:3b-instruct-q4_K_M";

// 3. Helper to get an Ollama model instance on the fly
export const getOllamaModel = (modelName?: string) => {
    const selectedModel = modelName || DEFAULT_MODEL;
    return ollama(selectedModel);
};

// Add this helper inside actions.ts or lib/ai.ts
export const getAvailableOllamaModels = async (): Promise<string[]> => {
    try {
        const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434/api";
        const res = await fetch(`${baseUrl.replace(/\/api\/?$/, "")}/api/tags`);
        if (!res.ok) return [DEFAULT_MODEL];

        const data = await res.json();
        return data.models.map((m: { name: string }) => m.name);
    } catch {
        return [DEFAULT_MODEL];
    }
};
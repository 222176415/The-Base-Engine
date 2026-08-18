"use server";

import { DEFAULT_MODEL, getOllamaModel } from "@/lib/ai";
import { Config, EmailDraft, EmailRecipient, EmailWorkflowResult, Result, SendEmailResult } from "@/lib/types";
import { generateText, streamText } from "ai";
import { createStreamableValue } from "@ai-sdk/rsc";
import { Pool } from "pg";
import { Resend } from "resend";
import { z } from "zod";

// ─── Model Assignments ────────────────────────────────────────────────────────
// Model 1 (existing): DEFAULT_MODEL (qwen2.5-coder:1.5b) — used for SQL generation, chart config, streaming explanations
// Model 2: ROUTER_MODEL   — lightweight classifier to detect email vs. data query intent
// Model 3: DRAFTER_MODEL  — larger model for writing professional email copy
const ROUTER_MODEL  = process.env.ROUTER_OLLAMA_MODEL  || "qwen2.5-coder:1.5b";
const DRAFTER_MODEL = process.env.DRAFTER_OLLAMA_MODEL || "qwen2.5-coder:7b";

const pool = new Pool({
    connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
    ssl: {
        rejectUnauthorized: false, // Required for Supabase connection
    },
});

// 1. Dynamic Database Schema Introspection
async function getPostgresSchema() {
    const query = `
        SELECT
            table_name,
            column_name,
            data_type
        FROM information_schema.columns
        WHERE table_schema = 'employees'
        ORDER BY table_name, ordinal_position
    `;

    const result = await pool.query(query);

    const schema: Record<string, Record<string, string>> = {};
    result.rows.forEach((row) => {
        if (!schema[row.table_name]) {
            schema[row.table_name] = {};
        }
        schema[row.table_name][row.column_name] = row.data_type;
    });

    return schema;
}

function formatSchemaForPrompt(
    schema: Record<string, Record<string, string>>
): string {
    return Object.entries(schema)
        .map(([tableName, columns]) => {
            const columnsList = Object.entries(columns)
                .map(([colName, colType]) => `  - "${colName}" (${colType})`)
                .join("\n");
            return `Table: employees.${tableName}\nAvailable Columns:\n${columnsList}`;
        })
        .join("\n\n");
}

// Robust SQL Stripper to eliminate markdown, extra semicolons, and LLM text commentary
function cleanSQLOutput(text: string): string {
    // Extract code block inside markdown standard formatting if present
    const markdownMatch = text.match(/```(?:sql)?\s*([\s\S]*?)\s*```/i);
    let cleaned = markdownMatch ? markdownMatch[1] : text;

    cleaned = cleaned.replace(/```/g, "").trim();

    // Extract first SELECT query block up to semicolon if available
    const selectMatch = cleaned.match(/(SELECT[\s\S]*?;)/i);
    if (selectMatch) {
        return selectMatch[1].trim();
    }

    // Strip trailing conversational narrative line-by-line
    const lines = cleaned.split("\n");
    const sqlLines: string[] = [];

    for (const line of lines) {
        const trimmed = line.trim().toLowerCase();
        if (
            trimmed.startsWith("this query") ||
            trimmed.startsWith("this sql") ||
            trimmed.startsWith("explanation:") ||
            trimmed.startsWith("note:")
        ) {
            break;
        }
        sqlLines.push(line);
    }

    return sqlLines.join("\n").trim();
}

function cleanJSONOutput(text: string): string {
    return text
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
}

// 2. Generate SQL Query
export const generateQuery = async (
    input: string,
    modelName: string = DEFAULT_MODEL
) => {
    try {
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { text: rawSqlQuery } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a strict SQL (PostgreSQL) generator.
Your job is to return ONLY a single executable SELECT statement based on the schema provided.

DATABASE SCHEMA:
${schemaContext}

CRITICAL RULES:
- Always prefix table names with the schema name "employees" (e.g., SELECT * FROM employees.employee).
- Output ONLY valid raw SQL query ending with a semicolon.
- CRITICAL: Generate SQL queries STRICTLY based on the provided schema context.
- NEVER invent, guess, or assume column names (e.g., do not write "employee_id" unless it is explicitly listed in the schema context).
- Check the exact table and column names in the provided schema before writing the query. Use only column names that are explicitly defined in the schema for that table.
- DO NOT add commentary, intro, or trailing explanations.
- Use ILIKE for string matches where applicable.
- Return quantitative data suitable for charting.`,
            prompt: `Generate SQL for: ${input}`,
        });

        return cleanSQLOutput(rawSqlQuery);
    } catch (e) {
        console.error(`Error generating query with model [${modelName}]:`, e);
        throw new Error("Failed to generate query");
    }
};

// 3. Execute Read-Only Queries Safely via Read-Only Transaction
export const runGenerateSQLQuery = async (query: string) => {
    const cleanQuery = query.trim();

    if (!cleanQuery.toLowerCase().startsWith("select")) {
        throw new Error("Only read-only SELECT queries are permitted.");
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN READ ONLY;");
        const data = await client.query(cleanQuery);
        await client.query("COMMIT;");
        return data.rows as Result[];
    } catch (error: any) {
        await client.query("ROLLBACK;");
        console.error("Database execution error:", error);

        // Pass Postgres error detail back to client for debugging/retry loop
        const errorMessage = error?.message || "Query execution failed.";
        throw new Error(`Database Error: ${errorMessage}`);
    }finally {
        client.release();
    }
};

// 4. Explain SQL Query
const ExplanationSchema = z.object({
    explanations: z.array(
        z.object({
            section: z.string(),
            explanation: z.string(),
        })
    ),
});

export const explainQuery = async (
    input: string,
    sqlQuery: string,
    modelName: string = DEFAULT_MODEL
) => {
    try {
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { text } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a SQL expert explaining query execution steps.
Output ONLY valid JSON strictly adhering to this structure:
{
  "explanations": [
    { "section": "SELECT", "explanation": "Brief explanation..." }
  ]
}`,
            prompt: `Schema:\n${schemaContext}\n\nUser request: "${input}"\nSQL Query: "${sqlQuery}"`,
        });

        const parsed = JSON.parse(cleanJSONOutput(text));
        return ExplanationSchema.parse(parsed);
    } catch (e) {
        console.error(`Error explaining query with model [${modelName}]:`, e);
        return {
            explanations: [
                {
                    section: "Query Execution",
                    explanation: `Executed query: ${sqlQuery}`,
                },
            ],
        };
    }
};

// 5. Generate Chart Config
const ChartConfigSchema = z.object({
    description: z.string(),
    takeaway: z.string(),
    type: z.enum(["bar", "line", "area", "pie"]),
    title: z.string(),
    xKey: z.string(),
    yKeys: z.array(z.string()),
    legend: z.boolean(),
});

export const generateChartConfig = async (
    results: Result[],
    userQuery: string,
    modelName: string = DEFAULT_MODEL
) => {
    if (!results || results.length === 0) {
        return { config: null };
    }

    // 2. Performance Guardrail: Skip LLM call if there are no numerical columns to graph
    const sampleRow = results[0];
    const keys = Object.keys(sampleRow);
    const hasNumericValues = keys.some(
        (key) => typeof sampleRow[key] === "number" || !isNaN(Number(sampleRow[key]))
    );

    if (!hasNumericValues) {
        return { config: null };
    }
    
    try {
        const sampleData = results.slice(0, 5);

        const { text } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a data visualization expert. Respond ONLY with valid JSON matching this schema:
{
  "description": "string",
  "takeaway": "string",
  "type": "bar" | "line" | "area" | "pie",
  "title": "string",
  "xKey": "string",
  "yKeys": ["string"],
  "legend": boolean
}`,
            prompt: `Data sample: ${JSON.stringify(sampleData)}\nUser query: ${userQuery}`,
        });

        const parsed = JSON.parse(cleanJSONOutput(text));
        const rawConfig = ChartConfigSchema.parse(parsed);

        const colors: Record<string, string> = {};
        rawConfig.yKeys.forEach((key: string, index: number) => {
            colors[key] = `hsl(var(--chart-${index + 1}))`;
        });

        return { config: { ...rawConfig, colors } };
    } catch (e) {
        console.error(`Error generating chart with model [${modelName}]:`, e);
        throw new Error("Failed to generate chart suggestion");
    }
};

export const generateQueryWithRetry = async (
    input: string,
    modelName: string = DEFAULT_MODEL,
    maxRetries: number = 2
) => {
    let currentQuery = await generateQuery(input, modelName);

for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            // Attempt query execution
            const rows = await runGenerateSQLQuery(currentQuery);
            return { query: currentQuery, rows };
        } catch (error: any) {
            console.warn(`Attempt ${attempt + 1} failed with error: ${error.message}. Retrying...`);

            // Re-prompt LLM with the database error context
            const schema = await getPostgresSchema();
            const schemaContext = formatSchemaForPrompt(schema);

            const { text: revisedQuery } = await generateText({
                model: getOllamaModel(modelName),
                system: `You are a strict PostgreSQL query fixer.
Your job is to fix the SQL query to eliminate execution errors while adhering strictly to the database schema.

DATABASE SCHEMA:
${schemaContext}

CRITICAL RULES FOR RECOVERY:
- NEVER hallucinate, guess, or shorten table or column names (e.g., do NOT assume "dept_id" exists if the schema specifies "department_id").
- ALWAYS double-check every table name and column against the provided DATABASE SCHEMA before including it in the query.
- Table names MUST be explicitly prefixed with the schema name "employees" (e.g., employees.employee).
- Perform JOINs ONLY on valid existing foreign keys explicitly listed in the schema.
- Output ONLY the single executable SQL query ending with a semicolon. Do NOT include markdown code fences (\`\`\`), intro, or conversational explanations.`,
                prompt: `User request: ${input}
Failed SQL Query: ${currentQuery}
Postgres Error Message: ${error.message}

Return ONLY the fully corrected raw SQL query:`,
            });

            currentQuery = cleanSQLOutput(revisedQuery);
        }
    }

    // Final attempt execution
    const rows = await runGenerateSQLQuery(currentQuery);
    return { query: currentQuery, rows };
};

export const streamExplanation = async (
    userQuery: string,
    results: Result[],
    modelName: string = DEFAULT_MODEL
) => {
    try {
        const stream = createStreamableValue("");

        (async () => {
            const { textStream } = await streamText({
                model: getOllamaModel(modelName),
                system: `You are an HR and workforce analysis expert.
Your job is to provide a brief, professional, and friendly summary of the query results for a non-technical user.
Do not discuss technical SQL database details, table names, columns, or query details.
Make sure All Amounts or values with currency you show them in Rands.
Focus on the key takeaways, insights, or simple facts from the data (e.g., total count, highest salaries, department breakdowns, date comparisons).
Keep your response short (2-4 sentences max).`,
                prompt: `User question: "${userQuery}"\n\nDatabase Results (first 10 records shown below):\n${JSON.stringify(results.slice(0, 10))}\n\nProvide a brief summary and main insights:`,
            });

            for await (const delta of textStream) {
                stream.update(delta);
            }
            stream.done();
        })();

        return { output: stream.value };
    } catch (e) {
        console.error("Error streaming explanation:", e);
        throw new Error("Failed to stream explanation");
    }
};

// ─── Email Workflow ───────────────────────────────────────────────────────────

/**
 * Step 1 — Intent Router (Model 2: ROUTER_MODEL)
 * Determines if the user wants to send an email or just query data.
 * Uses tool-calling with a single `triggerEmailWorkflow` tool.
 * Returns true if an email workflow should be triggered.
 */
export const detectEmailIntent = async (
    input: string
): Promise<boolean> => {
    // Use a simple text classifier — more reliable than tool-calling with local models.
    // The model must respond with exactly "EMAIL" or "DATA".
    const { text } = await generateText({
        model: getOllamaModel(ROUTER_MODEL),
        system: `You are a strict intent classifier for an HR system.
Classify whether the user's request is about sending an email/message to employees, or a data/report query.

RESPOND WITH EXACTLY ONE WORD — no punctuation, no explanation:
- "EMAIL" if the request is about emailing, messaging, notifying, or communicating with employees.
- "DATA" if the request is a data query (headcount, salaries, reports, charts, etc.).`,
        prompt: `Classify this request: "${input}"`,
    });

    return text.trim().toUpperCase().startsWith("EMAIL");
};

/**
 * Step 2 — Email Workflow Generator (Models 2 + 3)
 * - Uses ROUTER_MODEL to generate a SQL query targeting the right employees.
 * - Uses DRAFTER_MODEL to write a professional email subject + body.
 */
export const generateEmailWorkflow = async (
    input: string
): Promise<EmailWorkflowResult> => {
    const schema = await getPostgresSchema();
    const schemaContext = formatSchemaForPrompt(schema);

    // 2a. Generate the recipient SQL (ROUTER_MODEL — small, fast)
    const { text: rawSql } = await generateText({
        model: getOllamaModel(ROUTER_MODEL),
        system: `You are a strict PostgreSQL generator for an HR system.
Generate a SELECT query that returns employee first_name, last_name, and email for the target recipients described by the user.

DATABASE SCHEMA:
${schemaContext}

CRITICAL RULES:
- Always prefix tables with the schema name "employees" (e.g. employees.employee).
- Return ONLY the columns: e.first_name, e.last_name, e.email from employees.employee aliased as "e".
- Use JOINs only on valid foreign keys in the schema.
- Output ONLY a single valid SELECT statement ending with a semicolon.`,
        prompt: `Generate a SQL query to fetch the email recipients for this request: "${input}"`,
    });

    const recipientSql = cleanSQLOutput(rawSql);
    let recipients: EmailRecipient[] = [];
    try {
        const rows = await runGenerateSQLQuery(recipientSql);
        recipients = rows
            .filter((r) => r.email)
            .map((r) => ({
                name: `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim(),
                email: String(r.email),
            }));
    } catch (e) {
        console.error("Failed to fetch email recipients:", e);
    }

    // 2c. Draft the email (DRAFTER_MODEL — larger, better writing quality)
    const EmailDraftSchema = z.object({
        subject: z.string().describe("Concise professional email subject line"),
        body: z.string().describe("Full email body in plain text, professional and friendly"),
    });

    const { text: draftRaw } = await generateText({
        model: getOllamaModel(DRAFTER_MODEL),
        system: `You are an expert HR communications writer.
Draft a professional, concise, and friendly internal company email based on the HR manager's instruction.
Do NOT include placeholders like [Your Name] — sign off simply as "HR Team".
Respond ONLY with valid JSON matching this structure: { "subject": "...", "body": "..." }`,
        prompt: `HR instruction: "${input}"\n\nDraft the email:`,
    });

    let draft: EmailDraft = { subject: "HR Communication", body: draftRaw };
    try {
        const parsed = EmailDraftSchema.parse(JSON.parse(cleanJSONOutput(draftRaw)));
        draft = { subject: parsed.subject, body: parsed.body };
    } catch {
        // If JSON parse fails, use a safe fallback — body is the raw text
        draft = { subject: "HR Communication", body: draftRaw };
    }

    return {
        type: "email",
        draft,
        recipients,
        sqlQuery: recipientSql,
    };
};

/**
 * Step 3 — Send Emails via Resend (or mock fallback)
 * Called only AFTER the user approves the draft in the UI.
 */
export const sendEmailsAction = async (
    draft: EmailDraft,
    recipients: EmailRecipient[]
): Promise<SendEmailResult> => {
    const apiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL || "hr@yourdomain.com";
    const isPreview = !apiKey || apiKey === "your_resend_api_key";

    if (isPreview) {
        // Mock mode — log and return without actually sending
        console.log("[MOCK EMAIL] Subject:", draft.subject);
        console.log("[MOCK EMAIL] Body:", draft.body);
        console.log("[MOCK EMAIL] Recipients:", recipients.map((r) => r.email).join(", "));
        return { sent: 0, failed: 0, recipients, preview: true };
    }

    const resend = new Resend(apiKey);
    let sent = 0;
    let failed = 0;

    // Send individually so each recipient gets a personalised copy
    for (const recipient of recipients) {
        try {
            await resend.emails.send({
                from: fromEmail,
                to: recipient.email,
                subject: draft.subject,
                text: `Hi ${recipient.name},\n\n${draft.body}\n\nKind regards,\nHR Team`,
            });
            sent++;
        } catch (e) {
            console.error(`Failed to send to ${recipient.email}:`, e);
            failed++;
        }
    }

    return { sent, failed, recipients, preview: false };
};

/**
 * Step 4 — Stream a confirmation summary after emails are sent
 */
export const streamEmailConfirmation = async (
    draft: EmailDraft,
    result: SendEmailResult
) => {
    try {
        const stream = createStreamableValue("");

        (async () => {
            const { textStream } = await streamText({
                model: getOllamaModel(ROUTER_MODEL),
                system: `You are an HR system assistant. Provide a very brief (2-3 sentence) friendly confirmation of the email delivery action. Do not be technical.`,
                prompt: result.preview
                    ? `An email draft with subject "${draft.subject}" was prepared for ${result.recipients.length} employee(s). No emails were actually sent because the email service is in preview/mock mode. Summarise this for the HR user.`
                    : `An email with subject "${draft.subject}" was sent to ${result.sent} employee(s). ${result.failed > 0 ? `${result.failed} failed to deliver.` : "All emails delivered successfully."} Summarise this for the HR user.`,
            });

            for await (const delta of textStream) {
                stream.update(delta);
            }
            stream.done();
        })();

        return { output: stream.value };
    } catch (e) {
        console.error("Error streaming email confirmation:", e);
        throw new Error("Failed to stream email confirmation");
    }
};
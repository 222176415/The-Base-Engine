"use server";

import { DEFAULT_MODEL, getOllamaModel } from "@/lib/ai";
import { Config, configSchema, explanationsSchema, Result } from "@/lib/types";
import { sql } from "@vercel/postgres";
import { generateText } from "ai";
import { Pool } from "pg";

// Helper to introspect Postgres schema dynamically
async function getPostgresSchema() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
    });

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

    await pool.end();
    return schema;
}

function formatSchemaForPrompt(
    schema: Record<string, Record<string, string>>
): string {
    return Object.entries(schema)
        .map(([tableName, columns]) => {
            const columnsList = Object.entries(columns)
                .map(([colName, colType]) => `  - ${colName}: ${colType}`)
                .join("\n");
            return `Table: ${tableName}\n${columnsList}`;
        })
        .join("\n\n");
}

function cleanOutput(text: string) {
    return text
        .replace(/```json/g, "")
        .replace(/```sql/g, "")
        .replace(/```/g, "")
        .trim();
}

// 1. Generate SQL Query with dynamic model choice
export const generateQuery = async (
    input: string,
    modelName: string = DEFAULT_MODEL
) => {
    "use server";
    try {
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { text: sqlQuery } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a SQL (postgres) and data visualization expert. 
Your job is to write a SELECT query based on the schema.

DATABASE SCHEMA:
${schemaContext}

Rules:
- Output strictly raw SQL with no commentary or markdown wrappers.
- Use ILIKE for text matching where applicable.
- Return quantitative data suitable for plotting on a chart.`,
            prompt: `Generate SQL for: ${input}`,
        });

        return cleanOutput(sqlQuery);
    } catch (e) {
        console.error(`Error generating query with model [${modelName}]:`, e);
        throw new Error("Failed to generate query");
    }
};

export const runGenerateSQLQuery = async (query: string) => {
    "use server";

    const cleanQuery = query.trim().toLowerCase();
    if (
        !cleanQuery.startsWith("select") ||
        /(drop|delete|insert|update|alter|truncate|create|grant|revoke)/i.test(cleanQuery)
    ) {
        throw new Error("Only SELECT queries are allowed");
    }

    const data = await sql.query(query);
    return data.rows as Result[];
};

// 2. Explain SQL Query with dynamic model choice
export const explainQuery = async (
    input: string,
    sqlQuery: string,
    modelName: string = DEFAULT_MODEL
) => {
    "use server";
    try {
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { text } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a SQL expert. Output ONLY valid JSON matching this schema:
{
  "explanations": [
    { "section": "SELECT", "explanation": "..." }
  ]
}`,
            prompt: `Schema:\n${schemaContext}\n\nExplain prompt: "${input}"\nSQL Query: "${sqlQuery}"`,
        });

        return JSON.parse(cleanOutput(text));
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

// 3. Generate Chart Config with dynamic model choice
export const generateChartConfig = async (
    results: Result[],
    userQuery: string,
    modelName: string = DEFAULT_MODEL
) => {
    "use server";
    try {
        const sampleData = results.slice(0, 5);

        const { text } = await generateText({
            model: getOllamaModel(modelName),
            system: `You are a data visualization expert. Respond ONLY with valid JSON:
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

        const rawConfig = JSON.parse(cleanOutput(text));

        const colors: Record<string, string> = {};
        if (Array.isArray(rawConfig.yKeys)) {
            rawConfig.yKeys.forEach((key: string, index: number) => {
                colors[key] = `hsl(var(--chart-${index + 1}))`;
            });
        }

        return { config: { ...rawConfig, colors } };
    } catch (e) {
        console.error(`Error generating chart with model [${modelName}]:`, e);
        throw new Error("Failed to generate chart suggestion");
    }
};
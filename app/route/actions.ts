"use server";

import { Config, configSchema, explanationsSchema, Result } from "@/lib/types";
import { sql } from "@vercel/postgres";
import { Pool } from 'pg';
import { generateText, Output } from "ai";
import { z } from "zod";

// 1. Function to introspect Postgres schema dynamically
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
console.log("schema results",result)
    await pool.end();
    return schema;
}

function formatSchemaForPrompt(schema: Record<string, Record<string, string>>): string {
    return Object.entries(schema)
        .map(([tableName, columns]) => {
            const columnsList = Object.entries(columns)
                .map(([colName, colType]) => `  - ${colName}: ${colType}`)
                .join('\n');
            return `Table: ${tableName}\n${columnsList}`;
        })
        .join('\n\n');
}

// 2. Generate Query using dynamic schema context
export const generateQuery = async (input: string) => {
    "use server";
    try {
        // Fetch schema live from the database
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { text: sqlQuery } = await generateText({
            model: "openai/gpt-4o", 
            system: `You are a SQL (postgres) and data visualization expert. 
Your job is to help the user write a SQL query to retrieve the data they need based on the live database schema below.

DATABASE SCHEMA:
${schemaContext}

Rules:
- Only retrieval (SELECT) queries are allowed.
- For strings and names, use ILIKE and lower() case matching where appropriate.
- EVERY QUERY SHOULD RETURN QUANTITATIVE DATA THAT CAN BE PLOTTED ON A CHART (at least two columns or a grouped aggregate count).
`,
            prompt: `Generate the query necessary to retrieve the data the user wants: ${input}`,
        });

        // Clean markdown code blocks if the model wrapped the SQL output in them
        const cleanedQuery = sqlQuery.replace(/```sql/g, "").replace(/```/g, "").trim();
        return cleanedQuery;
    } catch (e) {
        console.error(e);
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

    let data: any;
    try {
        data = await sql.query(query);
    } catch (e: any) {
        throw e;
    }

    return data.rows as Result[];
};

export const explainQuery = async (input: string, sqlQuery: string) => {
    "use server";
    try {
        const schema = await getPostgresSchema();
        const schemaContext = formatSchemaForPrompt(schema);

        const { output } = await generateText({
            model: "openai/gpt-4o",
            output: Output.object({
                schema: z.object({
                    explanations: explanationsSchema,
                }),
            }),
            system: `You are a SQL (postgres) expert. Explain the query you wrote using this schema:\n\n${schemaContext}`,
            prompt: `Explain the SQL query: User Query: ${input} | SQL: ${sqlQuery}`,
        });
        return output;
    } catch (e) {
        console.error(e);
        throw new Error("Failed to generate explanation");
    }
};

export const generateChartConfig = async (
    results: Result[],
    userQuery: string,
) => {
    "use server";
    try {
        const { output: config } = await generateText({
            model: "openai/gpt-4o",
            system: `You are a data visualization expert.`,
            prompt: `Given the data, generate a chart config. Data: ${JSON.stringify(results, null, 2)} | User Query: ${userQuery}`,
            output: Output.object({
                schema: configSchema,
            }),
        });

        const colors: Record<string, string> = {};
        config.yKeys.forEach((key, index) => {
            colors[key] = `hsl(var(--chart-${index + 1}))`;
        });

        return { config: { ...config, colors } };
    } catch (e) {
        console.error(e);
        throw new Error("Failed to generate chart suggestion");
    }
};
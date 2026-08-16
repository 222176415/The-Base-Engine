"use server";

import { Config, configSchema, explanationsSchema, Result } from "@/lib/types";
import { sql } from "@vercel/postgres";
import { generateText, Output } from "ai";
import { z } from "zod";

export const generateQuery = async (input: string) => {
    "use server";
    try {
        const { output } = await generateText({
            model: "openai/gpt-4o", // or your preferred model
            system: `You are a SQL (postgres) and data visualization expert. Help users write SQL queries to pull workforce metrics from the employee database. 
      
      Table schema:
      employees (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(255) NOT NULL,
        department VARCHAR(255) NOT NULL,
        salary DECIMAL(10, 2) NOT NULL,
        date_joined DATE,
        location VARCHAR(255) NOT NULL,
        skills TEXT NOT NULL
      );

      Only SELECT retrieval queries are allowed. Use ILIKE with LOWER() for textual lookups.
      EVERY QUERY SHOULD RETURN QUANTITATIVE DATA PLOTTABLE ON A CHART (at least 2 columns, or aggregate counts).
      `,
            prompt: `Generate the query necessary to retrieve the data the user wants: ${input}`,
            output: Output.object({
                schema: z.object({
                    query: z.string(),
                }),
            }),
        });
        return output.query;
    } catch (e) {
        console.error(e);
        throw new Error("Failed to generate query");
    }
};

export const runGenerateSQLQuery = async (query: string) => {
    "use server";
    if (!query.trim().toLowerCase().startsWith("select") || /(drop|delete|insert|update|alter|truncate|create|grant|revoke)/i.test(query)) {
        throw new Error("Only SELECT queries are allowed");
    }

    let data;
    try {
        data = await sql.query(query);
    } catch (e: any) {
        if (e.message.includes('relation "employees" does not exist')) {
            throw Error("Table does not exist");
        } else {
            throw e;
        }
    }
    return data.rows as Result[];
};

export const explainQuery = async (input: string, sqlQuery: string) => {
    "use server";
    try {
        const { output } = await generateText({
            model: "openai/gpt-4o",
            output: Output.object({
                schema: z.object({
                    explanations: explanationsSchema,
                }),
            }),
            system: `You are a SQL expert explaining queries written for the 'employees' database table. Break down sections cleanly.`,
            prompt: `Explain the SQL query: User Query: ${input} | SQL: ${sqlQuery}`,
        });
        return output;
    } catch (e) {
        console.error(e);
        throw new Error("Failed to explain query");
    }
};

export const generateChartConfig = async (results: Result[], userQuery: string) => {
    "use server";
    try {
        const { output: config } = await generateText({
            model: "openai/gpt-4o",
            system: "You are a data visualization expert.",
            prompt: `Generate chart config for dataset answering query: ${userQuery}. Data: ${JSON.stringify(results, null, 2)}`,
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
        throw new Error("Failed to generate chart suggestion");
    }
};
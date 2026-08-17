import { z } from "zod";

export type Employee = {
    id: number;
    name: string;
    role: string;
    department: string;
    salary: number;
    date_joined: Date | null;
    location: string;
    skills: string;
};

export type Result = Record<string, string | number>;

export const explanationSchema = z.object({
    section: z.string(),
    explanation: z.string(),
});
export const explanationsSchema = z.array(explanationSchema);

export type QueryExplanation = z.infer<typeof explanationSchema>;

export const configSchema = z
    .object({
        description: z.string().describe("Describe the chart. What is it showing?"),
        takeaway: z.string().describe("Main takeaway from the chart"),
        type: z.enum(["bar", "line", "area", "pie"]).describe("Type of chart"),
        title: z.string(),
        xKey: z.string().describe("Key for x-axis or category"),
        yKeys: z.array(z.string()).describe("Key(s) for y-axis values (quantitative)"),
        multipleLines: z.boolean().nullable().optional(),
        measurementColumn: z.string().nullable().optional(),
        lineCategories: z.array(z.string()).nullable().optional(),
        colors: z.record(z.string(), z.string()).nullable(),
        legend: z.boolean(),
    })
    .describe("Chart configuration object");

export type Config = z.infer<typeof configSchema>;
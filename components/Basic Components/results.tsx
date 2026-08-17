import { Config, Result } from "@/lib/types";
import { DynamicChart } from "./dynamic-chart";
import { SkeletonCard } from "./skeleton-card";
import {
    TableHeader,
    TableRow,
    TableHead,
    TableBody,
    TableCell,
    Table,
} from "../ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Button } from "../ui/button";
export const Results = ({
                            results,
                            columns,
                            chartConfig,
                        }: {
    results: Result[];
    columns: string[];
    chartConfig: Config | null;
}) => {
    const formatColumnTitle = (title: string) => {
        return title
            .split("_")
            .map((word, index) =>
                index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word,
            )
            .join(" ");
    };

    const formatCellValue = (column: string, value: any) => {
        if (column.toLowerCase().includes("salary") || column.toLowerCase().includes("valuation")) {
            const parsedValue = parseFloat(value);
            if (isNaN(parsedValue)) return String(value);
            return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(parsedValue);
        }
        if (value instanceof Date) {
            return value.toLocaleDateString();
        }
        return String(value);
    };

    return (
        <div className="flex-grow flex flex-col pt-4">
            <Tabs defaultValue="table" className="w-full flex-grow flex flex-col">
                <TabsList className="grid w-full grid-cols-2 bg-neutral-100 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-400">
                    <TabsTrigger value="table">Table View</TabsTrigger>
                    <TabsTrigger
                        value="charts"
                        disabled={Object.keys(results[0] || {}).length <= 1 || results.length < 2}
                    >
                        Chart Visualizer
                    </TabsTrigger>
                </TabsList>
                <TabsContent value="table" className="flex-grow overflow-auto max-h-[400px] mt-4">
                    <div className="relative border border-neutral-800 rounded-xl overflow-hidden">
                        <Table className="min-w-full divide-y divide-neutral-800">
                            <TableHeader className="dark:bg-neutral-900 sticky top-0">
                                <TableRow className="border-neutral-800 hover:bg-transparent">
                                    {columns.map((column, index) => (
                                        <TableHead
                                            key={index}
                                            className="px-6 py-3 text-left text-xs font-semibold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider"
                                        >
                                            {formatColumnTitle(column)}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody className="divide-y divide-neutral-800 dark:bg-neutral-950 bg-neutral-100 text-neutral-900 dark:text-neutral-200">
                                {results.map((row, index) => (
                                    <TableRow key={index} className="border-neutral-800 hover:bg-neutral-900/50 dark:hover:bg-neutral-900/50">
                                        {columns.map((column, cellIndex) => (
                                            <TableCell
                                                key={cellIndex}
                                                className="px-6 py-4 whitespace-nowrap text-sm "
                                            >
                                                {formatCellValue(column, row[column])}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </TabsContent>
                <TabsContent value="charts" className="flex-grow overflow-auto mt-4">
                    <div className="p-4 bg-neutral-900/40 border border-neutral-800 rounded-xl">
                        {chartConfig && results.length > 0 ? (
                            <DynamicChart chartData={results} chartConfig={chartConfig} />
                        ) : (
                            <SkeletonCard />
                        )}
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
};
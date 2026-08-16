"use client";

import {
    Bar,
    BarChart,
    Line,
    LineChart,
    Area,
    AreaChart,
    Pie,
    PieChart,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Legend,
    Label,
} from "recharts";
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";
import { Config, Result } from "@/lib/types";

function toTitleCase(str: string): string {
    if (!str) return "";
    return str
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

const chartColors = [
    "hsl(var(--chart-1, 220 70% 50%))",
    "hsl(var(--chart-2, 160 60% 45%))",
    "hsl(var(--chart-3, 30 80% 55%))",
    "hsl(var(--chart-4, 280 65% 60%))",
    "hsl(var(--chart-5, 340 75% 55%))",
];

export function DynamicChart({
                                 chartData,
                                 chartConfig,
                             }: {
    chartData: Result[];
    chartConfig: Config;
}) {
    const parsedChartData = chartData.map((item) => {
        const parsedItem: { [key: string]: any } = {};
        for (const [key, value] of Object.entries(item)) {
            parsedItem[key] = isNaN(Number(value)) ? value : Number(value);
        }
        return parsedItem;
    });

    const renderChart = () => {
        if (!parsedChartData || !chartConfig) return <div>No chart data</div>;

        switch (chartConfig.type) {
            case "bar":
                return (
                    <BarChart data={parsedChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                        <XAxis dataKey={chartConfig.xKey} stroke="#737373">
                            <Label value={toTitleCase(chartConfig.xKey)} offset={0} position="insideBottom" fill="#737373" />
                        </XAxis>
                        <YAxis stroke="#737373">
                            <Label value={toTitleCase(chartConfig.yKeys?.[0] || "")} angle={-90} position="insideLeft" fill="#737373" />
                        </YAxis>
                        <ChartTooltip content={<ChartTooltipContent />} />
                        {chartConfig.legend && <Legend />}
                        {chartConfig.yKeys?.map((key, index) => (
                            <Bar key={key} dataKey={key} fill={chartColors[index % chartColors.length]} radius={[4, 4, 0, 0]} />
                        ))}
                    </BarChart>
                );
            case "line":
                return (
                    <LineChart data={parsedChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                        <XAxis dataKey={chartConfig.xKey} stroke="#737373" />
                        <YAxis stroke="#737373" />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        {chartConfig.legend && <Legend />}
                        {chartConfig.yKeys?.map((key, index) => (
                            <Line key={key} type="monotone" dataKey={key} stroke={chartColors[index % chartColors.length]} strokeWidth={2} />
                        ))}
                    </LineChart>
                );
            case "area":
                return (
                    <AreaChart data={parsedChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                        <XAxis dataKey={chartConfig.xKey} stroke="#737373" />
                        <YAxis stroke="#737373" />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        {chartConfig.legend && <Legend />}
                        {chartConfig.yKeys?.map((key, index) => (
                            <Area key={key} type="monotone" dataKey={key} fill={chartColors[index % chartColors.length]} stroke={chartColors[index % chartColors.length]} />
                        ))}
                    </AreaChart>
                );
            case "pie":
                return (
                    <PieChart>
                        <Pie
                            data={parsedChartData}
                            dataKey={chartConfig.yKeys?.[0]}
                            nameKey={chartConfig.xKey}
                            cx="50%"
                            cy="50%"
                            outerRadius={100}
                            label
                        >
                            {parsedChartData.map((_, index) => (
                                <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                            ))}
                        </Pie>
                        <ChartTooltip content={<ChartTooltipContent />} />
                        {chartConfig.legend && <Legend />}
                    </PieChart>
                );
            default:
                return <div>Unsupported chart type: {chartConfig.type}</div>;
        }
    };

    return (
        <div className="w-full flex flex-col items-center">
            <h2 className="text-md font-semibold mb-4 text-neutral-200">{chartConfig.title}</h2>
            <ChartContainer
                config={chartConfig.yKeys.reduce(
                    (acc, key, index) => {
                        acc[key] = { label: key, color: chartColors[index % chartColors.length] };
                        return acc;
                    },
                    {} as Record<string, { label: string; color: string }>
                )}
                className="h-[300px] w-full"
            >
                {renderChart()}
            </ChartContainer>
            <div className="w-full mt-4 text-xs text-neutral-400 space-y-1">
                <p><strong className="text-neutral-300">Overview:</strong> {chartConfig.description}</p>
                <p><strong className="text-neutral-300">Takeaway:</strong> {chartConfig.takeaway}</p>
            </div>
        </div>
    );
}
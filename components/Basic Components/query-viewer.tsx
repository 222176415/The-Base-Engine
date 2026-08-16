import { useState } from "react";

import { explainQuery } from "@/app/route/actions";
import { QueryExplanation } from "@/lib/types";
import { CircleHelp, Loader2, Code2 } from "lucide-react";
import { Button } from "@base-ui/react";

export const QueryViewer = ({
                                activeQuery,
                                inputValue,
                            }: {
    activeQuery: string;
    inputValue: string;
}) => {
    const activeQueryCutoff = 120;
    const [queryExplanations, setQueryExplanations] = useState<QueryExplanation[] | null>();
    const [loadingExplanation, setLoadingExplanation] = useState(false);
    const [queryExpanded, setQueryExpanded] = useState(activeQuery.length > activeQueryCutoff);

    const handleExplainQuery = async () => {
        setQueryExpanded(true);
        setLoadingExplanation(true);
        try {
            const res = await explainQuery(inputValue, activeQuery);
            setQueryExplanations(res.explanations);
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingExplanation(false);
        }
    };

    if (!activeQuery || activeQuery.length === 0) return null;

    return (
        <div className="mb-4 relative group">
            <div className="bg-neutral-900/80 border border-neutral-800 rounded-xl p-4 text-neutral-300">
                <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-indigo-400">
                    <Code2 className="w-3.5 h-3.5" /> Generated SQL Query
                </div>
                <div className="font-mono text-xs text-neutral-300 overflow-x-auto">
                    {queryExpanded ? (
                        queryExplanations && queryExplanations.length > 0 ? (
                            <>
                              {/*  <QueryWithTooltips query={activeQuery} queryExplanations={queryExplanations} />*/}
                                <p className="font-sans mt-3 text-xs text-neutral-400">
                                    Hover over distinct query segments for detailed explanations.
                                </p>
                            </>
                        ) : (
                            <div className="flex justify-between items-center">
                                <span className="whitespace-pre-wrap">{activeQuery}</span>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleExplainQuery}
                                    className="h-8 text-xs text-indigo-400 hover:text-indigo-300 hover:bg-neutral-800"
                                    disabled={loadingExplanation}
                                >
                                    {loadingExplanation ? (
                                        <Loader2 className="h-4 w-4 animate-spin mr-1" />
                                    ) : (
                                        <CircleHelp className="h-4 w-4 mr-1" />
                                    )}
                                    Explain SQL
                                </Button>
                            </div>
                        )
                    ) : (
                        <span>
              {activeQuery.slice(0, activeQueryCutoff)}
                            {activeQuery.length > activeQueryCutoff ? "..." : ""}
            </span>
                    )}
                </div>
            </div>
            {!queryExpanded && (
                <button
                    onClick={() => setQueryExpanded(true)}
                    className="absolute inset-0 w-full h-full bg-neutral-900/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center text-xs font-medium text-white"
                >
                    Click to expand full SQL query
                </button>
            )}
        </div>
    );
};
;
import { motion } from "framer-motion";
import { Button } from "../ui/button";


export const SuggestedQueries = ({
                                     handleSuggestionClick,
                                 }: {
    handleSuggestionClick: (suggestion: string) => void;
}) => {
    const suggestionQueries = [
        { desktop: "Show headcount breakdown by department", mobile: "By Department" },
        { desktop: "What is the average salary per department?", mobile: "Avg Salaries" },
        { desktop: "List employees hired over the last 12 months", mobile: "Recent Hires" },
        { desktop: "Compare engineering vs product team sizes", mobile: "Eng vs Product" },
        { desktop: "Show salary distribution by office location", mobile: "Locations" },
    ];

    return (
        <motion.div
            key="suggestions"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full overflow-y-auto"
        >
            <h2 className="text-lg sm:text-xl font-semibold text-foreground mb-4">
                Explore workforce data via natural language:
            </h2>
            <div className="flex flex-wrap gap-2">
                {suggestionQueries.map((suggestion, index) => (
                    <Button
                        key={index}
                        type="button"
                        variant="outline"
                        onClick={() => handleSuggestionClick(suggestion.desktop)}
                    >
                        <span className="sm:hidden">{suggestion.mobile}</span>
                        <span className="hidden sm:inline">{suggestion.desktop}</span>
                    </Button>
                ))}
            </div>
        </motion.div>
    );
};
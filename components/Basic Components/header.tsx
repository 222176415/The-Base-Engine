import { Moon, Sun, Cpu } from "lucide-react";
import { DeployButton } from "./deploy-button";
import { Button } from "./ui/button";
import { useTheme } from "next-themes";

export const Header = ({ handleClear }: { handleClear: () => void }) => {
    const { theme, setTheme } = useTheme();

    return (
        <div className="flex items-center justify-between mb-6">
            <div
                className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2 cursor-pointer"
                onClick={() => handleClear()}
            >
                <Cpu className="h-7 w-7 text-indigo-500" />
                <span>The Base Engine</span>
            </div>
            <div className="flex items-center justify-center space-x-2">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                >
                    {theme === "dark" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                    <span className="sr-only">Toggle theme</span>
                </Button>
            </div>
        </div>
    );
};
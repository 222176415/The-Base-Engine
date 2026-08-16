import { Skeleton } from "@/components/ui/skeleton";

export function SkeletonCard() {
    return (
        <div className="flex flex-col space-y-4 w-full p-4">
            <div className="w-full flex items-center justify-center">
                <Skeleton className="h-[28px] w-72 rounded-xl bg-neutral-800" />
            </div>
            <Skeleton className="h-[300px] w-full rounded-xl bg-neutral-800" />
            <div className="w-full flex justify-center items-center">
                <Skeleton className="h-4 w-20 bg-neutral-800" />
            </div>
            <div className="space-y-2">
                <Skeleton className="h-4 w-full bg-neutral-800" />
                <Skeleton className="h-4 w-[450px] bg-neutral-800" />
            </div>
        </div>
    );
}
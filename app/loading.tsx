import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4 py-8">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Skeleton className="h-14 w-14 rounded-2xl" />
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-10 w-full max-w-sm" />
        </div>
        <Skeleton className="h-12 w-full" />
        <div className="flex w-full gap-2">
          <Skeleton className="h-12 flex-1" />
          <Skeleton className="h-12 flex-1" />
        </div>
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

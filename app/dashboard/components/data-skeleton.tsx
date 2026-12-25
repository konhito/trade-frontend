import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { CSSProperties } from 'react'

export function DataSkeleton({ className, style }: { className: string; style?: CSSProperties }) {
  return <Skeleton aria-hidden="true" style={style} className={cn('bg-slate-700/45 motion-reduce:animate-none', className)} />
}

export function MetricSkeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('space-y-2 rounded-[0.875rem] border border-[#1f2a3d] bg-[#111827] p-3.5', className)}>
    <DataSkeleton className="h-2.5 w-20 max-w-full" />
    <DataSkeleton className="h-6 w-28 max-w-full" />
    <DataSkeleton className="h-2.5 w-16 max-w-full" />
    <DataSkeleton className="h-2 w-28 max-w-full" />
  </div>
}

export function ChartSkeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('min-w-0 rounded-[0.875rem] border border-[#1f2a3d] bg-[#111827] p-4', className)}>
    <DataSkeleton className="h-3 w-44 max-w-full" />
    <DataSkeleton className="mt-2 h-2.5 w-32 max-w-full" />
    <div className="mt-4 flex h-40 items-end justify-evenly gap-2 rounded-lg border-b border-l border-slate-700/45 px-3 sm:h-48">
      {[36, 52, 43, 77, 68, 86, 64, 80].map((height, index) =>
        <DataSkeleton key={index} className="w-[9%] max-w-10 rounded-b-none" style={{ height: height + '%' }} />)}
    </div>
  </div>
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return <div aria-hidden="true" className="overflow-hidden rounded-[0.875rem] border border-[#1f2a3d] bg-[#111827]">
    <div className="border-b border-slate-800 p-4"><DataSkeleton className="h-3 w-36" /></div>
    <div className="divide-y divide-slate-800">
      {Array.from({ length: rows }, (_, index) => <div key={index} className="grid grid-cols-[1.6fr_1fr_1fr] items-center gap-5 px-4 py-3 sm:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <DataSkeleton className="h-3 w-4/5 max-w-32" />
        <DataSkeleton className="hidden h-3 w-2/3 max-w-16 sm:block" />
        <DataSkeleton className="hidden h-3 w-2/3 max-w-16 sm:block" />
        <DataSkeleton className="h-3 w-3/4 max-w-20" />
        <DataSkeleton className="ml-auto h-3 w-3/4 max-w-20" />
      </div>)}
    </div>
  </div>
}

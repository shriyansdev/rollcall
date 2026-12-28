export default function ClassLoading() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="h-14 backdrop-blur-xl bg-[var(--canvas)]/75 border-b border-[var(--line)]" />
      <main className="max-w-4xl w-full mx-auto px-5 py-9 space-y-6 animate-pulse">
        <div className="space-y-2 pb-6 border-b border-[var(--line)]">
          <div className="h-3 w-36 bg-black/10 dark:bg-white/10 rounded" />
          <div className="h-8 w-52 bg-black/10 dark:bg-white/10 rounded-lg" />
        </div>
        <div className="surface-card h-16 rounded-2xl" />
        <div className="surface-card rounded-2xl divide-y divide-[var(--line)] overflow-hidden">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="h-4 w-32 bg-black/10 dark:bg-white/10 rounded" />
                <div className="h-3 w-24 bg-black/5 dark:bg-white/5 rounded" />
              </div>
              <div className="flex gap-2">
                <div className="h-8 w-20 bg-black/10 dark:bg-white/10 rounded-xl" />
                <div className="h-8 w-20 bg-black/10 dark:bg-white/10 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
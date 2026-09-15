export function AuthBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 overflow-hidden">
      <div className="absolute -left-16 -top-24 h-64 w-64 animate-float-slow rounded-full bg-brand-100 dark:bg-brand-900/40" />
      <div className="absolute -right-10 top-10 h-40 w-40 animate-float rounded-full bg-accent-500" />
      <div className="absolute right-20 -top-8 h-24 w-24 animate-float-slow rounded-full bg-brand-300 dark:bg-brand-700" />
    </div>
  );
}

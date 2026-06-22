export function LoadingSpinner({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-3 ${className}`}>
      <div
        className="h-10 w-10 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600"
        role="status"
        aria-label={label}
      />
      {label ? <p className="text-sm text-slate-600">{label}</p> : null}
    </div>
  );
}

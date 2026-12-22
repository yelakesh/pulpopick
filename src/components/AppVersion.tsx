export function AppVersion({ className = '' }: { className?: string }) {
  return <p className={`text-center text-label-sm text-on-surface-variant ${className}`}>Versión {__APP_VERSION__}</p>
}

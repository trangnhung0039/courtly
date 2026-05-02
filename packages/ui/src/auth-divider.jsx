export function AuthDivider({ text = 'hoặc' }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-px bg-white/10" />
      <span className="text-[11px] font-medium text-white/50 uppercase tracking-wider">{text}</span>
      <div className="flex-1 h-px bg-white/10" />
    </div>
  );
}

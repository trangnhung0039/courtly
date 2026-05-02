export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-primary-dark flex flex-col relative overflow-hidden">
      {/* Subtle gradient orbs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[400px] h-[400px] rounded-full bg-primary/8 blur-[100px] pointer-events-none" />

      <div className="flex-1 flex items-center justify-center px-6 py-12 relative z-10">
        <div className="w-full max-w-[400px] animate-slide-up">{children}</div>
      </div>
      <footer className="flex items-center justify-between px-8 py-6 text-sm text-white/30 relative z-10 animate-fade-in" style={{ animationDelay: '0.6s' }}>
        <span>© 2026 Courtly Admin</span>
        <span>v1.0</span>
      </footer>
    </div>
  );
}

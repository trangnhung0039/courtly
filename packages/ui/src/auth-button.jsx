export function AuthButton({
  children,
  loading = false,
  disabled = false,
  type = 'submit',
  variant = 'primary',
  className = '',
  ...props
}) {
  const base =
    'w-full h-12 rounded-[14px] font-bold text-base transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';
  const variants = {
    primary: 'bg-primary text-white shadow-sm hover:bg-primary-pressed',
    ghost: 'border border-white/8 bg-white/10 backdrop-blur-sm text-white hover:bg-white/15',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-5 w-5 mx-auto" viewBox="0 0 24 24">
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
            fill="none"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      ) : (
        children
      )}
    </button>
  );
}

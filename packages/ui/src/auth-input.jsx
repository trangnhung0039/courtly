export function AuthInput({
  type = 'text',
  placeholder,
  value,
  onChange,
  required,
  error,
  className = '',
  ...props
}) {
  return (
    <div>
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        className={`w-full h-12 px-3 rounded-xl border bg-white/10 backdrop-blur-sm text-white placeholder:text-white/50 text-base outline-none transition-all duration-200 ${
          error
            ? 'border-error focus:ring-2 focus:ring-error/30'
            : 'border-white/8 focus:border-primary focus:ring-2 focus:ring-primary/30'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-error">{error}</p>}
    </div>
  );
}

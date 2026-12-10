export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  style = {},
  ...props
}) {
  const sizeClass =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-xs'
      : size === 'lg'
        ? 'px-5 py-2.5 text-sm'
        : 'px-4 py-2 text-sm';

  const variantStyle =
    variant === 'primary'
      ? { backgroundColor: 'var(--rl-accent)', color: '#ffffff', borderColor: 'transparent' }
      : variant === 'danger'
        ? {
            backgroundColor: 'var(--rl-status-danger)',
            color: '#ffffff',
            borderColor: 'transparent',
          }
        : {
            backgroundColor: 'var(--rl-bg-elevated)',
            color: 'var(--rl-text-primary)',
            borderColor: 'var(--rl-border-subtle)',
          };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-55 ${sizeClass} ${className}`}
      style={{ ...variantStyle, ...style }}
      {...props}
    >
      {children}
    </button>
  );
}

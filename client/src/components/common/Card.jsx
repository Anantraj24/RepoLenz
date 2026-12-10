export function Card({ children, className = '', style = {}, ...props }) {
  return (
    <section
      className={`rounded-lg border p-5 ${className}`}
      style={{
        backgroundColor: 'var(--rl-bg-surface)',
        borderColor: 'var(--rl-border-subtle)',
        ...style,
      }}
      {...props}
    >
      {children}
    </section>
  );
}

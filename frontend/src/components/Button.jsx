const variants = {
  primary: 'border-ink bg-ink text-paper hover:bg-mint hover:text-ink',
  ghost: 'border-current hover:border-mint hover:bg-mint hover:text-ink',
};

const sizes = {
  lg: 'p-[22px] text-sm',
  md: 'px-4 py-3',
  sm: 'px-3 py-1.5',
};

// as={Link} giver et link, der ser ud som en knap; type gælder kun for <button>.
export default function Button({ as: Component = 'button', variant = 'primary', size = 'md', className = '', ...props }) {
  return (
    <Component
      {...(Component === 'button' && { type: 'button' })}
      className={`inline-flex cursor-pointer items-center justify-between gap-4 border uppercase tracking-wider disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
}

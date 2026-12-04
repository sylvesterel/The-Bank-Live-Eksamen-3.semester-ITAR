const variants = {
  primary: 'border-ink bg-ink text-paper hover:bg-mint hover:text-ink',
  ghost: 'border-current hover:border-mint hover:bg-mint hover:text-ink',
};

const sizes = {
  lg: 'p-[22px] text-sm',
  md: 'px-4 py-3',
  sm: 'px-3 py-1.5',
};

export default function Button({ variant = 'primary', size = 'md', type = 'button', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-between gap-4 border uppercase tracking-wider disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    />
  );
}

const variants = {
  primary: 'border-ink bg-ink text-paper hover:bg-mint hover:text-ink',
  ghost: 'border-current hover:border-mint hover:bg-mint hover:text-ink',
};

export default function Button({ variant = 'primary', type = 'button', className = '', ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-between gap-4 border px-4 py-3 uppercase tracking-wider disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

import React from 'react';
import { cn } from '@/utils/cn';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
}


const variantStyles: Record<BadgeVariant, { badge: string; dot: string }> = {
  neutral: {
    badge: 'bg-gray-200/50 text-muted-foreground border-border',
    dot: 'bg-muted-foreground',
  },

  success: {
    badge: 'bg-success/10 text-success border-success/20',
    dot: 'bg-success',
  },

  warning: {
    badge: 'bg-warning/10 text-warning border-warning/20',
    dot: 'bg-warning',
  },

  danger: {
    badge: 'bg-destructive/10 text-destructive border-destructive/20',
    dot: 'bg-destructive',
  },

  info: {
    badge: 'bg-info/10 text-info border-info/20',
    dot: 'bg-info',
  },
};


const sizeStyles: Record<BadgeSize, string> = {
  sm: 'text-xs px-2 py-0.5 gap-1',
  md: 'text-sm px-2.5 py-1 gap-1.5',
};

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'neutral',
  size = 'sm',
  dot = false,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full  leading-tight select-none',
        variantStyles[variant].badge,
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', variantStyles[variant].dot)} />
      )}
      <span>{children}</span>
    </span>
  );
};

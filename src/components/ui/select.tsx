import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, children, ...props }, ref) => {
    return (
      <div className={cn('relative flex items-center w-full', wrapperClassName)}>
        <select
          ref={ref}
          className={cn(
            'flex h-10 w-full appearance-none rounded-lg border border-[#dadce0] bg-white pl-3 pr-9 py-2 text-sm text-[#202124] transition-colors hover:border-[#bdc1c6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a73e8] focus-visible:border-[#1a73e8] disabled:cursor-not-allowed disabled:bg-[#f1f3f4] disabled:text-[#5f6368] cursor-pointer',
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 h-4 w-4 text-[#5f6368] shrink-0"
          aria-hidden="true"
        />
      </div>
    );
  }
);
Select.displayName = 'Select';

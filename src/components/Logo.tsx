import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
}

/** ChirpNest bird logo — a stylized chick poking out of a nest. */
export function Logo({ className }: LogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={cn('block', className)}
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M48 22c-1.2.5-2.5.9-3.9 1.1 1.4-.8 2.5-2.2 3-3.8-1.3.8-2.8 1.4-4.3 1.7C41.5 19.7 39.8 19 38 19c-3.6 0-6.6 2.9-6.6 6.6 0 .5.1 1 .2 1.5-5.5-.3-10.4-2.9-13.6-6.9-.6 1-.9 2.2-.9 3.4 0 2.3 1.2 4.3 3 5.5-1.1 0-2.1-.3-3-.8v.1c0 3.2 2.3 5.9 5.3 6.5-.6.2-1.2.2-1.8.2-.4 0-.9 0-1.3-.1.9 2.6 3.3 4.6 6.2 4.6-2.3 1.8-5.2 2.9-8.3 2.9-.5 0-1.1 0-1.6-.1 3 1.9 6.5 3 10.3 3 12.3 0 19.1-10.2 19.1-19.1V25c1.3-.9 2.5-2.1 3.4-3.4z"
        fill="currentColor"
      />
    </svg>
  );
}

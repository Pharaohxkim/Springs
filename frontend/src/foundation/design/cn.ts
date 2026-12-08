import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { tokens } from './tokens';

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      colors: Object.keys(tokens.color),
    },
    classGroups: {
      'font-size': [{ text: Object.keys(tokens.fontSize) }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
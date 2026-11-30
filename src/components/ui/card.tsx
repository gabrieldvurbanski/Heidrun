import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { Glass } from './glass';

/** Bloco de conteúdo em vidro. Use para agrupar itens relacionados (não para tudo). */
export function Card({ className, children }: { className?: string; children?: ReactNode }) {
  return <Glass className={cn('p-5', className)}>{children}</Glass>;
}

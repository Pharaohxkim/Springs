import { Printer } from '@phosphor-icons/react';
import { Button, type ButtonProps } from '@/foundation/design/primitives/Button';
import { useBranding } from '@/foundation/branding';
import { triggerPrint } from './print';
import type { DocumentModel } from './types';

interface PrintButtonProps extends Omit<ButtonProps, 'onClick'> {
  model: DocumentModel;
  label?: string;
}

export function PrintButton({ model, label = 'Print', ...rest }: PrintButtonProps) {
  const branding = useBranding();
  // Ensures branding is loaded before navigating to the print route.
  void branding;

  return (
    <Button variant="secondary" {...rest} onClick={() => triggerPrint(model)}>
      <Printer size={16} weight="regular" />
      {label}
    </Button>
  );
}
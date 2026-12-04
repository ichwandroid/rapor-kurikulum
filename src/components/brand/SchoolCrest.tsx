import React from 'react';
import { cn } from '../../lib/utils';

const APP_LOGO_SRC = '/assets/aistudio/Gemini_Generated_Image_rx07herx07herx07_3a627767.png';

export function SchoolCrest({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <img
      src={APP_LOGO_SRC}
      alt="Logo Sistem Rapor Kurikulum"
      className={cn('object-contain rounded-lg select-none', className)}
      draggable={false}
    />
  );
}

import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8 rounded-lg' }) => {
  return (
    <span
      className={`relative inline-flex items-center justify-center overflow-hidden bg-[#050811] border border-cyan-400/20 shrink-0 ${className}`}
    >
      <img
        src="/assets/aistudio/markup_291925_06e8d497.jpg"
        alt="DizzleMeters logo"
        referrerPolicy="no-referrer"
        className="absolute max-w-none pointer-events-none select-none mix-blend-lighten"
        style={{
          width: '80%',
          height: 'auto',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -51.5%)',
        }}
      />
    </span>
  );
};

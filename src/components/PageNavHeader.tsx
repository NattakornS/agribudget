import React from 'react';

interface PageNavHeaderProps {
  title: string;
  description?: string;
  coverImage?: string | null;
}

const PageNavHeader: React.FC<PageNavHeaderProps> = ({ 
  title, 
  description, 
  coverImage 
}) => {
  return (
    <div className="relative mb-6 h-44 w-full overflow-hidden rounded-3xl border sm:h-52">
      {coverImage ? (
        <div
          className="absolute inset-0 scale-105 bg-cover bg-center"
          style={{ backgroundImage: `url(${coverImage})` }}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_0%_0%,oklch(0.75_0.15_70),oklch(0.3_0.05_60)_55%,oklch(0.15_0.01_60))]" />
      )}

      {/* Warm vignette so text stays readable on any photo */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/10" />
      <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_80%_10%,oklch(0.8_0.15_70/0.25),transparent)]" />

      <div className="relative flex h-full flex-col justify-end p-5 sm:p-6">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-white/75 sm:text-base">
            {description}
          </p>
        )}
      </div>
    </div>
  );
};

export default PageNavHeader;

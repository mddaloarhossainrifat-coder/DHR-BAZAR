import React, { useState } from 'react';
import airaAvatarImg from '../../assets/images/aira_assistant_avatar_1797001802012.jpg';

export interface AiraAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<AiraAvatarProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-lg text-[10px]',
  sm: 'h-8 w-8 rounded-xl text-xs',
  md: 'h-10 w-10 rounded-xl text-sm',
  lg: 'h-14 w-14 rounded-2xl text-base',
  xl: 'h-20 w-20 rounded-2xl text-xl',
};

export const AiraAvatar: React.FC<AiraAvatarProps> = ({ size = 'sm', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeCls = SIZE_MAP[size];

  if (imgFailed) {
    return (
      <div
        className={`${sizeCls} bg-[#7A4E2D] text-[#FFFDF8] border border-[#7A4E2D]/30 font-bold flex items-center justify-center shrink-0 shadow-xs select-none ${className}`}
        aria-label="AIRA Avatar"
      >
        আ
      </div>
    );
  }

  return (
    <img
      src={airaAvatarImg}
      alt="আয়রা (AIRA) — DHR Bazar AI Manager"
      onError={() => setImgFailed(true)}
      className={`${sizeCls} object-cover object-top border border-[#7A4E2D]/25 bg-[#F3EBDD] shrink-0 shadow-xs select-none ${className}`}
    />
  );
};

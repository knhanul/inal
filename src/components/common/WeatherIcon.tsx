import React from 'react';
import type { WeatherConditionTheme } from '../../types/domain';

interface WeatherIconProps {
  condition: WeatherConditionTheme;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  label?: string;
}

/** 한 세트로 맞춘 날씨 아이콘: 같은 구름 모양, 같은 선 굵기(2.5), 같은 색 체계. */
const SIZE_CLASSES: Record<NonNullable<WeatherIconProps['size']>, string> = {
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

const CLOUD_PATH =
  'M14 36h20.5a8.5 8.5 0 0 0 1.2-16.9A11 11 0 0 0 14.6 17 9.5 9.5 0 0 0 14 36z';

const Cloud: React.FC<{ y?: number; fill?: string }> = ({ y = 0, fill = '#EEF3FB' }) => (
  <path
    d={CLOUD_PATH}
    transform={`translate(0 ${y})`}
    fill={fill}
    stroke="#8A99B4"
    strokeWidth="2.5"
    strokeLinejoin="round"
  />
);

const Sun: React.FC<{ cx: number; cy: number; r: number; rays?: boolean }> = ({ cx, cy, r, rays = true }) => {
  const lines = [];
  if (rays) {
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i;
      const x1 = cx + Math.cos(a) * (r + 3.5);
      const y1 = cy + Math.sin(a) * (r + 3.5);
      const x2 = cx + Math.cos(a) * (r + 7);
      const y2 = cy + Math.sin(a) * (r + 7);
      lines.push(<line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#F5A524" strokeWidth="2.5" strokeLinecap="round" />);
    }
  }
  return (
    <g>
      {lines}
      <circle cx={cx} cy={cy} r={r} fill="#FFC53D" stroke="#F5A524" strokeWidth="2.5" />
    </g>
  );
};

export const WeatherIcon: React.FC<WeatherIconProps> = ({ condition, size = 'md', className = '', label }) => {
  const cls = `${SIZE_CLASSES[size]} shrink-0 ${className}`;
  const common = { viewBox: '0 0 48 48', fill: 'none', role: 'img' as const, className: cls };

  if (condition === 'rain') {
    return (
      <svg {...common} aria-label={label || '비'}>
        <Cloud y={-6} />
        <path d="M17 36l-2.5 6M25 36l-2.5 6M33 36l-2.5 6" stroke="#026EF8" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (condition === 'snow') {
    return (
      <svg {...common} aria-label={label || '눈'}>
        <Cloud y={-6} />
        {[16, 24, 32].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? 41 : 38})`} stroke="#4A90B8" strokeWidth="2" strokeLinecap="round">
            <line x1="-2.6" y1="0" x2="2.6" y2="0" />
            <line x1="-1.3" y1="-2.25" x2="1.3" y2="2.25" />
            <line x1="-1.3" y1="2.25" x2="1.3" y2="-2.25" />
          </g>
        ))}
      </svg>
    );
  }
  if (condition === 'cloudy') {
    return (
      <svg {...common} aria-label={label || '구름많음·흐림'}>
        <Sun cx={16} cy={15} r={6.5} rays={false} />
        <Cloud y={2} />
      </svg>
    );
  }
  if (condition === 'night') {
    return (
      <svg {...common} aria-label={label || '밤 하늘'}>
        <path
          d="M31 31.5c-7.5 0-13.5-6-13.5-13.5 0-3.6 1.4-6.9 3.7-9.3C13.6 9.6 8 16.1 8 24c0 8.8 7.2 16 16 16 6.9 0 12.8-4.4 15-10.5-2.4 1.3-5.1 2-8 2z"
          fill="#FFE08A"
          stroke="#F5A524"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="35" cy="13" r="1.8" fill="#F5A524" />
        <circle cx="40" cy="20" r="1.3" fill="#F5A524" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-label={label || '맑음'}>
      <Sun cx={24} cy={24} r={9} />
    </svg>
  );
};

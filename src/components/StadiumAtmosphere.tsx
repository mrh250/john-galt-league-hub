import React from 'react';

const EMBERS = [
  { left: '4%', delay: '0s', duration: '11s', size: 5, gold: true },
  { left: '9%', delay: '-3s', duration: '14s', size: 4, gold: false },
  { left: '14%', delay: '-7s', duration: '12s', size: 6, gold: true },
  { left: '19%', delay: '-1s', duration: '15s', size: 4, gold: false },
  { left: '24%', delay: '-9s', duration: '13s', size: 5, gold: true },
  { left: '29%', delay: '-4s', duration: '16s', size: 4, gold: false },
  { left: '34%', delay: '-11s', duration: '11s', size: 6, gold: true },
  { left: '39%', delay: '-2s', duration: '14s', size: 4, gold: false },
  { left: '44%', delay: '-8s', duration: '12s', size: 5, gold: true },
  { left: '49%', delay: '-5s', duration: '15s', size: 4, gold: false },
  { left: '54%', delay: '-10s', duration: '13s', size: 6, gold: true },
  { left: '59%', delay: '-3s', duration: '12s', size: 4, gold: false },
  { left: '64%', delay: '-6s', duration: '14s', size: 5, gold: true },
  { left: '69%', delay: '-12s', duration: '15s', size: 4, gold: false },
  { left: '74%', delay: '-2s', duration: '11s', size: 6, gold: true },
  { left: '79%', delay: '-7s', duration: '13s', size: 4, gold: false },
  { left: '84%', delay: '-4s', duration: '12s', size: 5, gold: true },
  { left: '89%', delay: '-9s', duration: '15s', size: 4, gold: false },
  { left: '94%', delay: '-1s', duration: '11s', size: 6, gold: true },
  { left: '12%', delay: '-13s', duration: '14s', size: 5, gold: true },
  { left: '47%', delay: '-14s', duration: '13s', size: 5, gold: false },
  { left: '77%', delay: '-11s', duration: '14s', size: 5, gold: true },
];

export const StadiumAtmosphere: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="stadium-atmosphere pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* High-visibility sweeping stadium floodlight beams */}
      <div className="floodlight-beam floodlight-beam-left" />
      <div className="floodlight-beam floodlight-beam-right" />

      {/* Bright drifting golden & emerald stadium sparks */}
      {EMBERS.map((e, i) => (
        <span
          key={i}
          className={`stadium-ember ${e.gold ? 'stadium-ember-gold' : 'stadium-ember-emerald'}`}
          style={
            {
              left: e.left,
              width: `${e.size}px`,
              height: `${e.size}px`,
              animationDelay: e.delay,
              animationDuration: e.duration,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

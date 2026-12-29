import React from 'react';

const EMBERS = [
  { left: '6%', delay: '0s', duration: '14s', size: 3, gold: true },
  { left: '14%', delay: '-4s', duration: '18s', size: 2, gold: false },
  { left: '22%', delay: '-9s', duration: '16s', size: 3.5, gold: true },
  { left: '31%', delay: '-2s', duration: '21s', size: 2, gold: false },
  { left: '40%', delay: '-11s', duration: '15s', size: 3, gold: true },
  { left: '49%', delay: '-6s', duration: '19s', size: 2.5, gold: false },
  { left: '58%', delay: '-13s', duration: '17s', size: 3, gold: true },
  { left: '67%', delay: '-3s', duration: '22s', size: 2, gold: false },
  { left: '75%', delay: '-8s', duration: '16s', size: 3.5, gold: true },
  { left: '84%', delay: '-14s', duration: '20s', size: 2, gold: false },
  { left: '92%', delay: '-5s', duration: '15s', size: 3, gold: true },
  { left: '19%', delay: '-16s', duration: '23s', size: 2.5, gold: true },
  { left: '62%', delay: '-1s', duration: '18s', size: 2, gold: false },
  { left: '88%', delay: '-10s', duration: '19s', size: 2.5, gold: true },
];

export const StadiumAtmosphere: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="stadium-atmosphere pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Sweeping stadium floodlight beams */}
      <div className="floodlight-beam floodlight-beam-left" />
      <div className="floodlight-beam floodlight-beam-right" />

      {/* Drifting golden & emerald stadium light motes */}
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

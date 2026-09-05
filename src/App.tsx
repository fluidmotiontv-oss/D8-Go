/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { TemporalMath } from './utils/temporalMath';
import { Clock, Activity, Zap, ShieldAlert, Cpu } from 'lucide-react';
import { TideSynth } from './components/TideSynth';

export default function App() {
  const [d9Time, setD9Time] = useState(() => TemporalMath.getDragon9Time());
  const [isApex, setIsApex] = useState(() => TemporalMath.isApexResetPeriod());
  const [fluidRotation, setFluidRotation] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const currentD9 = TemporalMath.getDragon9Time(now);
      setD9Time(currentD9);
      setIsApex(TemporalMath.isApexResetPeriod(now));
      
      // Rotate an element by the fluid constant over time (1 degree per second * fluid constant)
      setFluidRotation(prev => (prev + (TemporalMath.FLUID_CONSTANT_DEG / 27)) % 360);
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-d9-obsidian text-white font-mono relative overflow-hidden temporal-grid p-6 lg:p-12 flex flex-col items-center">
      
      {/* Background Ambient Glow */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-d9-cyan/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-d9-magenta/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="w-full max-w-7xl flex flex-col md:flex-row justify-between items-center mb-12 z-10 gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-widest text-cyber-glow">DRAGON_9<span className="text-d9-cyan">::</span>FRAMEWORK</h1>
          <p className="text-sm text-gray-400 mt-2 tracking-widest uppercase">Fluid Motion Ecosystem v1.0</p>
        </div>
        <div className={`px-4 py-2 border-cyber flex items-center gap-3 ${isApex ? 'bg-d9-magenta/20 text-d9-magenta' : 'bg-d9-cyan/10 text-d9-cyan'}`}>
          {isApex ? <ShieldAlert size={18} className="animate-pulse" /> : <Activity size={18} />}
          <span className="tracking-widest text-sm font-semibold">
            {isApex ? 'APEX RESET ACTIVE' : 'CYCLE STABLE'}
          </span>
        </div>
      </header>

      {/* Main Theater Grid */}
      <main className="w-full max-w-7xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 z-10">
        
        {/* Temporal Engine Panel */}
        <section className={`glass-theater p-6 flex flex-col md:col-span-1 lg:col-span-2 ${isApex ? 'border-d9-magenta/50' : 'border-d9-cyan/30'}`}>
          <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">
            <Clock className={isApex ? 'text-d9-magenta' : 'text-d9-cyan'} />
            <h2 className="text-xl tracking-wider text-cyber-glow">TEMPORAL ENGINE</h2>
          </div>
          <div className="flex-1 flex flex-col justify-center items-center">
            <div className="text-6xl font-light tracking-tight mb-2 text-cyber-glitch">
              {d9Time.formatted}
            </div>
            <div className="text-xs text-gray-400 tracking-widest uppercase mt-4">
              D9 Standard Time // 54-Min Hour
            </div>
            <div className="mt-8 w-full bg-black/50 h-2 rounded-full overflow-hidden border border-white/5">
              <div 
                className={`h-full transition-all duration-1000 ${isApex ? 'bg-d9-magenta' : 'bg-d9-cyan'}`}
                style={{ width: `${(d9Time.d9Minute / 54) * 100}%` }}
              />
            </div>
            <div className="w-full flex justify-between text-[10px] text-gray-500 mt-2">
              <span>0M</span>
              <span>27M (FLUID)</span>
              <span>54M (APEX)</span>
            </div>
          </div>
        </section>

        {/* 3D Web Theater Placeholder */}
        <section className="glass-panel-cyan p-6 flex flex-col relative overflow-hidden min-h-[300px]">
          <div className="flex items-center gap-3 mb-6 relative z-10">
            <Zap className="text-d9-cyan" />
            <h2 className="text-xl tracking-wider text-cyber-glow">D9 ENIGMA PORTAL</h2>
          </div>
          <div className="flex-1 flex items-center justify-center relative z-10">
            <div 
              className="w-32 h-32 border-2 border-d9-cyan/50 rounded-full flex items-center justify-center relative"
              style={{ transform: `rotate(${fluidRotation}deg)` }}
            >
              <div className="w-24 h-24 border border-d9-magenta/40 rounded-full border-dashed" />
              <div className="absolute w-2 h-2 bg-white rounded-full top-0 shadow-[0_0_10px_#fff]" />
            </div>
          </div>
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgoJPHJlY3Qgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIgZmlsbC1vcGFjaXR5PSIwLjA1Ii8+Cjwvc3ZnPg==')] opacity-50 mix-blend-overlay pointer-events-none" />
          <div className="absolute bottom-4 left-6 text-xs text-d9-cyan tracking-widest">
            AWAITING WEBGL MOUNT...
          </div>
        </section>

        {/* Tide Synth Creation Module - Full Width */}
        <section className="md:col-span-2 lg:col-span-3">
          <TideSynth />
        </section>

        {/* Commercial Engine */}
        <section className="glass-panel p-6 flex flex-col md:col-span-2 lg:col-span-3">
          <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">
            <Cpu className="text-white/70" />
            <h2 className="text-xl tracking-wider">SOVEREIGN COMMERCIAL ENGINE</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white/5 border border-white/10 p-4 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-light text-cyber-glow text-d9-cyan mb-2">90%</div>
              <div className="text-xs tracking-widest uppercase text-gray-400">Creator Vault</div>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-light text-cyber-glow text-d9-magenta mb-2">9%</div>
              <div className="text-xs tracking-widest uppercase text-gray-400">Community Fund</div>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-light text-cyber-glow text-white mb-2">1%</div>
              <div className="text-xs tracking-widest uppercase text-gray-400">Ecosystem Maintenance</div>
            </div>
          </div>
        </section>
        
      </main>
    </div>
  );
}

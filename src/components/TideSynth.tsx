import { useState, useEffect, useRef } from 'react';
import { Play, Square, Volume2, VolumeX, Activity } from 'lucide-react';
import { TemporalMath } from '../utils/temporalMath';

const VOICES = [
  { name: 'Tide', type: 'sine' as OscillatorType, freq: 329.63, color: 'text-d9-cyan', border: 'border-d9-cyan', bgActive: 'bg-d9-cyan shadow-[0_0_10px_#00e5ff]' },
  { name: 'Current', type: 'triangle' as OscillatorType, freq: 220.00, color: 'text-d9-magenta', border: 'border-d9-magenta', bgActive: 'bg-d9-magenta shadow-[0_0_10px_#ff0055]' },
  { name: 'Deep', type: 'square' as OscillatorType, freq: 110.00, color: 'text-white', border: 'border-white', bgActive: 'bg-white shadow-[0_0_10px_#fff]' },
];

export function TideSynth() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [volume, setVolume] = useState(0.5);
  const [currentStep, setCurrentStep] = useState(0);
  const [mutes, setMutes] = useState([false, false, false]);
  const [grid, setGrid] = useState<boolean[][]>(
    Array(3).fill(null).map(() => Array(16).fill(false))
  );
  
  const [d9Time, setD9Time] = useState(() => TemporalMath.getDragon9Time());

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize Web Audio API
  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      masterGainRef.current = audioCtxRef.current.createGain();
      analyserRef.current = audioCtxRef.current.createAnalyser();
      
      masterGainRef.current.connect(analyserRef.current);
      analyserRef.current.connect(audioCtxRef.current.destination);
    }
  };

  // Update volume
  useEffect(() => {
    if (masterGainRef.current) {
      masterGainRef.current.gain.value = volume;
    }
  }, [volume]);

  // Sequencer loop
  useEffect(() => {
    if (!isPlaying) return;
    initAudio();
    
    // Ensure context is running (fixes Safari/Chrome autoplay policy)
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }

    const stepDuration = (60000 / bpm) / 4;
    
    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        const nextStep = (prev + 1) % 16;
        
        // Play scheduled notes for the next step
        if (audioCtxRef.current && masterGainRef.current) {
          const ctx = audioCtxRef.current;
          grid.forEach((row, voiceIdx) => {
            if (row[nextStep] && !mutes[voiceIdx]) {
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              
              osc.type = VOICES[voiceIdx].type;
              osc.frequency.value = VOICES[voiceIdx].freq;
              
              osc.connect(gain);
              gain.connect(masterGainRef.current!);
              
              const now = ctx.currentTime;
              osc.start(now);
              // Plucky envelope
              gain.gain.setValueAtTime(1, now);
              gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
              osc.stop(now + 0.15);
            }
          });
        }
        
        return nextStep;
      });
    }, stepDuration);

    return () => clearInterval(interval);
  }, [isPlaying, bpm, grid, mutes]);

  // Oscilloscope Visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let animationId: number;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      
      // Draw background (with trailing effect)
      ctx.fillStyle = 'rgba(9, 9, 11, 0.3)'; // d9-obsidian
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      if (!analyserRef.current || !isPlaying) {
        // Draw resting line
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.beginPath();
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();
        return;
      }
      
      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyserRef.current.getByteTimeDomainData(dataArray);

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00e5ff'; // d9-cyan
      ctx.beginPath();
      
      const sliceWidth = canvas.width * 1.0 / bufferLength;
      let x = 0;
      
      for(let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = v * canvas.height/2;
        
        if(i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        
        x += sliceWidth;
      }
      
      ctx.lineTo(canvas.width, canvas.height/2);
      ctx.stroke();
    };
    
    draw();
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying]);

  // D9 Clock micro-readout
  useEffect(() => {
    const timer = setInterval(() => {
      setD9Time(TemporalMath.getDragon9Time(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleStep = (voiceIdx: number, stepIdx: number) => {
    setGrid(prev => {
      const newGrid = [...prev];
      newGrid[voiceIdx] = [...newGrid[voiceIdx]];
      newGrid[voiceIdx][stepIdx] = !newGrid[voiceIdx][stepIdx];
      return newGrid;
    });
  };

  const toggleMute = (voiceIdx: number) => {
    setMutes(prev => {
      const newMutes = [...prev];
      newMutes[voiceIdx] = !newMutes[voiceIdx];
      return newMutes;
    });
  };

  return (
    <div className="glass-theater p-6 w-full flex flex-col gap-6 relative">
      <div className="absolute top-0 right-0 p-4 text-xs font-mono text-gray-500 tracking-widest pointer-events-none">
        D9 SYNC: {d9Time.formatted}
      </div>

      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <Activity className="text-d9-cyan" />
          <h2 className="text-xl tracking-wider text-cyber-glow">TIDE SYNTH</h2>
          <span className="text-[10px] uppercase tracking-widest bg-d9-cyan/10 text-d9-cyan px-2 py-1 ml-2">Module Active</span>
        </div>
        
        <div className="flex items-center gap-6">
          <button 
            onClick={() => setIsPlaying(!isPlaying)}
            className={`flex items-center gap-2 px-6 py-2 transition-all ${isPlaying ? 'bg-d9-magenta text-white shadow-[0_0_15px_#ff0055]' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {isPlaying ? <Square size={16} /> : <Play size={16} />}
            <span className="tracking-widest text-sm">{isPlaying ? 'HALT' : 'INITIATE'}</span>
          </button>
          
          <div className="flex flex-col gap-1 w-32">
            <div className="flex justify-between text-xs text-gray-400 tracking-widest">
              <span>BPM</span>
              <span className="text-white">{bpm}</span>
            </div>
            <input 
              type="range" min="60" max="240" value={bpm} 
              onChange={(e) => setBpm(Number(e.target.value))}
              className="accent-d9-cyan h-1 bg-white/10 appearance-none rounded-none"
            />
          </div>

          <div className="flex flex-col gap-1 w-24">
            <div className="flex justify-between text-xs text-gray-400 tracking-widest">
              <span>VOL</span>
              <span className="text-white">{Math.round(volume * 100)}%</span>
            </div>
            <input 
              type="range" min="0" max="1" step="0.01" value={volume} 
              onChange={(e) => setVolume(Number(e.target.value))}
              className="accent-white h-1 bg-white/10 appearance-none rounded-none"
            />
          </div>
        </div>
      </div>

      {/* Canvas Visualizer */}
      <div className="w-full h-24 bg-black/50 border border-white/10 rounded-sm overflow-hidden relative">
        <canvas ref={canvasRef} className="w-full h-full" width={800} height={100} />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgoJPHJlY3Qgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIgZmlsbC1vcGFjaXR5PSIwLjA1Ii8+Cjwvc3ZnPg==')] opacity-30 mix-blend-overlay pointer-events-none" />
      </div>

      {/* Sequencer Grid */}
      <div className="flex flex-col gap-2">
        {grid.map((row, voiceIdx) => (
          <div key={voiceIdx} className="flex items-center gap-4">
            {/* Voice Control */}
            <div className="w-24 flex items-center justify-between">
              <span className={`text-xs tracking-widest uppercase ${VOICES[voiceIdx].color}`}>
                {VOICES[voiceIdx].name}
              </span>
              <button 
                onClick={() => toggleMute(voiceIdx)}
                className={`p-1 hover:bg-white/10 rounded transition-colors ${mutes[voiceIdx] ? 'text-gray-600' : 'text-gray-300'}`}
              >
                {mutes[voiceIdx] ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
            </div>
            
            {/* Steps */}
            <div className="flex-1 grid grid-cols-16 gap-1">
              {row.map((isActive, stepIdx) => {
                const isCurrentStep = isPlaying && currentStep === stepIdx;
                return (
                  <button
                    key={stepIdx}
                    onClick={() => toggleStep(voiceIdx, stepIdx)}
                    className={`
                      h-8 border transition-all duration-75
                      ${stepIdx % 4 === 0 ? 'ml-1' : ''} 
                      ${isActive ? VOICES[voiceIdx].bgActive : 'bg-black/40'}
                      ${isActive ? VOICES[voiceIdx].border : 'border-white/10'}
                      ${isCurrentStep && !isActive ? 'bg-white/10 border-white/30' : ''}
                      ${isCurrentStep && isActive ? 'scale-110 brightness-150' : ''}
                    `}
                    style={{ width: '100%' }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

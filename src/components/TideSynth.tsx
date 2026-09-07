import { useState, useEffect, useRef } from 'react';
import { Play, Square, Volume2, VolumeX, Activity, Waves, BarChart3, Radio } from 'lucide-react';
import { TemporalMath } from '../utils/temporalMath';

const VOICES = [
  { name: 'Tide', type: 'sine' as OscillatorType, freq: 329.63, note: 'E4', color: 'text-d9-cyan', border: 'border-d9-cyan', bgActive: 'bg-d9-cyan shadow-[0_0_10px_#00e5ff]' },
  { name: 'Current', type: 'triangle' as OscillatorType, freq: 220.00, note: 'A3', color: 'text-d9-magenta', border: 'border-d9-magenta', bgActive: 'bg-d9-magenta shadow-[0_0_10px_#ff0055]' },
  { name: 'Deep', type: 'square' as OscillatorType, freq: 110.00, note: 'A2', color: 'text-white', border: 'border-white', bgActive: 'bg-white shadow-[0_0_10px_#fff]' },
];

type VisualizerMode = 'dual' | 'spectrum' | 'waveform';

export function TideSynth() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(120);
  const [volume, setVolume] = useState(0.5);
  const [currentStep, setCurrentStep] = useState(0);
  const [mutes, setMutes] = useState([false, false, false]);
  const [vizMode, setVizMode] = useState<VisualizerMode>('dual');
  const [grid, setGrid] = useState<boolean[][]>(
    Array(3).fill(null).map(() => Array(16).fill(false))
  );
  
  const [d9Time, setD9Time] = useState(() => TemporalMath.getDragon9Time());
  const [telemetry, setTelemetry] = useState({
    peakFreq: 0,
    rmsDb: -90,
    activeVoices: 0
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const peakCapsRef = useRef<number[]>([]);

  // Initialize Web Audio API
  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtxClass();
      masterGainRef.current = audioCtxRef.current.createGain();
      masterGainRef.current.gain.value = volume;

      analyserRef.current = audioCtxRef.current.createAnalyser();
      analyserRef.current.fftSize = 1024;
      analyserRef.current.smoothingTimeConstant = 0.82;
      analyserRef.current.minDecibels = -90;
      analyserRef.current.maxDecibels = -10;
      
      masterGainRef.current.connect(analyserRef.current);
      analyserRef.current.connect(audioCtxRef.current.destination);
    }
  };

  // Preview individual voice
  const previewVoice = (voiceIdx: number) => {
    initAudio();
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    if (audioCtxRef.current && masterGainRef.current) {
      const ctx = audioCtxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = VOICES[voiceIdx].type;
      osc.frequency.value = VOICES[voiceIdx].freq;
      
      osc.connect(gain);
      gain.connect(masterGainRef.current);
      
      const now = ctx.currentTime;
      osc.start(now);
      gain.gain.setValueAtTime(0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.stop(now + 0.25);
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
    
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }

    const stepDuration = (60000 / bpm) / 4;
    
    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        const nextStep = (prev + 1) % 16;
        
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
              gain.gain.setValueAtTime(0.9, now);
              gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
              osc.stop(now + 0.18);
            }
          });
        }
        
        return nextStep;
      });
    }, stepDuration);

    return () => clearInterval(interval);
  }, [isPlaying, bpm, grid, mutes]);

  // Canvas Frequency Analyzer & Waveform Oscilloscope
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    let animationId: number;
    let frameCount = 0;

    const draw = () => {
      animationId = requestAnimationFrame(draw);
      frameCount++;

      // Sync canvas dimensions with device pixel ratio
      const container = containerRef.current;
      const width = container ? container.clientWidth : 800;
      const height = container ? container.clientHeight : 160;
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Cyberpunk phosphorescence background trailing
      ctx.fillStyle = 'rgba(9, 9, 11, 0.35)';
      ctx.fillRect(0, 0, width, height);

      // Grid guidelines
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';

      // Horizontal decibel gridlines
      [0.25, 0.5, 0.75].forEach(ratio => {
        ctx.beginPath();
        ctx.moveTo(0, height * ratio);
        ctx.lineTo(width, height * ratio);
        ctx.stroke();
      });

      // Frequency zone markers
      const freqMarkers = [
        { label: '60Hz', ratio: 0.1 },
        { label: '250Hz', ratio: 0.28 },
        { label: '1kHz', ratio: 0.52 },
        { label: '4kHz', ratio: 0.75 },
        { label: '16kHz', ratio: 0.95 },
      ];
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.font = '9px monospace';
      freqMarkers.forEach(marker => {
        const x = width * marker.ratio;
        ctx.beginPath();
        ctx.setLineDash([2, 4]);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height - 12);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText(marker.label, x - 12, height - 4);
      });

      const analyser = analyserRef.current;
      if (!analyser || (!isPlaying && telemetry.activeVoices === 0)) {
        // Idle resting baseline
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.stroke();

        ctx.restore();
        return;
      }

      const bufferLength = analyser.frequencyBinCount;
      const freqData = new Uint8Array(bufferLength);
      const timeData = new Uint8Array(bufferLength);

      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      // Compute Peak Frequency & RMS for telemetry HUD every 6 frames
      if (frameCount % 6 === 0) {
        let maxVal = -1;
        let maxBin = 0;
        let sumSq = 0;
        for (let i = 0; i < bufferLength; i++) {
          if (freqData[i] > maxVal) {
            maxVal = freqData[i];
            maxBin = i;
          }
          const norm = (timeData[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const sampleRate = audioCtxRef.current?.sampleRate || 48000;
        const peak = maxVal > 20 ? Math.round(maxBin * (sampleRate / analyser.fftSize)) : 0;
        const rms = Math.sqrt(sumSq / bufferLength);
        const db = rms > 0 ? Math.max(-90, Math.round(20 * Math.log10(rms))) : -90;

        setTelemetry({
          peakFreq: peak,
          rmsDb: db,
          activeVoices: grid.filter((_, idx) => !mutes[idx] && grid[idx][currentStep]).length
        });
      }

      // 1. FREQUENCY SPECTRUM ANALYZER BARS
      if (vizMode === 'dual' || vizMode === 'spectrum') {
        const barCount = 48;
        const barGap = 3;
        const totalGap = barGap * (barCount - 1);
        const barWidth = Math.max(2, (width - totalGap) / barCount);

        if (peakCapsRef.current.length !== barCount) {
          peakCapsRef.current = new Array(barCount).fill(0);
        }

        for (let i = 0; i < barCount; i++) {
          // Logarithmic bin mapping for musical low-end resolution
          const logIndex = Math.floor(Math.pow(bufferLength, i / barCount));
          const binIndex = Math.min(bufferLength - 1, Math.max(0, logIndex));
          const value = freqData[binIndex] || 0;
          const barHeight = (value / 255) * (height - 18);

          const x = i * (barWidth + barGap);
          const y = height - barHeight - 14;

          // Gradient color transition: Cyan -> Magenta -> White
          const grad = ctx.createLinearGradient(0, height, 0, y);
          grad.addColorStop(0, 'rgba(0, 229, 255, 0.2)');
          grad.addColorStop(0.6, 'rgba(0, 229, 255, 0.7)');
          grad.addColorStop(1, 'rgba(255, 0, 85, 0.95)');

          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barWidth, barHeight);

          // Peak hold cap with gravity decay
          if (y < peakCapsRef.current[i]) {
            peakCapsRef.current[i] = y;
          } else {
            peakCapsRef.current[i] = Math.min(height - 14, peakCapsRef.current[i] + 1.2);
          }

          // Render peak cap
          if (peakCapsRef.current[i] < height - 16) {
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 6;
            ctx.fillRect(x, peakCapsRef.current[i], barWidth, 2);
            ctx.shadowBlur = 0;
          }
        }
      }

      // 2. REAL-TIME WAVEFORM OSCILLATIONS
      if (vizMode === 'dual' || vizMode === 'waveform') {
        ctx.lineWidth = vizMode === 'waveform' ? 2.5 : 2;
        ctx.strokeStyle = '#00e5ff';
        ctx.shadowColor = 'rgba(0, 229, 255, 0.8)';
        ctx.shadowBlur = 8;
        ctx.beginPath();

        const sliceWidth = width / bufferLength;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
          const v = timeData[i] / 128.0;
          const y = (v * (height - 20)) / 2;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }

        ctx.lineTo(width, (height - 20) / 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Second subtle magenta harmonic echo line for spatial cyberpunk depth
        if (vizMode === 'waveform') {
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(255, 0, 85, 0.6)';
          ctx.beginPath();
          x = 0;
          for (let i = 0; i < bufferLength; i++) {
            const v = (timeData[(i + 4) % bufferLength] / 128.0);
            const y = (v * (height - 20)) / 2 + 3;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += sliceWidth;
          }
          ctx.stroke();
        }
      }

      ctx.restore();
    };
    
    draw();
    return () => cancelAnimationFrame(animationId);
  }, [isPlaying, vizMode, telemetry.activeVoices, currentStep]);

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
          <span className="text-[10px] uppercase tracking-widest bg-d9-cyan/10 text-d9-cyan px-2 py-1 ml-2 border border-d9-cyan/30">
            Oscillator Mesh
          </span>
        </div>
        
        <div className="flex flex-wrap items-center gap-6">
          <button 
            onClick={() => setIsPlaying(!isPlaying)}
            className={`flex items-center gap-2 px-6 py-2 transition-all ${isPlaying ? 'bg-d9-magenta text-white shadow-[0_0_15px_#ff0055]' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {isPlaying ? <Square size={16} /> : <Play size={16} />}
            <span className="tracking-widest text-sm">{isPlaying ? 'HALT' : 'INITIATE'}</span>
          </button>
          
          <div className="flex flex-col gap-1 w-28">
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

      {/* Frequency Analyzer & Waveform Visualizer Canvas */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between text-xs text-gray-400 tracking-wider">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-d9-cyan">
              <Radio size={14} className="animate-pulse" />
              <span className="font-semibold">REAL-TIME TRANSCIEVER</span>
            </div>
            <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] text-gray-400">
              <span>DOMINANT: <strong className="text-white">{telemetry.peakFreq > 0 ? `${telemetry.peakFreq} Hz` : '--'}</strong></span>
              <span>RMS: <strong className="text-white">{telemetry.rmsDb > -90 ? `${telemetry.rmsDb} dB` : '--'}</strong></span>
              <span>FFT: <strong className="text-d9-cyan">1024 BINS</strong></span>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center bg-black/50 border border-white/10 p-0.5 text-[10px]">
            <button
              onClick={() => setVizMode('dual')}
              className={`px-2.5 py-1 flex items-center gap-1 uppercase tracking-wider transition-colors ${vizMode === 'dual' ? 'bg-d9-cyan text-black font-bold' : 'text-gray-400 hover:text-white'}`}
            >
              <Activity size={12} /> Dual
            </button>
            <button
              onClick={() => setVizMode('spectrum')}
              className={`px-2.5 py-1 flex items-center gap-1 uppercase tracking-wider transition-colors ${vizMode === 'spectrum' ? 'bg-d9-cyan text-black font-bold' : 'text-gray-400 hover:text-white'}`}
            >
              <BarChart3 size={12} /> Spectrum
            </button>
            <button
              onClick={() => setVizMode('waveform')}
              className={`px-2.5 py-1 flex items-center gap-1 uppercase tracking-wider transition-colors ${vizMode === 'waveform' ? 'bg-d9-cyan text-black font-bold' : 'text-gray-400 hover:text-white'}`}
            >
              <Waves size={12} /> Waveform
            </button>
          </div>
        </div>

        <div 
          ref={containerRef} 
          className="w-full h-36 bg-black/60 border border-white/10 rounded-sm overflow-hidden relative shadow-[inset_0_0_20px_rgba(0,0,0,0.8)]"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgoJPHJlY3Qgd2lkdGg9IjQiIGhlaWdodD0iNCIgZmlsbD0iI2ZmZiIgZmlsbC1vcGFjaXR5PSIwLjA0Ii8+Cjwvc3ZnPg==')] opacity-40 mix-blend-overlay pointer-events-none" />
        </div>
      </div>

      {/* Sequencer Grid */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] text-gray-500 tracking-widest uppercase mb-1">
          <span>Voice Bank (Click name to test tone)</span>
          <span>16-Step Spatial Matrix</span>
        </div>

        {grid.map((row, voiceIdx) => (
          <div key={voiceIdx} className="flex items-center gap-4">
            {/* Voice Control with Test Click */}
            <div className="w-32 flex items-center justify-between bg-black/30 border border-white/5 px-2.5 py-1.5">
              <button 
                onClick={() => previewVoice(voiceIdx)}
                title="Test Voice Tone"
                className={`text-xs tracking-widest uppercase text-left flex flex-col hover:opacity-80 transition-opacity ${VOICES[voiceIdx].color}`}
              >
                <span className="font-bold">{VOICES[voiceIdx].name}</span>
                <span className="text-[9px] text-gray-500 font-normal">{VOICES[voiceIdx].note} ({VOICES[voiceIdx].freq}Hz)</span>
              </button>
              <button 
                onClick={() => toggleMute(voiceIdx)}
                title={mutes[voiceIdx] ? 'Unmute' : 'Mute'}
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
                      h-9 border transition-all duration-75
                      ${stepIdx % 4 === 0 ? 'ml-1' : ''} 
                      ${isActive ? VOICES[voiceIdx].bgActive : 'bg-black/40'}
                      ${isActive ? VOICES[voiceIdx].border : 'border-white/10'}
                      ${isCurrentStep && !isActive ? 'bg-white/15 border-white/40' : ''}
                      ${isCurrentStep && isActive ? 'scale-105 brightness-150 ring-1 ring-white' : ''}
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


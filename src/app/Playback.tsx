import { ChevronsLeft, ChevronDown, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'

export function Playback({ cursor, total, playing, speed, onSeek, onSpeed, onToggle, onReplay }: {
  cursor: number; total: number; playing: boolean; speed: number
  onSeek: (cursor: number) => void; onSpeed: (speed: number) => void; onToggle: () => void; onReplay: () => void
}) {
  return <section className="panel transport" aria-label="Trace playback">
    <div className="transport-group">
      <button type="button" className="icon-button" aria-label="Reset playback" title="Reset playback" disabled={cursor === 0 && !playing} onClick={() => onSeek(0)}><ChevronsLeft size={15}/></button>
      <button type="button" className="icon-button" aria-label="Previous step" title="Previous step" disabled={cursor === 0} onClick={() => onSeek(cursor - 1)}><ChevronLeft size={15}/></button>
      <button type="button" className="icon-button play" title={playing ? 'Pause' : 'Play'} aria-label={playing ? 'Pause' : 'Play'} disabled={!total} onClick={onToggle}>
        {playing ? <Pause size={14}/> : <Play size={14}/>}
      </button>
      <button type="button" className="icon-button" aria-label="Next step" title="Next step" disabled={cursor === total} onClick={() => onSeek(cursor + 1)}><ChevronRight size={15}/></button>
      <button type="button" className="icon-button" aria-label="Replay" title="Replay from the start" disabled={!total} onClick={onReplay}><RotateCcw size={13}/></button>
    </div>
    <strong aria-label="Current trace step" data-testid="step-counter">STEP {cursor} / {total}</strong>
    <input className="seek" type="range" aria-label="Seek trace" min="0" max={total || 1} value={cursor} disabled={!total}
      onChange={event => onSeek(Number(event.target.value))}/>
    <label className="select-wrap">
      <select aria-label="Playback speed" value={speed} onChange={event => onSpeed(Number(event.target.value))}>
        <option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
      </select>
      <ChevronDown className="chevron" size={12}/>
    </label>
  </section>
}

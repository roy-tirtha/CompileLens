import { useState, type ReactNode } from 'react'
import { Layers3, Minus, Plus, ScanLine } from 'lucide-react'
import { Floor } from './Iso'

export function SceneFrame({ title, toolbar, children }: { title: string; toolbar?: ReactNode; children: ReactNode }) {
  const [zoom, setZoom] = useState(1)
  const width = 760 / zoom
  const height = 470 / zoom
  return <section className="panel visual-panel" aria-label="Visualization">
    <div className="panel-head">
      <h2 className="panel-title"><Layers3 size={15}/> Phase visualizer</h2>
      <span className="panel-tag">ISOMETRIC VIEW</span>
    </div>
    {toolbar}
    <div className="scene-wrapper">
      <div className="scene-tools" aria-label="Scene zoom controls">
        <button type="button" className="icon-button" title="Zoom out" aria-label="Zoom out" onClick={() => setZoom(Math.max(1, zoom - .2))} disabled={zoom <= 1}><Minus size={13}/></button>
        <button type="button" className="icon-button" title="Zoom in" aria-label="Zoom in" onClick={() => setZoom(Math.min(1.8, zoom + .2))} disabled={zoom >= 1.79}><Plus size={13}/></button>
        <button type="button" className="icon-button" title="Reset view" aria-label="Reset view" onClick={() => setZoom(1)}><ScanLine size={13}/></button>
      </div>
      <svg className="scene-svg" viewBox={`${(760 - width) / 2} ${(470 - height) / 2} ${width} ${height}`} role="group" aria-label={title}>
        <title>{title}</title>
        <Floor/>
        {children}
      </svg>
    </div>
    <div className="scene-legend" aria-label="Visualization legend">
      <span className="legend-item"><i className="sage"/> Active / Output</span>
      <span className="legend-item"><i className="ochre"/> Tokens &amp; IR</span>
      <span className="legend-item"><i className="lavender"/> Syntax</span>
      <span className="legend-item"><i className="teal"/> Analysis</span>
      <span className="legend-item"><i className="blue"/> Bytecode &amp; VM</span>
      <span className="legend-item"><i className="error"/> Halted</span>
    </div>
  </section>
}

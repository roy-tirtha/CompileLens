import { useEffect, useState } from 'react'
import { BookOpen, ListTree } from 'lucide-react'
import { examples } from './examples'
import { phases, phaseOrder } from './phases'
import { EditorPanel, Header, readSource, saveSource, WorkspaceHeading } from './Shell'
import { Pipeline } from '../visualizer/Pipeline'
import { SceneFrame } from '../visualizer/SceneFrame'

export function App() {
  const [source, setSource] = useState(readSource)
  const example = examples.find(program => program.source === source)?.id ?? 'custom'
  useEffect(() => saveSource(source), [source])

  return <>
    <Header example={example} onExample={id => {
      const program = examples.find(item => item.id === id)
      if (program) setSource(program.source)
    }}/>
    <main className="workspace">
      <WorkspaceHeading status="Editor ready" tone="pending"/>
      <div className="workbench">
        <EditorPanel source={source} onChange={setSource}/>
        <SceneFrame title="Compiler pipeline map">
          <Pipeline active={0} labels={{ overview: 'main.c' }}/>
        </SceneFrame>
        <aside className="panel inspector">
          <div className="panel-head"><h2 className="panel-title"><BookOpen size={15}/> Step inspector</h2></div>
          <div className="inspector-body">
            <div><h2>{phases.overview.title}</h2><p>{phases.overview.detail}</p></div>
            <div className="inspector-section">
              <h3>Compiler stages</h3>
              <ol className="phase-list">{phaseOrder.slice(1).map(phase => <li key={phase}><ListTree size={13}/>{phases[phase].title}</li>)}</ol>
            </div>
          </div>
        </aside>
      </div>
    </main>
  </>
}

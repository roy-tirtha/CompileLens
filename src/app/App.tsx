import { useEffect, useState } from 'react'
import { Braces, Bug, Play } from 'lucide-react'
import { compile } from '../compiler'
import { compilePhases, type Compilation, type CompilePhase, type Phase } from '../compiler/model'
import { execute, type Execution } from '../compiler/vm'
import { CompileScene } from '../visualizer/CompileScenes'
import { Pipeline } from '../visualizer/Pipeline'
import { SceneFrame } from '../visualizer/SceneFrame'
import { VmScene } from '../visualizer/VmScene'
import { examples } from './examples'
import { Inspector } from './Inspector'
import { Output, type OutputTab } from './Output'
import { phases, phaseOrder } from './phases'
import { Playback } from './Playback'
import { EditorPanel, Header, readSource, saveSource, WorkspaceHeading } from './Shell'

const eventTabs: Partial<Record<Phase, OutputTab>> = { ir: 'ir', optimize: 'optimized', codegen: 'bytecode', execution: 'console' }
const firstPhase = (result: Compilation): 'overview' | CompilePhase => result.diagnostics[0]?.phase ?? 'overview'

export function App() {
  const [source, setSource] = useState(readSource)
  const [compilation, setCompilation] = useState<Compilation | undefined>(() => compile(source))
  const [execution, setExecution] = useState<Execution>()
  const [phase, setPhase] = useState<Phase>(() => compilation ? firstPhase(compilation) : 'overview')
  const [positions, setPositions] = useState<Partial<Record<Phase, number>>>(() => compilation?.diagnostics[0]
    ? { [compilation.diagnostics[0].phase]: compilation.trace[compilation.diagnostics[0].phase].length }
    : {})
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [output, setOutput] = useState<OutputTab>('diagnostics')
  const [selectedBinaryKey, setSelectedBinaryKey] = useState<string>()
  const example = examples.find(program => program.source === source)?.id ?? 'custom'

  const overview = phaseOrder.filter(item => item === 'overview'
    || (item === 'execution' ? execution !== undefined : compilation?.trace[item].length))
  const trace = phase === 'execution' ? execution?.events ?? [] : phase === 'overview' ? [] : compilation?.trace[phase] ?? []
  const total = phase === 'overview' ? overview.length - 1 : trace.length
  const cursor = Math.min(positions[phase] ?? 0, total)
  const event = trace[cursor - 1]
  const overviewPhase = phase === 'overview' ? overview[cursor] : 'overview'
  const inPlayback = playing && cursor < total
  const execEvent = execution?.events[(positions.execution ?? 0) - 1]
  const vm = execEvent?.kind === 'instruction' ? execEvent.after : execEvent?.kind === 'diagnostic' ? execution?.final : execution?.initial
  const failure = compilation?.diagnostics[0]
  const runtimeFailure = vm?.diagnostic
  const status = failure || runtimeFailure ? (failure ? 'Compilation stopped' : 'Runtime error')
    : vm?.status === 'returned' ? `Returned ${vm.returnValue}` : compilation ? 'Compiled' : 'Ready to compile'
  const activeSource = event?.kind === 'rule' ? event.token.span : event?.span ?? failure?.span
  const symbols = compilation?.symbols?.entries ?? []
  const selectedSlot = selectedBinaryKey?.startsWith('slot:') ? Number(selectedBinaryKey.slice(5)) : undefined

  useEffect(() => saveSource(source), [source])

  useEffect(() => {
    if (!inPlayback) return
    const handle = window.setTimeout(() => {
      setSelectedBinaryKey(undefined)
      setPositions(values => ({ ...values, [phase]: cursor + 1 }))
    }, (phase === 'overview' ? 1100 : phase === 'execution' ? 700 : 520) / speed)
    return () => window.clearTimeout(handle)
  }, [inPlayback, cursor, phase, speed])

  function changeSource(next: string) {
    if (next === source) return
    setSource(next)
    setPlaying(false)
    setCompilation(undefined)
    setExecution(undefined)
    setPhase('overview')
    setPositions({})
    setSelectedBinaryKey(undefined)
    setOutput('diagnostics')
  }

  function useCompilation(result: Compilation) {
    const next = firstPhase(result)
    setCompilation(result)
    setExecution(undefined)
    setPlaying(false)
    setPhase(next)
    setPositions(next === 'overview' ? {} : { [next]: result.trace[next].length })
    setSelectedBinaryKey(undefined)
    setOutput('diagnostics')
  }

  function compileSource() {
    useCompilation(compile(source))
  }

  function startExecution(runToEnd: boolean) {
    const result = compilation ?? compile(source)
    if (result.diagnostics.length || !result.bytecode.length) {
      useCompilation(result)
      return
    }
    setCompilation(result)
    const capture = execution ?? execute(result.bytecode)
    setExecution(capture)
    setPositions(existing => ({ ...existing, execution: runToEnd ? capture.events.length : 0 }))
    setPhase('execution')
    setPlaying(false)
    setSelectedBinaryKey(undefined)
    setOutput('console')
  }

  function canSelect(item: Phase) {
    if (item === 'overview') return true
    if (item === 'execution') return Boolean(compilation?.bytecode.length)
    return Boolean(compilation?.trace[item].length)
  }

  function select(item: Phase) {
    if (!canSelect(item)) return
    if (item === 'execution' && !execution) {
      startExecution(false)
      return
    }
    setPhase(item)
    setPlaying(false)
    setSelectedBinaryKey(undefined)
    setOutput(eventTabs[item] ?? 'diagnostics')
  }

  function seek(position: number) {
    setPlaying(false)
    setSelectedBinaryKey(undefined)
    setPositions(existing => ({ ...existing, [phase]: Math.max(0, Math.min(total, position)) }))
  }

  function replay() {
    setSelectedBinaryKey(undefined)
    setPositions(existing => ({ ...existing, [phase]: 0 }))
    setPlaying(true)
  }

  function togglePlayback() {
    if (cursor === total) replay()
    else setPlaying(!inPlayback)
  }

  const visibleCompleted = new Set(phase === 'overview'
    ? compilePhases.filter(item => phaseOrder.indexOf(item) <= phaseOrder.indexOf(overviewPhase) && compilation?.completed.includes(item))
    : [])
  const labels: Partial<Record<Phase, string>> = { overview: 'main.c' }
  if (compilation) {
    if (visibleCompleted.has('lex')) labels.lex = `${compilation.tokens.length - 1} tokens`
    if (visibleCompleted.has('parse')) labels.parse = `${compilation.trace.parse.filter(item => item.kind === 'node').length} nodes`
    if (visibleCompleted.has('semantic')) labels.semantic = `${symbols.length} bindings`
    if (visibleCompleted.has('ir')) labels.ir = `${compilation.ir.length} IR ops`
    if (visibleCompleted.has('optimize')) labels.optimize = `${compilation.trace.optimize.filter(item => item.kind === 'rewrite' && item.before !== item.after).length} rewrites`
    if (visibleCompleted.has('codegen')) labels.codegen = `${compilation.bytecode.length} ops`
    if (overviewPhase === 'execution' && execution) labels.execution = `${execution.events.length} recorded steps`
  }

  return <>
    <Header example={example} onExample={id => {
      const program = examples.find(item => item.id === id)
      if (program) changeSource(program.source)
    }}>
      <button className="button" type="button" onClick={compileSource} title="Compile (Ctrl/⌘ + Enter)"><Braces size={15}/> Compile</button>
      <button className="button" type="button" onClick={() => startExecution(false)}><Bug size={15}/> Debug</button>
      <button className="button primary" type="button" onClick={() => startExecution(true)}><Play size={14} fill="currentColor"/> Run</button>
    </Header>
    <main className="workspace">
      <WorkspaceHeading status={status} tone={failure || runtimeFailure ? 'error' : compilation ? undefined : 'pending'}/>
      <div className="workbench">
        <EditorPanel source={source} onChange={changeSource} onCompile={compileSource} active={activeSource}
          diagnostics={runtimeFailure ? [runtimeFailure] : compilation?.diagnostics}/>
        <SceneFrame title={phases[phase].title} toolbar={<nav className="phase-tabs" aria-label="Compiler phases">
          {phaseOrder.map(item => {
            const failed = failure?.phase === item || (item === 'execution' && Boolean(runtimeFailure))
            return <button key={item} type="button"
              className={`phase-tab ${phase === item ? 'active' : ''} ${failed ? 'failed' : ''}`}
              aria-pressed={phase === item} onClick={() => select(item)} disabled={!canSelect(item)}>
              {phases[item].tab}
            </button>
          })}
        </nav>}>
          {phase === 'overview' ? <Pipeline active={phaseOrder.indexOf(overviewPhase)} labels={labels}
            select={select} available={canSelect} playing={inPlayback} speed={speed} failure={failure?.phase}/>
            : phase === 'execution' ? vm && <VmScene state={vm} step={event?.kind === 'instruction' ? event : undefined}
              instruction={vm.status === 'returned' ? undefined : compilation?.bytecode[vm.pc]} symbols={symbols} playing={inPlayback} speed={speed}
              selectedSlot={selectedSlot} onSelectSlot={slot => setSelectedBinaryKey(`slot:${slot}`)}/>
              : <CompileScene phase={phase} history={trace.slice(0, cursor)} playing={inPlayback} speed={speed}/>}
        </SceneFrame>
        <Inspector phase={phase} compilation={compilation} event={event} vm={vm} overviewPhase={overviewPhase}
          canSelect={canSelect} select={select} selectedBinaryKey={selectedBinaryKey} onSelectBinaryKey={setSelectedBinaryKey}/>
        <Playback cursor={cursor} total={total} playing={inPlayback} speed={speed} onSeek={seek} onSpeed={setSpeed} onToggle={togglePlayback} onReplay={replay}/>
      </div>
      <Output tab={output} onSelect={setOutput} compilation={compilation} event={event} vm={vm}/>
      <footer className="workspace-footer"><span>Browser-local compiler and stack VM</span>
        <a href="https://github.com/roy-tirtha/CompileLens#tiny-c-language">Tiny C grammar</a></footer>
    </main>
  </>
}

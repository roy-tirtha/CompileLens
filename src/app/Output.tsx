import { Terminal } from 'lucide-react'
import { guideForDiagnostic } from './explanations'
import { compilePhases, type Compilation, type TraceEvent, type VmState } from '../compiler/model'
import { formatBytecode, formatIr } from '../compiler/ir'

const labels = { diagnostics: 'Diagnostics', ir: 'Original IR', optimized: 'Optimized IR', bytecode: 'Bytecode', console: 'Console' }
export type OutputTab = keyof typeof labels
const tabs = Object.keys(labels) as OutputTab[]

export function Output({ tab, onSelect, compilation, event, vm }: {
  tab: OutputTab; onSelect: (tab: OutputTab) => void; compilation?: Compilation; event?: TraceEvent; vm?: VmState
}) {
  const diagnostic = compilation?.diagnostics[0] ?? vm?.diagnostic
  const guide = diagnostic ? guideForDiagnostic(diagnostic) : undefined
  const executingPc = event?.kind === 'instruction' ? event.before.pc : undefined
  const irId = event?.kind === 'emit' ? event.instruction.id
    : event?.kind === 'rewrite' ? event.before.id : event?.kind === 'translate' ? event.ir.id : undefined

  return <section className="panel output-panel" aria-label="Compiler output">
    <div className="panel-head">
      <h2 className="panel-title"><Terminal size={15}/> Output</h2>
      <div className="output-tabs" aria-label="Output view">
        {tabs.map(item => <button key={item} type="button" aria-pressed={tab === item} className={tab === item ? 'selected' : ''} onClick={() => onSelect(item)}>{labels[item]}</button>)}
      </div>
    </div>
    <div className="output-body" data-testid="output-body">
      {tab === 'diagnostics' && (diagnostic
        ? <div className="diagnostic-block">
          <div className="danger">{diagnostic.phase} · {diagnostic.span.start.line}:{diagnostic.span.start.column} · {diagnostic.message}</div>
          {guide && <div className="diagnostic-hint">{guide.summary} Tip: {guide.suggestion}</div>}
        </div>
        : compilation ? <div>Compilation successful · {compilation.completed.length}/{compilePhases.length} phases · {compilation.bytecode.length} VM instructions</div>
          : <div>Compile the current source to see diagnostics.</div>)}
      {tab === 'console' && <>
        {vm?.output.map((value, index) => <div key={index}>{value}</div>)}
        {vm?.status === 'returned' && <div className="console-status">Return value: {vm.returnValue}</div>}
        {vm?.diagnostic && <div className="diagnostic-block">
          <div className="danger">{vm.diagnostic.message}</div>
          <div className="diagnostic-hint">{guideForDiagnostic(vm.diagnostic).suggestion}</div>
        </div>}
        {(!vm || (!vm.output.length && (vm.status === 'ready' || vm.status === 'running'))) && <div>No program output yet.</div>}
      </>}
      {(tab === 'ir' || tab === 'optimized') && (
        compilation?.[tab].length ? compilation[tab].map(line => <div key={line.id} className={line.id === irId ? 'current' : ''}>
          {String(line.id).padStart(3, '0')}  {formatIr(line)}
        </div>) : <div>No intermediate code available.</div>
      )}
      {tab === 'bytecode' && (
        compilation?.bytecode.length ? compilation.bytecode.map((instruction, pc) => <div key={pc}
          className={pc === executingPc || (event?.kind === 'translate' && instruction.irId === event.ir.id) ? 'current' : ''}>
          {String(pc).padStart(3, '0')}  {formatBytecode(instruction)}
        </div>) : <div>No bytecode available.</div>
      )}
    </div>
  </section>
}

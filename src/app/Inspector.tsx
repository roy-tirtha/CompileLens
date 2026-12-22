import { BookOpen, Circle, CircleCheck, CircleX } from 'lucide-react'
import { phases, phaseOrder } from './phases'
import { formatBytecode, formatIr } from '../compiler/ir'
import type { Compilation, CompilePhase, Phase, TraceEvent, VmState } from '../compiler/model'
import { slotName } from '../visualizer/VmScene'

function eventDetails(event: TraceEvent): [string, string][] {
  switch (event.kind) {
    case 'scan': return [['Characters', JSON.stringify(event.text.slice(0, 100))]]
    case 'token': return [['Kind', event.token.kind], ['Lexeme', event.token.lexeme || 'EOF'], ['Token ID', String(event.token.id)]]
    case 'rule': return [['Rule', event.rule], ['Action', event.action], ['Token', event.token.lexeme || 'EOF']]
    case 'node': return [['AST node', event.node.kind], ['Node ID', String(event.node.id)]]
    case 'scope': return [['Scope', String(event.scope.id)], ['Parent scope', String(event.scope.parentId ?? '—')], ['Depth', String(event.scope.depth)]]
    case 'declare':
    case 'lookup':
      return [['Identifier', event.name], ['Scope', String(event.scopeId)], ['Resolved slot', String(event.symbol?.id ?? '—')],
        ...(event.kind === 'lookup' ? [['Initialized', event.initialized ? 'Yes' : 'No'] as [string, string]] : [])]
    case 'emit': return [['IR ID', String(event.instruction.id)], ['Instruction', formatIr(event.instruction)]]
    case 'rewrite': return [['Original', formatIr(event.before)], ['Optimized', formatIr(event.after)]]
    case 'translate':
      return [['IR', formatIr(event.ir)], ['Address', String(event.address)], ['Bytecode', event.instructions.map(formatBytecode).join(' · ') || 'Label only']]
    case 'instruction':
      return [['Executed', formatBytecode(event.instruction)], ['Previous PC', String(event.before.pc)], ['Next PC', String(event.after.pc)],
        ...(event.branch ? [['Branch', event.branch.taken ? 'Taken' : 'Fallthrough'] as [string, string]] : [])]
    case 'diagnostic': return []
  }
}

function Fields({ rows }: { rows: [string, string][] }) {
  return <dl>{rows.map(([key, value]) => <div className="inspector-field" key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
}

export function Inspector({ phase, compilation, event, vm, overviewPhase, canSelect, select }: {
  phase: Phase; compilation?: Compilation; event?: TraceEvent; vm?: VmState; overviewPhase: Phase
  canSelect: (phase: Phase) => boolean; select: (phase: Phase) => void
}) {
  const detail = phases[phase === 'overview' ? overviewPhase : phase]
  const failure = compilation?.diagnostics[0]
  const memory = vm && Object.entries(vm.memory).sort(([a], [b]) => Number(b) - Number(a))
  const fields = event ? eventDetails(event) : []
  return <aside className="panel inspector">
    <div className="panel-head"><h2 className="panel-title"><BookOpen size={15}/> Step inspector</h2></div>
    <div className="inspector-body" role="region" aria-label="Step details" tabIndex={0}>
      <div>
        <div className="overline">{phase === 'overview' ? 'Pipeline overview' : phases[phase].tab}</div>
        <h2>{detail.title}</h2>
        <p>{detail.detail}</p>
        {event && <div className="inspector-section">
          <h3>Current event</h3>
          {event.kind === 'diagnostic' ? <div className="callout">{event.detail}</div> : <p className="event-detail">{event.detail}</p>}
          <Fields rows={ [['Source', `Ln ${event.span.start.line} · Col ${event.span.start.column}`], ...fields] } />
        </div>}
      </div>
      {phase === 'overview' && <div className="inspector-section">
        <h3>Compiler stages</h3>
        <ol className="phase-list">{phaseOrder.slice(1).map(item => {
          const done = compilation?.completed.includes(item as CompilePhase)
          const failed = failure?.phase === item
          const Icon = failed ? CircleX : done ? CircleCheck : Circle
          return <li key={item}>
            <button disabled={!canSelect(item)} onClick={() => select(item)} className={`stage-item ${item === overviewPhase ? 'current' : ''}`}>
              <Icon size={13}/><span>{phases[item].title}</span>
            </button>
          </li>
        })}</ol>
      </div>}
      {phase === 'execution' && vm && <div className="inspector-section">
        <h3>Virtual machine</h3>
        <Fields rows={[
          ['Status', vm.status], ['PC', String(vm.pc)],
          ['Operand stack', vm.stack.length ? vm.stack.join(', ') : 'Empty'],
          ['Console lines', String(vm.output.length)], ['Return value', String(vm.returnValue ?? '—')],
        ]}/>
        {memory && memory.length > 0 && <div className="memory-list">
          <h3>Allocated slots</h3>
          <Fields rows={memory.map(([slot, value]) => [`${slotName(Number(slot), compilation?.symbols?.entries ?? [])} [${slot}]`, value === null ? 'unset' : String(value)])}/>
        </div>}
      </div>}
    </div>
  </aside>
}

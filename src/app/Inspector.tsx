import { AlertTriangle, Binary, BookOpen, Circle, CircleCheck, CircleX, Lightbulb } from 'lucide-react'
import { formatBinary32 } from './binary'
import { collectBinaryTargets, explainEvent, guideForDiagnostic } from './explanations'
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

export function Inspector({ phase, compilation, event, vm, overviewPhase, canSelect, select, selectedBinaryKey, onSelectBinaryKey }: {
  phase: Phase; compilation?: Compilation; event?: TraceEvent; vm?: VmState; overviewPhase: Phase
  canSelect: (phase: Phase) => boolean; select: (phase: Phase) => void
  selectedBinaryKey?: string; onSelectBinaryKey?: (key: string) => void
}) {
  const symbols = compilation?.symbols?.entries ?? []
  const detail = phases[phase === 'overview' ? overviewPhase : phase]
  const failure = compilation?.diagnostics[0]
  const activeDiagnostic = vm?.diagnostic ?? (event?.kind === 'diagnostic' ? event.diagnostic : phase === 'overview' ? failure : undefined)
  const guide = activeDiagnostic ? guideForDiagnostic(activeDiagnostic) : undefined
  const memory = vm && Object.entries(vm.memory).sort(([a], [b]) => Number(b) - Number(a))
  const fields = event ? eventDetails(event) : []
  const binaryTargets = phase === 'execution' && vm ? collectBinaryTargets(vm, event, symbols) : []
  const activeBinaryTarget = binaryTargets.find(item => item.key === selectedBinaryKey) ?? binaryTargets[0]
  const binary = activeBinaryTarget ? formatBinary32(activeBinaryTarget.value) : undefined

  return <aside className="panel inspector">
    <div className="panel-head"><h2 className="panel-title"><BookOpen size={15}/> Step inspector</h2></div>
    <div className="inspector-body" role="region" aria-label="Step details" tabIndex={0}>
      <div>
        <div className="overline">{phase === 'overview' ? 'Pipeline overview' : phases[phase].tab}</div>
        <h2>{detail.title}</h2>
        <p>{detail.detail}</p>

        {guide && activeDiagnostic && <div className="error-guide" role="alert" data-testid="error-guide">
          <div className="error-guide-head">
            <AlertTriangle size={14}/>
            <span>Stopped in {guide.phaseTitle} · Ln {activeDiagnostic.span.start.line}, Col {activeDiagnostic.span.start.column}</span>
          </div>
          <p className="error-guide-summary">{guide.summary}</p>
          <p className="error-guide-tip"><Lightbulb size={13}/> <span><strong>Try:</strong> {guide.suggestion}</span></p>
        </div>}

        {event && <div className="inspector-section">
          <h3>Current event</h3>
          {event.kind === 'diagnostic'
            ? <div className="callout">{event.detail}</div>
            : <>
              <p className="event-detail">{event.detail}</p>
              <p className="beginner-note">{explainEvent(event, symbols)}</p>
            </>}
          <Fields rows={[['Source', `Ln ${event.span.start.line} · Col ${event.span.start.column}`], ...fields]} />
        </div>}
      </div>

      {phase === 'overview' && <div className="inspector-section">
        <h3>Compiler stages</h3>
        <ol className="phase-list">{phaseOrder.slice(1).map(item => {
          const done = compilation?.completed.includes(item as CompilePhase)
          const failed = failure?.phase === item
          const Icon = failed ? CircleX : done ? CircleCheck : Circle
          return <li key={item}>
            <button disabled={!canSelect(item)} onClick={() => select(item)}
              className={`stage-item ${item === overviewPhase ? 'current' : ''} ${failed ? 'failed' : ''}`}>
              <Icon size={13}/><span>{phases[item].title}</span>
              {failed && <span className="stage-badge">Stopped</span>}
            </button>
          </li>
        })}</ol>
      </div>}

      {phase === 'execution' && vm && <>
        <div className="inspector-section binary-card" data-testid="binary-inspector">
          <div className="binary-head">
            <h3><Binary size={12}/> 32-bit integer bits</h3>
            {binary && <span className={`sign-chip ${binary.negative ? 'neg' : ''}`}>
              {binary.negative ? '2’s comp (−)' : '32-bit int'}
            </span>}
          </div>
          {binary && activeBinaryTarget ? <>
            {binaryTargets.length > 1 && <div className="binary-targets" role="group" aria-label="Select integer to inspect in binary">
              {binaryTargets.slice(0, 5).map(target => (
                <button key={target.key} type="button"
                  className={`binary-target ${target.key === activeBinaryTarget.key ? 'active' : ''}`}
                  onClick={() => onSelectBinaryKey?.(target.key)}>
                  {target.label}
                </button>
              ))}
            </div>}
            <div className="binary-meta">
              <span>Decimal: <strong>{binary.decimal}</strong></span>
              <span>Hex: <strong>{binary.hex}</strong></span>
            </div>
            <div className="binary-bytes" data-testid="binary-value" aria-label={`32-bit binary for ${binary.decimal}`}>
              {binary.bytes.map((byte, byteIdx) => (
                <span key={byteIdx} className={`binary-byte ${byteIdx === 0 && binary.negative ? 'sign-byte' : ''}`}>
                  {byte}{byteIdx < 3 ? ' ' : ''}
                </span>
              ))}
            </div>
            <div className="binary-caption">
              VM integer data representation (32-bit two’s complement), distinct from native CPU machine code.
            </div>
          </> : <p className="binary-empty">Step forward or select an initialized variable to view its 32-bit binary representation.</p>}
        </div>

        <div className="inspector-section">
          <h3>Virtual machine</h3>
          <Fields rows={[
            ['Status', vm.status], ['PC', String(vm.pc)],
            ['Operand stack', vm.stack.length ? vm.stack.join(', ') : 'Empty'],
            ['Console lines', String(vm.output.length)], ['Return value', String(vm.returnValue ?? '—')],
          ]}/>
          {memory && memory.length > 0 && <div className="memory-list">
            <h3>Allocated slots</h3>
            <div className="slot-rows">
              {memory.map(([slot, value]) => {
                const slotNum = Number(slot)
                const key = `slot:${slotNum}`
                const isSelected = activeBinaryTarget?.key === key
                return <button key={slot} type="button" disabled={value === null}
                  onClick={() => onSelectBinaryKey?.(key)}
                  className={`slot-row ${isSelected ? 'selected' : ''}`}>
                  <span>{slotName(slotNum, symbols)} [{slot}]</span>
                  <span>{value === null ? 'unset' : String(value)}</span>
                </button>
              })}
            </div>
          </div>}
        </div>
      </>}
    </div>
  </aside>
}

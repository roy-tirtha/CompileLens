import type { AstNode, CompilePhase, IR, Operand, Token, TraceEvent } from '../compiler/model'
import { formatBytecode, formatIr, formatOperand } from '../compiler/ir'
import { Block, Link, Module, TagPill, type Tone } from './Iso'
import type { Point } from './geometry'

type SceneMotion = { playing: boolean; speed: number }
type Props = SceneMotion & { phase: CompilePhase; history: TraceEvent[] }

export function Caption({ title, detail, badge, badgeTone = 'paper' }: {
  title: string; detail?: string; badge?: string; badgeTone?: Tone
}) {
  return <g>
    <text x="28" y="40" className="scene-caption">{title}</text>
    {detail && <text x="28" y="60" className="scene-subtitle">{detail}</text>}
    {badge && <TagPill x={436} y={35} text={badge} tone={badgeTone}/>}
  </g>
}

const shorten = (text: string, limit = 24) => text.length > limit ? `${text.slice(0, limit - 1)}…` : text
const visibleText = (text: string) => shorten(JSON.stringify(text), 52)
const tokenTones: Record<Token['kind'], Tone> = {
  keyword: 'lavender', identifier: 'sage', integer: 'ochre', delimiter: 'paper', operator: 'teal', eof: 'blue',
}

function LexScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const scan = history.findLast(event => event.kind === 'scan')
  const current = history.at(-1)
  const tokens = history.filter(event => event.kind === 'token').slice(-7)
  const isError = current?.kind === 'diagnostic'
  return <>
    <Caption
      title="Character scanner"
      detail={isError ? shorten(current.detail, 64) : scan ? visibleText(scan.text) : 'Scanned spans become tokens in source order.'}
      badge={isError ? 'LEX ERROR' : `${tokens.length} visible tokens`}
      badgeTone={isError ? 'error' : 'ochre'}
    />
    <Module x={380} y={114} title="Source span"
      value={scan ? `Ln ${scan.span.start.line} · Col ${scan.span.start.column}` : 'main.c'}
      size={88} tone={isError ? 'error' : 'sage'} active={current?.kind === 'scan' || isError}>
      <Block x={14} y={14} z={13} w={60} d={60} h={10} tone={isError ? 'error' : 'sage'}/>
      <Block x={21} y={20} z={23} w={46} d={46} h={8} tone="paper"/>
      <Block x={30} y={28} z={31} w={28} d={28} h={10} tone={isError ? 'error' : 'ochre'}/>
    </Module>
    {tokens.map(({ token }, index) => {
      const x = 380 + (index - (tokens.length - 1) / 2) * 94
      const active = current?.kind === 'token' && current.token.id === token.id
      const tone = tokenTones[token.kind]
      return <g key={token.id}>
        <Link from={{ x: 380, y: 224 }} to={{ x, y: 274 }} active={active} playing={playing} duration={.68 / speed}
          tone={tone}/>
        <Module x={x} y={282} size={50} title={token.lexeme ? shorten(token.lexeme, 10) : 'EOF'} value={token.kind}
          tone={tone} active={active}>
          <Block x={11} y={11} w={28} d={28} h={active ? 28 : 21} z={13} tone={tone}/>
          {active && <Block x={15} y={15} w={20} d={20} h={5} z={41} tone="paper"/>}
        </Module>
      </g>
    })}
  </>
}

function children(node: AstNode): AstNode[] {
  switch (node.kind) {
    case 'program': return [node.body]
    case 'block': return node.statements
    case 'declare': return node.initializer ? [node.name, node.initializer] : [node.name]
    case 'assign': return [node.name, node.value]
    case 'if': return node.alternate ? [node.test, node.consequent, node.alternate] : [node.test, node.consequent]
    case 'while': return [node.test, node.body]
    case 'print':
    case 'return': return [node.value]
    case 'unary': return [node.operand]
    case 'binary': return [node.left, node.right]
    case 'group': return [node.expression]
    case 'integer':
    case 'name': return []
  }
}

function nodeLabel(node: AstNode) {
  switch (node.kind) {
    case 'name': return shorten(node.name, 10)
    case 'integer': return String(node.value)
    case 'binary':
    case 'unary': return node.operator
    case 'program': return 'main()'
    default: return node.kind
  }
}

function nodeTone(node: AstNode): Tone {
  if (node.kind === 'integer') return 'ochre'
  if (node.kind === 'name') return 'sage'
  if (node.kind === 'binary' || node.kind === 'unary') return 'teal'
  return 'lavender'
}

function AstScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const nodes = history.filter(event => event.kind === 'node').map(event => event.node)
  const nested = new Set(nodes.flatMap(node => children(node).map(child => child.id)))
  const roots = nodes.filter(node => !nested.has(node.id)).slice(-4)
  const latest = nodes.at(-1)?.id
  const last = history.at(-1)
  const isError = last?.kind === 'diagnostic'
  let omitted = nodes.filter(node => !nested.has(node.id)).length - roots.length
  const positions = new Map<number, Point>()
  const edges: { from: number; to: number }[] = []
  const visible: AstNode[] = []
  let level = roots.map(node => ({ node, parent: undefined as number | undefined }))
  for (let depth = 0; depth < 4 && level.length > 0; depth++) {
    const next: typeof level = []
    const row = level.slice(0, 8)
    omitted += level.length - row.length
    row.forEach(({ node, parent }, index) => {
      const step = Math.min(142, 680 / row.length)
      positions.set(node.id, { x: 380 + step * (index - (row.length - 1) / 2), y: 102 + depth * 92 })
      visible.push(node)
      if (parent !== undefined) edges.push({ from: parent, to: node.id })
      next.push(...children(node).map(child => ({ node: child, parent: node.id })))
    })
    level = next
  }
  omitted += level.length
  return <>
    <Caption
      title="Abstract syntax tree"
      detail={isError ? shorten(last.detail, 64)
        : last?.kind === 'rule'
          ? `${last.action === 'enter' ? 'Entering' : 'Leaving'} ${last.rule} · ${shorten(last.token.lexeme || 'EOF')}`
          : `${nodes.length} nodes built${omitted ? ' · additional branches outside this view' : ''}`}
      badge={isError ? 'SYNTAX ERROR' : last?.kind === 'rule' ? `${last.rule}` : `${nodes.length} nodes`}
      badgeTone={isError ? 'error' : 'lavender'}
    />
    {edges.map(({ from, to }) => {
      const a = positions.get(from)!
      const b = positions.get(to)!
      return <Link key={to} from={{ x: a.x, y: a.y + 52 }} to={{ x: b.x, y: b.y - 6 }}
        active={from === latest} playing={playing} duration={.7 / speed} tone="lavender"/>
    })}
    {visible.map(node => {
      const point = positions.get(node.id)!
      const tone = nodeTone(node)
      const active = node.id === latest
      return <Module key={node.id} {...point} title={nodeLabel(node)} size={36} tone={tone} active={active}>
        <Block x={7} y={7} w={22} d={22} h={node.kind === 'program' ? 20 : 14} z={13} tone={tone}/>
        {(node.kind === 'binary' || node.kind === 'if' || node.kind === 'while') &&
          <Block x={11} y={11} w={14} d={14} h={6} z={27} tone="paper"/>}
      </Module>
    })}
  </>
}

function ScopeScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const states = history.filter(event => event.kind === 'scope' || event.kind === 'declare' || event.kind === 'lookup')
  const current = history.at(-1)
  const isError = current?.kind === 'diagnostic'
  const declarations = states.filter(event => event.kind === 'declare')
  const scopes = states.filter(event => event.kind === 'scope' && event.action === 'enter')
  const active = current?.kind === 'scope' ? current.scope.id
    : current && (current.kind === 'declare' || current.kind === 'lookup') ? current.scopeId : undefined
  const resolved = current?.kind === 'lookup' ? current.symbol?.scopeId : undefined
  const shown = scopes.filter(event => event.kind === 'scope' && (event.scope.id === active || event.scope.id === resolved))
  for (const scope of scopes.slice(-3).reverse()) if (!shown.includes(scope) && shown.length < 3) shown.push(scope)
  shown.sort((a, b) => a.id - b.id)
  const points = shown.map((_, index) => ({ x: 380 + (index - (shown.length - 1) / 2) * 224, y: 170 + index * 18 }))
  const exited = new Set(states.filter(event => event.kind === 'scope' && event.action === 'exit')
    .map(event => event.kind === 'scope' ? event.scope.id : -1))
  const lookupFrom = shown.findIndex(event => event.kind === 'scope' && event.scope.id === active)
  const lookupTo = shown.findIndex(event => event.kind === 'scope' && event.scope.id === resolved)

  return <>
    <Caption
      title="Lexical scopes"
      detail={isError ? shorten(current.detail, 64)
        : current?.kind === 'lookup' ? `Looking up ${shorten(current.name)}`
          : `${declarations.length} declarations recorded`}
      badge={isError ? 'SEMANTIC ERROR' : current?.kind === 'lookup' ? `lookup ${shorten(current.name, 10)}` : `${scopes.length} scopes`}
      badgeTone={isError ? 'error' : 'teal'}
    />
    {lookupFrom >= 0 && lookupTo >= 0 && lookupFrom !== lookupTo && <Link
      from={{ x: points[lookupFrom].x, y: points[lookupFrom].y + 54 }}
      to={{ x: points[lookupTo].x, y: points[lookupTo].y + 54 }}
      active playing={playing} duration={.7 / speed} tone="ochre"
      packet={current?.kind === 'lookup' ? shorten(current.name, 5) : undefined}/>}
    {shown.map((event, index) => {
      if (event.kind !== 'scope') return null
      const { scope } = event
      const entries = declarations.filter(item => item.kind === 'declare' && item.scopeId === scope.id)
      const items = entries.slice(-4)
      const isClosed = exited.has(scope.id)
      const isTarget = scope.id === active || scope.id === resolved
      return <g key={event.id}>
        <Module {...points[index]} size={92} title={`Scope ${scope.id}`}
          value={`${entries.length} bindings · ${isClosed ? 'closed' : 'open'}`}
          active={isTarget} muted={isClosed && !isTarget} tone={isError && scope.id === active ? 'error' : 'teal'}>
          <Block x={10} y={10} w={72} d={72} h={10} z={13} tone={isClosed ? 'paper' : 'teal'}/>
          {items.map((item, i) => {
            if (item.kind !== 'declare') return null
            const col = i % 2
            const row = Math.floor(i / 2)
            const matched = current?.kind === 'lookup' && item.symbol?.id === current.symbol?.id
            return <g key={item.id}>
              <Block x={15 + col * 34} y={15 + row * 34} w={26} d={26} h={14} z={23}
                tone={matched ? 'ochre' : 'teal'}/>
            </g>
          })}
        </Module>
        {items.length > 0 && <TagPill
          x={points[index].x}
          y={points[index].y - 18}
          text={items.map(item => item.kind === 'declare' ? shorten(item.name, 7) : '').join(' · ')}
          tone={current?.kind === 'lookup' && items.some(item => item.kind === 'declare' && item.symbol?.id === current.symbol?.id) ? 'ochre' : 'paper'}
        />}
      </g>
    })}
  </>
}

function inputs(line: IR): Operand[] {
  switch (line.op) {
    case 'binary': return [line.left, line.right]
    case 'copy':
    case 'return':
    case 'print':
    case 'jz': return [line.value]
    default: return []
  }
}

function IrScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const lines = history.filter(event => event.kind === 'emit').map(event => event.instruction)
  const line = lines.at(-1)
  if (!line) return <Caption title="Three-address code" detail="Step to emit the first intermediate instruction."/>
  const incoming = inputs(line)
  const destination = line.op === 'copy' || line.op === 'binary' ? formatOperand(line.target)
    : 'label' in line ? `L${line.label}` : 'slot' in line ? `s${line.slot}` : line.op
  const recent = lines.slice(-3)
  return <>
    <Caption title="Three-address code" detail={formatIr(line)} badge={`IR #${line.id}`} badgeTone="ochre"/>
    {incoming.map((operand, i) => {
      const y = incoming.length === 1 ? 196 : 138 + i * 124
      const name = formatOperand(operand)
      const producer = lines.slice(0, -1).findLast(item =>
        (item.op === 'copy' || item.op === 'binary') && formatOperand(item.target) === name)
      return <g key={i}>
        <Link from={{ x: 176, y: y + 27 }} to={{ x: 309, y: 222 }} active playing={playing} duration={.8 / speed}
          tone="ochre" packet={shorten(name, 5)}/>
        <Module x={126} y={y} title={name} value={producer ? `IR #${producer.id}` : operand.kind} tone="ochre" size={54}>
          <Block x={11} y={11} w={32} d={32} h={16} z={13} tone={operand.kind === 'constant' ? 'ochre' : 'paper'}/>
        </Module>
      </g>
    })}
    <Link from={{ x: 415, y: 222 }} to={{ x: 554, y: 222 }} active playing={playing} duration={.8 / speed}
      tone="sage" packet={shorten(destination, 5)}/>
    <Module x={365} y={194} title={line.op === 'binary' ? `Operator ${line.operator}` : line.op}
      value={`IR #${line.id}`} tone="ochre" active size={82}>
      <Block x={13} y={13} w={56} d={56} h={13} z={13} tone="ochre"/>
      <Block x={22} y={22} w={38} d={38} h={11} z={26} tone="paper"/>
    </Module>
    <Module x={615} y={194} title={destination} value="Destination" tone="sage" size={64}>
      <Block x={12} y={12} w={40} d={40} h={20} z={13} tone="sage"/>
    </Module>
    {recent.map((item, idx) => (
      <TagPill key={item.id} x={210 + idx * 170} y={405} text={`${String(item.id).padStart(2, '0')} · ${shorten(formatIr(item), 18)}`}
        tone={item.id === line.id ? 'ochre' : 'paper'}/>
    ))}
  </>
}

function OptimizationScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const rewrites = history.filter(event => event.kind === 'rewrite')
  const item = rewrites.at(-1)
  const changed = Boolean(item && item.before !== item.after)
  const foldedCount = rewrites.filter(event => event.before !== event.after).length
  return <>
    <Caption
      title="IR optimization"
      detail={`${foldedCount} rewrites in ${rewrites.length} inspected instructions`}
      badge={changed ? 'CONSTANT FOLDED' : item ? 'KEPT AS-IS' : 'READY'}
      badgeTone={changed ? 'teal' : 'paper'}
    />
    <Link from={{ x: 239, y: 232 }} to={{ x: 315, y: 232 }} active={changed} playing={playing} duration={.9 / speed}
      tone="ochre" packet={changed ? 'fold' : undefined}/>
    <Link from={{ x: 444, y: 232 }} to={{ x: 519, y: 232 }} active={changed} playing={playing} duration={.9 / speed}
      tone="teal" packet={changed ? 'const' : undefined}/>
    <Module x={158} y={194} title="Original IR" value={item && shorten(formatIr(item.before), 30)} tone="ochre" size={88}>
      <Block x={14} y={14} w={60} d={60} h={18} z={13} tone="ochre"/>
      <Block x={22} y={22} w={44} d={44} h={8} z={31} tone="paper"/>
    </Module>
    <Module x={380} y={194} title={changed ? 'Rewrite' : 'Inspect'} tone="teal" size={76} active={changed}>
      <Block x={14} y={14} w={48} d={48} h={12} z={13} tone="teal"/>
      <Block x={21} y={21} w={34} d={34} h={10} z={25} tone={changed ? 'ochre' : 'teal'}/>
      <Block x={28} y={28} w={20} d={20} h={8} z={35} tone="teal"/>
    </Module>
    <Module x={602} y={194} title="Optimized IR" value={item && shorten(formatIr(item.after), 30)} tone={changed ? 'teal' : 'paper'} size={88} active={changed}>
      <Block x={14} y={14} w={60} d={60} h={changed ? 22 : 15} z={13} tone={changed ? 'teal' : 'paper'}/>
    </Module>
  </>
}

function CodegenScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const item = history.findLast(event => event.kind === 'translate')
  const count = item?.instructions.length ?? 0
  const spacing = count >= 4 ? 98 : count === 3 ? 114 : 130
  const startY = count <= 1 ? 194 : count === 2 ? 126 : count === 3 ? 102 : 80
  return <>
    <Caption
      title="Stack bytecode lowering"
      detail={item?.detail ?? 'Step to translate the first IR instruction.'}
      badge={item ? `${count} VM ops` : 'READY'}
      badgeTone="blue"
    />
    <Module x={148} y={194} size={94} title="IR instruction" value={item && shorten(formatIr(item.ir), 27)} tone="ochre" active={Boolean(item)}>
      <Block x={14} y={14} w={66} d={66} h={14} z={13} tone="ochre"/>
      <Block x={22} y={22} w={50} d={50} h={12} z={27} tone="paper"/>
    </Module>
    {item?.instructions.map((instruction, index) => {
      const y = startY + index * spacing
      return <g key={index}>
        <Link from={{ x: 228, y: 237 }} to={{ x: 468, y: y + 18 }} active playing={playing} duration={.95 / speed}
          tone="blue" packet={instruction.op}/>
        <Module x={522} y={y} size={38} title={formatBytecode(instruction)} value={`PC ${item.address + index}`} tone="blue" active>
          <Block x={7} y={7} w={24} d={24} h={13} z={13} tone="blue"/>
        </Module>
      </g>
    })}
    {item && !count &&
      <Module x={525} y={198} size={79} title="Label address" value={`PC ${item.address}`} tone="blue" active/>}
  </>
}

export function CompileScene({ phase, ...props }: Props) {
  switch (phase) {
    case 'lex': return <LexScene {...props}/>
    case 'parse': return <AstScene {...props}/>
    case 'semantic': return <ScopeScene {...props}/>
    case 'ir': return <IrScene {...props}/>
    case 'optimize': return <OptimizationScene {...props}/>
    case 'codegen': return <CodegenScene {...props}/>
  }
}

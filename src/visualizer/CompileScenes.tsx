import type { AstNode, CompilePhase, IR, Operand, Token, TraceEvent } from '../compiler/model'
import { formatBytecode, formatIr, formatOperand } from '../compiler/ir'
import { Block, Link, Module, type Tone } from './Iso'
import type { Point } from './geometry'

type SceneMotion = { playing: boolean; speed: number }
type Props = SceneMotion & { phase: CompilePhase; history: TraceEvent[] }

export function Caption({ title, detail }: { title: string; detail?: string }) {
  return <g>
    <text x="30" y="43" className="scene-caption">{title}</text>
    {detail && <text x="30" y="63" className="scene-subtitle">{detail}</text>}
  </g>
}

const shorten = (text: string, limit = 24) => text.length > limit ? `${text.slice(0, limit - 1)}…` : text
const visibleText = (text: string) => shorten(JSON.stringify(text), 55)
const tokenTones: Record<Token['kind'], Tone> = {
  keyword: 'lavender', identifier: 'sage', integer: 'ochre', delimiter: 'paper', operator: 'teal', eof: 'blue',
}

function LexScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const scan = history.findLast(event => event.kind === 'scan')
  const current = history.at(-1)
  const tokens = history.filter(event => event.kind === 'token').slice(-7)
  return <>
    <Caption title="Character scanner" detail={scan ? visibleText(scan.text) : 'Scanned spans become tokens in source order.'}/>
    <Module x={380} y={115} title="Source span" value={scan ? `Ln ${scan.span.start.line} · Col ${scan.span.start.column}` : 'main.c'} size={86} tone="sage" active={current?.kind === 'scan'}>
      <Block x={17} y={14} z={14} w={47} d={48} h={12} tone="sage"/>
      <Block x={19} y={17} z={26} w={38} d={38} h={7} tone="paper"/>
    </Module>
    {tokens.map(({ token }, index) => {
      const x = 380 + (index - (tokens.length - 1) / 2) * 94
      const active = current?.kind === 'token' && current.token.id === token.id
      return <g key={token.id}>
        <Link from={{ x: 380, y: 224 }} to={{ x, y: 276 }} active={active} playing={playing} duration={.68 / speed}/>
        <Module x={x} y={284} size={48} title={token.lexeme ? shorten(token.lexeme, 10) : 'EOF'} value={token.kind}
          tone={tokenTones[token.kind]} active={active}>
          <Block x={11} y={11} w={26} d={26} h={25} z={14} tone={tokenTones[token.kind]}/>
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

function AstScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const nodes = history.filter(event => event.kind === 'node').map(event => event.node)
  const nested = new Set(nodes.flatMap(node => children(node).map(child => child.id)))
  const roots = nodes.filter(node => !nested.has(node.id)).slice(-4)
  const latest = nodes.at(-1)?.id
  const rule = history.at(-1)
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
      positions.set(node.id, { x: 380 + step * (index - (row.length - 1) / 2), y: 104 + depth * 92 })
      visible.push(node)
      if (parent !== undefined) edges.push({ from: parent, to: node.id })
      next.push(...children(node).map(child => ({ node: child, parent: node.id })))
    })
    level = next
  }
  omitted += level.length
  return <>
    <Caption title="Abstract syntax tree" detail={rule?.kind === 'rule'
      ? `${rule.action === 'enter' ? 'Entering' : 'Leaving'} ${rule.rule} · ${shorten(rule.token.lexeme || 'EOF')}`
      : `${nodes.length} nodes built${omitted ? ' · additional branches outside this view' : ''}`}/>
    {edges.map(({ from, to }) => {
      const a = positions.get(from)!
      const b = positions.get(to)!
      return <Link key={to} from={{ x: a.x, y: a.y + 41 }} to={{ x: b.x, y: b.y - 5 }}
        active={from === latest} playing={playing} duration={.7 / speed}/>
    })}
    {visible.map(node => {
      const point = positions.get(node.id)!
      return <Module key={node.id} {...point} title={nodeLabel(node)} size={36} tone={node.kind === 'integer' ? 'ochre' : 'lavender'} active={node.id === latest}>
        <Block x={7} y={7} w={22} d={22} h={16} z={14} tone={node.kind === 'integer' ? 'ochre' : 'lavender'}/>
      </Module>
    })}
  </>
}

function ScopeScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const states = history.filter(event => event.kind === 'scope' || event.kind === 'declare' || event.kind === 'lookup')
  const current = states.at(-1)
  const declarations = states.filter(event => event.kind === 'declare')
  const scopes = states.filter(event => event.kind === 'scope' && event.action === 'enter')
  const active = current?.kind === 'scope' ? current.scope.id
    : current && (current.kind === 'declare' || current.kind === 'lookup') ? current.scopeId : undefined
  const resolved = current?.kind === 'lookup' ? current.symbol?.scopeId : undefined
  const shown = scopes.filter(event => event.kind === 'scope' && (event.scope.id === active || event.scope.id === resolved))
  for (const scope of scopes.slice(-3).reverse()) if (!shown.includes(scope) && shown.length < 3) shown.push(scope)
  shown.sort((a, b) => a.id - b.id)
  const points = shown.map((_, index) => ({ x: 380 + (index - (shown.length - 1) / 2) * 220, y: 176 + index * 24 }))
  const exited = new Set(states.filter(event => event.kind === 'scope' && event.action === 'exit')
    .map(event => event.kind === 'scope' ? event.scope.id : -1))
  const lookupFrom = shown.findIndex(event => event.kind === 'scope' && event.scope.id === active)
  const lookupTo = shown.findIndex(event => event.kind === 'scope' && event.scope.id === resolved)

  return <>
    <Caption title="Lexical scopes" detail={current?.kind === 'lookup' ? `Looking up ${shorten(current.name)}` : `${declarations.length} declarations recorded`}/>
    {lookupFrom >= 0 && lookupTo >= 0 && lookupFrom !== lookupTo && <Link
      from={{ x: points[lookupFrom].x, y: points[lookupFrom].y + 54 }}
      to={{ x: points[lookupTo].x, y: points[lookupTo].y + 54 }} active playing={playing} duration={.7 / speed}/>}
    {shown.map((event, index) => {
      if (event.kind !== 'scope') return null
      const { scope } = event
      const entries = declarations.filter(item => item.kind === 'declare' && item.scopeId === scope.id)
      const items = entries.slice(-4)
      return <Module key={event.id} {...points[index]} size={88} title={`Scope ${scope.id}`}
        value={`${entries.length} bindings · ${exited.has(scope.id) ? 'closed' : 'open'}`} active={scope.id === active || scope.id === resolved} tone="teal">
        <Block x={12} y={12} w={63} d={63} h={11} z={14} tone="teal"/>
        {items.map((item, i) => item.kind === 'declare' && <g key={item.id}>
          <Block x={18} y={18} w={52} d={52} h={10} z={28 + i * 21} tone={current?.kind === 'lookup' && item.symbol?.id === current.symbol?.id ? 'ochre' : 'teal'}/>
          <text x="-4" y={26 - i * 21} className="diagram-value">{shorten(item.name, 9)}</text>
        </g>)}
      </Module>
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
  return <>
    <Caption title="Three-address code" detail={formatIr(line)}/>
    {incoming.map((operand, i) => {
      const y = incoming.length === 1 ? 201 : 145 + i * 132
      const name = formatOperand(operand)
      const producer = lines.slice(0, -1).findLast(item =>
        (item.op === 'copy' || item.op === 'binary') && formatOperand(item.target) === name)
      return <g key={i}>
        <Link from={{ x: 176, y: y + 27 }} to={{ x: 309, y: 228 }} active playing={playing} duration={.8 / speed}/>
        <Module x={126} y={y} title={name} value={producer ? `IR #${producer.id}` : operand.kind} tone="ochre" size={54}/>
      </g>
    })}
    <Link from={{ x: 415, y: 228 }} to={{ x: 554, y: 228 }} active playing={playing} duration={.8 / speed}/>
    <Module x={365} y={201} title={line.op === 'binary' ? `Operator ${line.operator}` : line.op}
      value={`IR #${line.id}`} tone="ochre" active size={81}/>
    <Module x={615} y={201} title={destination} value="Destination" tone="sage" size={62}/>
  </>
}

function OptimizationScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const rewrites = history.filter(event => event.kind === 'rewrite')
  const item = rewrites.at(-1)
  const changed = item && item.before !== item.after
  return <>
    <Caption title="IR optimization" detail={`${rewrites.filter(event => event.before !== event.after).length} rewrites in ${rewrites.length} inspected instructions`}/>
    <Link from={{ x: 239, y: 235 }} to={{ x: 315, y: 235 }} active={Boolean(changed)} playing={playing} duration={.9 / speed}/>
    <Link from={{ x: 444, y: 235 }} to={{ x: 519, y: 235 }} active={Boolean(changed)} playing={playing} duration={.9 / speed}/>
    <Module x={158} y={197} title="Original IR" value={item && shorten(formatIr(item.before), 30)} tone="ochre" size={88}/>
    <Module x={380} y={197} title={changed ? 'Rewrite' : 'Inspect'} tone="teal" size={74} active={changed}>
      <Block x={14} y={14} w={46} d={46} h={12} z={14} tone="teal"/>
      <Block x={21} y={21} w={32} d={32} h={10} z={26} tone="teal"/>
      <Block x={28} y={28} w={18} d={18} h={8} z={36} tone="teal"/>
    </Module>
    <Module x={602} y={197} title="Optimized IR" value={item && shorten(formatIr(item.after), 30)} tone="teal" size={88}/>
  </>
}

function CodegenScene({ history, playing, speed }: Omit<Props, 'phase'>) {
  const item = history.findLast(event => event.kind === 'translate')
  return <>
    <Caption title="Stack bytecode lowering" detail={item?.detail ?? 'Step to translate the first IR instruction.'}/>
    <Module x={145} y={195} size={93} title="IR instruction" value={item && shorten(formatIr(item.ir), 27)} tone="ochre"/>
    {item?.instructions.map((instruction, index) => {
      const y = 120 + index * 69
      return <g key={index}>
        <Link from={{ x: 225, y: 237 }} to={{ x: 450, y: y + 20 }} active playing={playing} duration={.95 / speed}/>
        <Module x={509} y={y} size={42} title={formatBytecode(instruction)} value={`PC ${item.address + index}`} tone="blue">
          <Block x={7} y={7} w={28} d={28} h={15} z={14} tone="blue"/>
        </Module>
      </g>
    })}
    {item && !item.instructions.length && <Module x={525} y={198} size={79} title="Label address" value={`PC ${item.address}`} tone="blue" active/>}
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

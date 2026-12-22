import { lazy, Suspense, type ReactNode } from 'react'
import { ChevronDown, Code2, FileCode2, FlaskConical, LibraryBig, Workflow } from 'lucide-react'
import { examples } from './examples'
import type { Diagnostic, Span } from '../compiler/model'

const SourceEditor = lazy(() => import('../editor/SourceEditor'))
const noDiagnostics: readonly Diagnostic[] = []

export function Header({ example, onExample, children }: {
  example: string; onExample: (id: string) => void; children?: ReactNode
}) {
  return <header className="app-header">
    <div className="brand"><img src="/lens.svg" alt=""/>CompileLens</div>
    <span className="header-context"><FlaskConical size={14}/> Workbench</span>
    <div className="header-actions">
      <label className="select-wrap">
        <LibraryBig size={14} />
        <select aria-label="Example program" value={example} onChange={event => onExample(event.target.value)}>
          {example === 'custom' && <option value="custom">Custom source</option>}
          {examples.map(program => <option value={program.id} key={program.id}>{program.name}</option>)}
        </select>
        <ChevronDown className="chevron" size={12}/>
      </label>
      {children}
    </div>
  </header>
}

export function WorkspaceHeading({ status, tone }: { status: string; tone?: 'error' | 'pending' }) {
  return <div className="workspace-heading">
    <div>
      <div className="overline"><Workflow size={13}/> Compiler Design Lab</div>
      <h1>Tiny C Workbench</h1>
      <p>Write Tiny C, inspect each compiler phase, and step through the program.</p>
    </div>
    <span role="status" className={`status ${tone ?? ''}`}><span className="dot"/>{status}</span>
  </div>
}

export function EditorPanel({ source, onChange, onCompile, active, diagnostics = noDiagnostics }: {
  source: string; onChange: (value: string) => void; onCompile?: () => void; active?: Span; diagnostics?: readonly Diagnostic[]
}) {
  const lines = source.split(/\r\n?|\n/).length
  return <section className="panel editor-panel">
    <div className="panel-head"><h2 className="panel-title"><Code2 size={16}/> Source editor</h2><span className="panel-tag">TINY C</span></div>
    <div className="file-label"><FileCode2 size={13}/> main.c</div>
    <Suspense fallback={<div className="source-editor editor-loading">Loading editor…</div>}>
      <SourceEditor source={source} onChange={onChange} onCompile={onCompile} active={active} diagnostics={diagnostics}/>
    </Suspense>
    <div className="editor-footer"><span>{lines} {lines === 1 ? 'line' : 'lines'}</span><span>UTF-16 positions</span></div>
  </section>
}

export function readSource() {
  try {
    return localStorage.getItem('compilelens.source') ?? examples[0].source
  } catch {
    return examples[0].source
  }
}

export function saveSource(source: string) {
  try {
    localStorage.setItem('compilelens.source', source)
  } catch {
    // Editing remains available when browser storage is disabled.
  }
}

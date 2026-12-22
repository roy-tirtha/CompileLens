import { useEffect, useRef } from 'react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js'
import 'monaco-editor/esm/vs/editor/browser/coreCommands.js'
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js'
import 'monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js'
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js'
import 'monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker.js?worker'
import type { Diagnostic, Span } from '../compiler/model'

window.MonacoEnvironment = { getWorker: () => new EditorWorker() }

monaco.editor.defineTheme('compilelens', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6F7965', fontStyle: 'italic' },
    { token: 'keyword', foreground: '74497D' },
    { token: 'number', foreground: '88561A' },
  ],
  colors: {
    'editor.background': '#fbfaf5', 'editor.foreground': '#293629',
    'editorLineNumber.foreground': '#898a7a', 'editorLineNumber.activeForeground': '#3b573e',
    'editor.lineHighlightBackground': '#f1f0e7', 'editor.selectionBackground': '#dbe5d0',
    'editorGutter.background': '#fbfaf5', 'editorCursor.foreground': '#42674e',
    'editorOverviewRuler.border': '#fbfaf5',
  },
})

function range(span: Span) {
  return new monaco.Range(span.start.line, span.start.column, span.end.line, span.end.column)
}

export default function SourceEditor({ source, onChange, active, diagnostics, onCompile }: {
  source: string; onChange: (value: string) => void; active?: Span
  diagnostics: readonly Diagnostic[]; onCompile?: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const decorations = useRef<monaco.editor.IEditorDecorationsCollection | null>(null)
  const syncing = useRef(false)
  const callbacks = useRef({ onChange, onCompile })
  callbacks.current = { onChange, onCompile }

  useEffect(() => {
    if (!host.current) return
    const model = monaco.editor.createModel('', 'cpp')
    const instance = monaco.editor.create(host.current, {
      model, theme: 'compilelens', ariaLabel: 'Tiny C source code', automaticLayout: true,
      minimap: { enabled: false }, fontFamily: '"JetBrains Mono Variable", monospace',
      fontSize: 13, lineHeight: 25, padding: { top: 13 }, lineNumbersMinChars: 2,
      folding: false, glyphMargin: false, scrollBeyondLastLine: false, wordWrap: 'on',
      overviewRulerLanes: 0, tabSize: 2, insertSpaces: true, renderLineHighlight: 'line',
      guides: { indentation: true }, scrollbar: { verticalScrollbarSize: 7, horizontalScrollbarSize: 7 },
      quickSuggestions: false, suggestOnTriggerCharacters: false, occurrencesHighlight: 'off',
    })
    editor.current = instance
    decorations.current = instance.createDecorationsCollection()
    const subscription = instance.onDidChangeModelContent(() => {
      if (!syncing.current) callbacks.current.onChange(instance.getValue())
    })
    instance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => callbacks.current.onCompile?.())
    return () => {
      subscription.dispose()
      instance.dispose()
      model.dispose()
      editor.current = null
      decorations.current = null
    }
  }, [])

  useEffect(() => {
    if (editor.current && editor.current.getValue() !== source) {
      syncing.current = true
      editor.current.setValue(source)
      syncing.current = false
    }
  }, [source])

  useEffect(() => {
    const model = editor.current?.getModel()
    if (model) {
      monaco.editor.setModelMarkers(model, 'tiny-c', diagnostics.map(diagnostic => ({
        ...range(diagnostic.span), message: diagnostic.message, severity: monaco.MarkerSeverity.Error,
      })))
    }
  }, [diagnostics, source])

  useEffect(() => {
    decorations.current?.set(active ? [
      { range: range(active), options: { isWholeLine: true, className: 'source-active-line' } },
      { range: range(active), options: { inlineClassName: 'source-active-token' } },
    ] : [])
    if (active) editor.current?.revealLineInCenterIfOutsideViewport(active.start.line)
  }, [active, source])

  return <div ref={host} className="source-editor" />
}

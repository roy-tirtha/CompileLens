# CompileLens architecture

CompileLens takes Tiny C source text through lexical analysis, parsing, name and initialization analysis, three-address IR, conservative optimization, and bytecode generation. The compiler and stack VM are TypeScript modules with no dependency on the UI.

[Compiler contracts](../src/compiler/model.ts) define source spans, typed phase events, scope and symbol identities, and the bytecode instruction set. Positions use zero-based UTF-16 offsets and one-based line and column numbers. Ranges are end-exclusive, which allows direct use in Monaco.

The workbench replays phase events and VM snapshots. Execution snapshots record the program counter, operand stack, slot values, output and terminal status. A single playhead selects the visible event, so backward movement and seeking use the original recorded states.

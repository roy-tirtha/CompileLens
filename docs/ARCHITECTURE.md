# CompileLens architecture

CompileLens takes Tiny C source text through lexical analysis, parsing, name and initialization analysis, three-address IR, conservative optimization, and bytecode generation. The compiler and stack VM are TypeScript modules with no dependency on the UI.

[Compiler contracts](../src/compiler/model.ts) define source spans, typed phase events, scope and symbol identities, and the bytecode instruction set. Positions use zero-based UTF-16 offsets and one-based line and column numbers. Ranges are end-exclusive, which allows direct use in Monaco.

The workbench replays phase events and VM snapshots. Execution snapshots record the program counter, operand stack, slot values, output and terminal status. A single playhead selects the visible event, so backward movement and seeking use the original recorded states.

Lexical analysis records contiguous scanned ranges, including skipped comments and whitespace. Parsing emits AST nodes as rules complete. Semantic analysis uses a scope stack and merges definite-initialization sets across branches that reach the following statement. The IR consumes static bindings and assigns independent slots to shadowed names. Scope exits clear variable slots when execution reaches them.

The optimizer substitutes known constant temporaries and folds safe arithmetic with the same integer operations as the VM. A folded bytecode push is charged for the original two loads and binary operation. This keeps the execution budget consistent at user-visible operations such as printing, even when the optimized program executes fewer instructions.

The VM uses nonnegative slots for variables and negative slots for compiler temporaries. It records stack, variable and branch changes when they occur. The React workbench reads these snapshots, and the SVG scene draws the corresponding values, using a bounded window for each diagram. The inspector and output panel provide the other values and the full instruction listings.

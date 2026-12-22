# CompileLens

CompileLens is a browser-based Tiny C compiler and an interactive workbench for a B.Tech Compiler Design project. Students can follow the same source program through seven compiler and execution stages, inspect the data produced by each stage, and step through its bytecode on a stack virtual machine.

![CompileLens compiler workbench with the isometric pipeline, source editor and phase inspector](docs/screenshots/workbench.webp)

<details>
<summary>Syntax analysis and debugger screenshots</summary>

![A progressively built abstract syntax tree, with its parser event and source line selected](docs/screenshots/parser.webp)

![The VM after an addition, showing the result on the operand stack and the source expression highlighted](docs/screenshots/debugger.webp)

</details>

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The workbench runs entirely in the browser and saves the current source locally. It needs neither a service nor an API key.

## Demonstration

1. Select **First program** and click **Compile**. Advance the Overview timeline to see how many tokens, AST nodes, symbols, IR operations and bytecode instructions the source produced.
2. Open **Lexer** and step forward. Scanning highlights the current source span, and emitting a token adds a corresponding block.
3. Open **Parser** and play the trace to watch syntax nodes connect. Select **Operator precedence** and recompile to compare a multiplication node with a parenthesized expression. Inspect **Optimize** and compare the original and optimized IR.
4. Select **First program** and click **Debug**. Use **Next step** to see an instruction push an operand, store a variable, or inspect the live **32-bit integer bits** (two’s complement) in the step inspector. Choose **Run** to see the console print `8` and the program return `8`.
5. Choose **While loop** to watch repeated branches and reach `15`. Choose **Syntax error**, **Semantic error**, or **Division by zero** to compare compilation diagnostics, halted pipeline stages, beginner fix tips, and runtime faults.

| Example | What it demonstrates |
| --- | --- |
| First program | Declarations, addition, output, and return value 8 |
| Operator precedence | Parentheses and constant folding |
| Conditional branch | If/else and initialization across branches |
| While loop | Updates, back edges, and sum 15 |
| Nested scopes | Two bindings with the same name |
| Syntax error | The parser stops and marks the unexpected token |
| Semantic error | A variable read before definite initialization |
| Division by zero | A source-located runtime diagnostic |
| Infinite-loop protection | The VM stops once its instruction budget is exhausted |

## Tiny C language

```ebnf
program     = "int" "main" "(" ")" block ;
block       = "{" { statement } "}" ;
statement   = block
            | "int" ident [ "=" expression ] ";"
            | ident "=" expression ";"
            | "if" "(" expression ")" block [ "else" block ]
            | "while" "(" expression ")" block
            | "return" expression ";"
            | "print" "(" expression ")" ";" ;
expression  = equality ;
equality    = comparison { ( "==" | "!=" ) comparison } ;
comparison  = sum { ( "<" | "<=" | ">" | ">=" ) sum } ;
sum         = product { ( "+" | "-" ) product } ;
product     = prefix { ( "*" | "/" | "%" ) prefix } ;
prefix      = ( "+" | "-" ) prefix | primary ;
primary     = decimal | ident | "(" expression ")" ;
ident       = ASCII letter or "_", followed by ASCII letters, digits or "_" ;
decimal     = one or more ASCII digits ;
```

- Whitespace, line comments (`//`), and non-nesting block comments (`/* … */`) are skipped. The reserved words are `int`, `if`, `else`, `while`, `return` and `print`. A declaration shadows an enclosing binding for the rest of its block. Reads require definite initialization. If both branches can fall through, a variable must be initialized on both. A loop body may execute zero times.
- Values are signed 32-bit integers with wraparound. Decimal literals range from `0` to `2147483647` and leading zeros remain decimal. Unary minus is an operator. Division truncates toward zero, remainder follows the dividend's sign, and dividing by zero or taking remainder by zero stops the VM.
- Comparisons return 0 or 1, and control flow treats zero as false. Operators at the same binary precedence associate left. Falling off the end of `main` returns 0. `print(expression);` is an extension that appends an integer to the local console.
- The grammar requires braces around if/else and while bodies. Its supported language is a single parameterless `int main()` without other types, arrays, pointers, structs, preprocessor directives, general function calls, logical or bitwise operators, or allocation.

## Compiler and visualization

| Stage | Artifact and visualization |
| --- | --- |
| Lexical analysis | Source spans and typed tokens rendered as blocks |
| Syntax analysis | A recursive-descent parser builds the AST and records rule entry, exit and node creation |
| Semantic analysis | A scope chain binds names to unique slots and tracks definite assignment |
| Intermediate representation | Three-address operations name their operands, temporaries and branch labels |
| Optimization | Constant folding and temporary propagation produce a second IR listing while preserving observable behavior |
| Code generation | Resolved labels become program-counter addresses in the educational VM instruction set |
| Execution | Recorded instruction snapshots include the stack, slots, branch target, console and return value |

The scene projects 3D coordinates into SVG coordinates using `x′ = (x − y) cos(30°)` and `y′ = (x + y) sin(30°) − z`. Reusable cuboids have three shaded faces and ordered layers. A single playhead selects the actual compiler event or VM state. Connectors follow the selected transition, and pausing freezes both motion and the playhead. The floor grid, zoom controls and diagrams use the same responsive SVG viewBox.

Write code in Monaco and inspect original IR, optimized IR, educational bytecode and console output in the bottom panel. **Run** seeks to the terminal snapshot, and **Debug** seeks to the initial snapshot. Reset and backward stepping replay snapshots without rerunning the program.

See [the compiler contracts and design notes](docs/ARCHITECTURE.md).

## Source layout

```text
src/
  app/          Workbench, examples, inspector, output and playback
  compiler/     Lexer, parser, semantics, IR, optimizer, codegen and VM
  editor/       Monaco setup, source decorations and diagnostics
  visualizer/   Projection, SVG primitives and phase-specific scenes
tests/          Vitest compiler tests and Playwright production-browser tests
docs/           Architecture and browser screenshots
```

The project uses React, TypeScript, Vite, Tailwind CSS with custom CSS, Monaco Editor, Motion's reduced-motion support, Lucide icons, SVG, Vitest, and Playwright.

## Verification

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

For installed Google Chrome, run `COMPILELENS_CHROME_CHANNEL=chrome npm run test:e2e` on macOS or Linux. The browser tests build the application and exercise the served production bundle.

The lockfile includes a patched DOMPurify override for Monaco. When updating Monaco, check whether its dependency pin has caught up and rerun the production-browser tests and `npm audit`.

## Static deployment on Vercel

Import the GitHub repository into Vercel and select the Vite framework preset. Use `npm run build` with `dist` as the output directory. The app requires zero environment variables and uses a single page.

## Limits

Source is capped at 12,000 UTF-16 code units and 1,200 input tokens. The parser also limits nested grammar calls and operator chains to 64. The VM enforces a 2,400-instruction budget using the original instruction cost of folded operations. The lexer, compile trace, and VM run synchronously within these bounds.

The illustrated AST, token rail, scopes, and VM storage show a bounded number of items at once to keep the scene readable. Compiler events can be inspected individually by seeking, and the VM inspector lists every allocated slot.

Monaco loads in a separate editor bundle. Vite reports its size above the default chunk warning threshold.

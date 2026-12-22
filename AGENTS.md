# CompileLens repository instructions

The GitHub remote is https://github.com/roy-tirtha/CompileLens.git. Initialize Git if needed and respect existing branch names and remote history. The project owner authorizes committing and pushing verified CompileLens changes.

## Verify, commit, and push

After each meaningful completed implementation milestone or subsequent implementation request with changes:

1. Inspect Git status and review the actual diff, including newly created files.
2. Run checks appropriate to the change. For application changes, consider the TypeScript checker, Vitest, the production build, and Playwright for affected browser behavior.
3. Stage only relevant project changes and review the staged diff. Keep credentials, secrets, .env files, dependency directories, generated builds, and local browser artifacts out of commits.
4. Create granular, folder-specific and subsystem-specific commits rather than bundling unrelated directories under one generic commit. Keep separate commits for independently changed directories, subsystems, and standalone files (such as `src/app/`, `src/editor/`, `src/visualizer/`, `src/compiler/`, `tests/`, `docs/`, `README.md`, and `AGENTS.md`). Group files together only when they are technically coupled or require an atomic change (e.g., `package.json` and `package-lock.json`). Do not make artificial changes just to generate extra commits.
5. Push the current branch to the configured GitHub remote using a normal push. Verify the result and report any authentication or other push failure.

Never force-push, rewrite existing history, or make empty or artificial commits.

## Commit style

Use the owner's [PacketMind history](https://github.com/roy-tirtha/-PacketMind/commits) as the primary stylistic reference and [NetSynapse](https://github.com/roy-tirtha/NetSynapse/commits) and [Synora](https://github.com/roy-tirtha/Synora/commits) as secondary references.

Use expressive, technically specific titles. Name CompileLens or the affected subsystem when useful. Vary the sentence structure and separators (`|`, `—`, `×`, `+`, `&`). Distribute relevant emojis naturally throughout the title—including the beginning, middle, and end—without repeating the same emojis across consecutive commits or using unrelated icons. Avoid generic subjects such as “update code” or “fix bugs”.

For substantial changes, include a concise multiline body summarizing the implemented behavior, technical improvements, visualization changes, resolved issues, verified checks, or relevant limitations supported by the diff and checks actually run.

Report completed changes, verification results, commit titles and hashes, branch name, and GitHub push status after each implementation task.

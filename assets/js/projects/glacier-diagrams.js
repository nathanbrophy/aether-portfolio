/* Glacier project page: three diagrams drawn with window.Diagrams.
   Facts come from the Glacier repository (production import graph,
   option/option.go, errs/errs.go, cli/app.go, cmd/glacier/...). */
(function () {
  'use strict';

  function run() {
    var D = window.Diagrams;
    if (!D) return;

    /* ---------- 1. Packages and tiers (component diagram) ---------- */
    var orgEl = document.getElementById('glacier-packages');
    if (orgEl) {
      var MX = 40, KX = 525, LX = 1010, NW = 200;

      /* An edge from a mid or leaf package into the kernel. Edges that
         share a target share a trunk (same bend, same port). */
      var into = function (from, to, bend, toAt, side) {
        return { from: from, to: to, kind: 'sync', route: 'h', bend: bend, toSide: side, toAt: toAt };
      };

      try {
        D.componentDiagram(orgEl, {
          id: 'pkgs',
          title: 'Packages, tiers and production imports',
          summary: 'An arrow from A to B means A imports B in non-test code. Imports of the internal helpers are named on each helper, not drawn.',
          kicker: 'Component',
          width: 1250, height: 800,
          minScale: 0.6,
          key: [
            { label: 'Kernel (tier 0)', color: 'teal' },
            { label: 'Mid (tier 1)', color: 'blue' },
            { label: 'Leaves (tier 2)', color: 'violet' },
            { label: 'Binaries', color: 'amber' },
            { label: 'Internal helpers', color: 'muted' }
          ],
          groups: [
            { id: 'bin', label: 'Binaries', sub: 'the only place leaves meet', color: 'amber', kind: 'zone', x: 20, y: 20, w: 1210, h: 110 },
            { id: 'mid', label: 'Tier 1 · mid', color: 'blue', kind: 'zone', x: 20, y: 150, w: 240, h: 510 },
            { id: 'kernel', label: 'Tier 0 · kernel', color: 'teal', kind: 'zone', x: 505, y: 150, w: 240, h: 510 },
            { id: 'leaf', label: 'Tier 2 · leaves', color: 'violet', kind: 'zone', x: 990, y: 150, w: 240, h: 510 },
            { id: 'int', label: 'internal/', sub: 'not part of the 15 packages', color: 'muted', kind: 'zone', dashed: true, x: 20, y: 680, w: 1210, h: 100 }
          ],
          nodes: [
            { id: 'sdk', label: 'cmd/glacier', sub: 'the Glacier SDK: nine commands, composes every package', group: 'bin', x: 40, y: 60, w: 860, h: 50,
              detail: 'main.go wires term, log and obs, then calls cli.Default.Main(). The commands package imports nearly every other package. A test (TestGlacierEverywhere) fails if any of the 15 packages is missing from the SDK import graph.' },
            { id: 'cligen', label: 'cmd/cligen', sub: 'CLI codegen only', group: 'bin', x: LX, y: 60, w: NW, h: 50,
              detail: 'A thin wrapper over cli/gen.Generate with --check and --lint. CI runs it with --check so committed generated code cannot go stale.' },

            { id: 'obs', label: 'obs', sub: 'OpenTelemetry metrics, traces', group: 'mid', x: MX, y: 190, w: NW, h: 50,
              detail: 'Init returns a Provider with Shutdown(ctx). Generic Counter[T], Histogram[T], Gauge[T], StartSpan. OTLP gRPC exporters. External dependency: the OpenTelemetry Go modules.' },
            { id: 'concur', label: 'concur', sub: 'ctx-aware sync primitives', group: 'mid', x: MX, y: 290, w: NW, h: 50,
              detail: 'Mutex and RWMutex with LockCtx, Group (limit, panic recovery, TryGo), Semaphore, Pool[T], Once[T], WaitGroup.' },
            { id: 'conf', label: 'conf', sub: 'layered configuration', group: 'mid', x: MX, y: 390, w: NW, h: 50,
              detail: 'Defaults, JSON file, env, flags. JSON only in v0. Declares the FlagSource interface that cli satisfies, so conf never imports cli. Also uses internal/safejson.' },
            { id: 'fixture', label: 'fixture', sub: 'golden files, fakes, leak guard', group: 'mid', x: MX, y: 490, w: NW, h: 50,
              detail: 'Golden files, typed Snapshot[T], fake Clock, in-memory FS, stdout and stderr capture, GuardLeaks. Also uses internal/safefile.' },
            { id: 'fluent', label: 'fluent', sub: 'lazy operators on iter.Seq', group: 'mid', x: MX, y: 590, w: NW, h: 50,
              detail: 'Map, Filter, Take, GroupBy, a sort family and sinks. Free generic functions, no method chaining. No Glacier imports.' },

            { id: 'option', label: 'option', sub: 'functional options protocol', group: 'kernel', x: KX, y: 190, w: NW, h: 80,
              detail: 'Option[T], OptionFunc[T], Apply, Strict, Validator[T], Validate, Required. Imports nothing from Glacier.' },
            { id: 'log', label: 'log', sub: 'log/slog conventions', group: 'kernel', x: KX, y: 300, w: NW, h: 50,
              detail: 'Text and JSON handlers, extra levels Trace and Notice, context attributes (With, From, Inject), Redact, dynamic level.' },
            { id: 'term', label: 'term', sub: 'TTY, color, glyphs, animator', group: 'kernel', x: KX, y: 380, w: NW, h: 60,
              detail: 'Capability detection, ANSI color that honors NO_COLOR, glyphs with ASCII fallback, layout, prompts, and an Animator that does not tear log lines. External dependency: golang.org/x/term.' },
            { id: 'errs', label: 'errs', sub: 'wrapping and the error register', group: 'kernel', x: KX, y: 470, w: NW, h: 80,
              detail: 'Wrap, Join, Chain, Sentinel, IsAny, MarkRetryable, Coded. Declares no sentinels of its own. Does not import log.' },
            { id: 'assert', label: 'assert', sub: 'test assertions, assert/require', group: 'kernel', x: KX, y: 580, w: NW, h: 60,
              detail: 'Assertions that return bool, runtime Must helpers, and assert/require as the halt-on-failure mirror.' },

            { id: 'cli', label: 'cli', sub: 'CLI builder, plus cli/gen', group: 'leaf', x: LX, y: 190, w: NW, h: 50,
              detail: 'App (New, Register, Run, Main, Help, Close), cli.Default, flags derived from struct fields, ExitCoder. cli/gen emits zz_generated_cli.go. Also uses internal/sigh.' },
            { id: 'httpc', label: 'httpc', sub: 'typed HTTP client', group: 'leaf', x: LX, y: 290, w: NW, h: 50,
              detail: 'Get[T], Post[T], retry policies, request bodies built by closures so retries are safe, and a ctx-propagated dry run that emits a RequestPlan instead of sending. Also uses internal/safejson.' },
            { id: 'httpmock', label: 'httpmock', sub: 'RoundTripper for tests', group: 'leaf', x: LX, y: 390, w: NW, h: 50,
              detail: 'Stub builder, typed JSON responders, request recording, strict by default. Replay only: it never touches the network. Its gen sub-package is a placeholder in v0. Also uses internal/safefile.' },
            { id: 'mock', label: 'mock', sub: 'interface mocks, plus mock/gen', group: 'leaf', x: LX, y: 490, w: NW, h: 50,
              detail: 'mock.Of[T](t), OnCall, With, Return, Times, generic matchers, strict by default, Verify on t.Cleanup. mock/gen emits typed wrappers. Also uses internal/reflectx.' },
            { id: 'cache', label: 'cache', sub: 'memory, disk, layered', group: 'leaf', x: LX, y: 590, w: NW, h: 50,
              detail: 'Cache[V] with three implementations, per-key TTL, GetOrLoad with singleflight. Also uses internal/lockfile and internal/safefile.' },

            { id: 'sigh', label: 'sigh', sub: 'used by cli', group: 'int', x: 40, y: 716, w: NW, h: 46,
              detail: 'Notify(ctx) returns a context cancelled on SIGINT or SIGTERM (os.Interrupt on Windows).' },
            { id: 'reflectx', label: 'reflectx', sub: 'used by mock', group: 'int', x: 282, y: 716, w: NW, h: 46,
              detail: 'Cached per-type reflection info.' },
            { id: 'lockfile', label: 'lockfile', sub: 'used by cache', group: 'int', x: 525, y: 716, w: NW, h: 46,
              detail: 'Cross-process advisory file lock (flock on Unix, LockFileEx on Windows). External dependency: golang.org/x/sys.' },
            { id: 'safefile', label: 'safefile', sub: 'fixture, httpmock, cache', group: 'int', x: 768, y: 716, w: NW, h: 46,
              detail: 'Path canonicalization and safe open. Rejects "..", absolute and UNC paths.' },
            { id: 'safejson', label: 'safejson', sub: 'used by conf, httpc', group: 'int', x: LX, y: 716, w: NW, h: 46,
              detail: 'JSON decode with a 1 MiB size cap and a depth cap of 32.' }
          ],
          edges: [
            /* binaries */
            { from: 'sdk', to: 'cli', label: 'cli.Default.Main()', route: [[940, 85], [940, 215]], fromSide: 'r', toSide: 'l', toAt: 0.5, color: 'amber' },
            { from: 'cligen', to: 'cli', label: 'cli/gen', route: 'v', fromAt: 0.8, toAt: 0.8, color: 'amber' },

            /* kernel to kernel */
            { from: 'log', to: 'option', route: 'v' },
            { from: 'log', to: 'term', route: 'v' },
            { from: 'term', to: 'errs', route: 'v' },
            { from: 'assert', to: 'term', route: [[765, 600], [765, 420]], fromSide: 'r', toSide: 'r', fromAt: 0.33, toAt: 0.66 },

            /* mid to kernel: trunks for option, errs, assert */
            into('obs', 'option', 0.78, 0.5, 'l'),
            into('concur', 'option', 0.78, 0.5, 'l'),
            into('conf', 'option', 0.78, 0.5, 'l'),
            into('obs', 'errs', 0.5, 0.5, 'l'),
            into('concur', 'errs', 0.5, 0.5, 'l'),
            into('conf', 'errs', 0.5, 0.5, 'l'),
            into('fixture', 'errs', 0.5, 0.5, 'l'),
            into('fixture', 'assert', 0.26, 0.5, 'l'),

            /* leaves to kernel */
            into('cli', 'option', 0.72, 0.5, 'r'),
            into('httpc', 'option', 0.72, 0.5, 'r'),
            into('httpmock', 'option', 0.72, 0.5, 'r'),
            into('cache', 'option', 0.72, 0.5, 'r'),
            into('httpc', 'errs', 0.5, 0.5, 'r'),
            into('httpmock', 'errs', 0.5, 0.5, 'r'),
            into('mock', 'errs', 0.5, 0.5, 'r'),
            into('httpmock', 'assert', 0.28, 0.72, 'r'),
            into('mock', 'assert', 0.28, 0.72, 'r'),
            into('cli', 'term', 0.86, 0.3, 'r')
          ]
        });
      } catch (e) { /* fallback list stays in place */ }
      /* In this diagram an arrow is an import, not a call: relabel the legend entry. */
      try {
        var tw = document.createTreeWalker(orgEl, NodeFilter.SHOW_TEXT, null);
        var tn;
        while ((tn = tw.nextNode())) {
          if (tn.nodeValue === 'sync call') { tn.nodeValue = 'imports'; break; }
        }
      } catch (e2) { /* legend keeps its default wording */ }
    }

    /* ---------- 2. Shared contracts (class diagram) ---------- */
    var conEl = document.getElementById('glacier-contracts');
    if (conEl) {
      try {
        D.classDiagram(conEl, {
          id: 'contracts',
          title: 'The contracts packages share',
          summary: 'Real types from option, errs, cli and conf. conf declares the interface that cli implements, so the import points one way.',
          width: 1250, height: 670,
          minScale: 0.6,
          key: [
            { label: 'Kernel', color: 'teal' },
            { label: 'Mid', color: 'blue' },
            { label: 'Leaf', color: 'violet' },
            { label: 'Your program', color: 'amber' }
          ],
          groups: [
            { id: 'option', label: 'option', sub: 'option/option.go', color: 'teal', x: 20, y: 20, w: 400, h: 430 },
            { id: 'cli', label: 'cli', sub: 'cli/app.go, cli/errors.go', color: 'violet', x: 460, y: 20, w: 380, h: 630 },
            { id: 'errs', label: 'errs', sub: 'errs/errs.go', color: 'teal', x: 860, y: 20, w: 370, h: 370 },
            { id: 'conf', label: 'conf', sub: 'conf/sources.go', color: 'blue', x: 860, y: 420, w: 370, h: 230 },
            { id: 'user', label: 'a command', sub: 'cmd/glacier/commands', color: 'amber', x: 20, y: 480, w: 400, h: 170 }
          ],
          classes: [
            { id: 'OptionFunc', name: 'OptionFunc[T]', stereotype: 'func type', group: 'option', x: 40, y: 60, w: 170,
              attrs: ['func(*T) error'],
              note: 'The only way to build an Option. Options return an error, so a bad value fails at construction time.' },
            { id: 'Option', name: 'Option[T]', stereotype: 'interface', group: 'option', x: 230, y: 60, w: 170,
              ops: ['apply(*T) error'],
              note: 'The apply method is unexported, so no type outside the module can implement it. Consumers compose options through OptionFunc.' },
            { id: 'optfn', name: 'package functions', stereotype: 'option', group: 'option', x: 40, y: 190, w: 360,
              ops: ['Apply[T](opts, mode...): (T, error)', 'Strict(): Mode', 'Validate[T](t, validators...): error', 'Required[T](name, getter): Validator[T]'],
              note: 'Apply folds options into a zero T and stops at the first error. With Strict() it applies all of them and returns every failure joined. Validate and Required run cross-field checks after Apply.' },
            { id: 'Mode', name: 'Mode', stereotype: 'struct', group: 'option', x: 40, y: 365, w: 170,
              attrs: ['strict: bool'] },
            { id: 'Validator', name: 'Validator[T]', stereotype: 'func type', group: 'option', x: 230, y: 365, w: 170,
              attrs: ['func(*T) error'] },

            { id: 'App', name: 'App', stereotype: 'struct', group: 'cli', x: 480, y: 60, w: 340,
              ops: ['Register(cmd, opts ...Option[regConfig]): error', 'Run(ctx, argv): error', 'Main()', 'Close(): error'],
              note: 'cli.Default is a package-level *App. New(opts ...option.Option[appConfig]) builds another. Close is idempotent.' },
            { id: 'command', name: 'command', stereotype: 'interface', group: 'cli', x: 480, y: 250, w: 160,
              ops: ['Run(ctx): error'],
              note: 'Unexported. Any struct with Run(ctx context.Context) error satisfies it. A root command may also implement RootApplier (ApplyRoot(ctx) error).' },
            { id: 'ExitCoder', name: 'ExitCoder', stereotype: 'interface', group: 'cli', x: 660, y: 250, w: 160,
              ops: ['ExitCode(): int'],
              note: 'App.Main looks for it in the error chain with errors.As and exits with that code. Otherwise it exits 1.' },
            { id: 'RequiredError', name: 'RequiredError', stereotype: 'typed error', group: 'cli', x: 660, y: 385, w: 160,
              attrs: ['Name: string'], ops: ['ExitCode(): int'],
              note: 'One of several typed errors that carry an exit code: FlagParseError, ErrUnknownCommand, ErrUnknownFlag, ChoicesError, and ErrCancelled (exit 130).' },
            { id: 'CliFlagSource', name: 'FlagSource', stereotype: 'struct', group: 'cli', x: 480, y: 530, w: 220,
              ops: ['Lookup(key): (string, bool)'],
              note: 'Wraps an *App. This is the cli side of the dependency inversion with conf.' },

            { id: 'Wrapper', name: 'Wrapper', stereotype: 'struct', group: 'errs', x: 875, y: 60, w: 202,
              ops: ['Error(): string', 'Unwrap(): error', 'WithStackTrace(): *Wrapper'] },
            { id: 'Coded', name: 'Coded', stereotype: 'interface', group: 'errs', x: 1090, y: 60, w: 125,
              ops: ['Code(): string'],
              note: 'An error with a stable code. Read it anywhere in a chain with errs.Code(err).' },
            { id: 'errfn', name: 'package functions', stereotype: 'errs', group: 'errs', x: 875, y: 200, w: 340,
              ops: ['Wrap(err, prefix): *Wrapper', 'Join(errs...): error', 'Chain(err): iter.Seq[error]', 'Sentinel(text): error', 'IsAny(err, targets...): bool', 'MarkRetryable(err): error', 'Code(err): string'],
              note: 'Sentinel checks the message against the error register (lowercase, a colon separator, no trailing period) and panics at package init if it does not fit. Callers compose only with errors.Is and errors.As.' },

            { id: 'ConfFlagSource', name: 'FlagSource', stereotype: 'interface', group: 'conf', x: 960, y: 530, w: 230,
              ops: ['Lookup(path): (string, bool)'],
              note: 'Declared in conf, implemented in cli. conf reads flags without importing cli.' },

            { id: 'GenerateCmd', name: 'GenerateCmd', stereotype: 'struct', group: 'user', x: 40, y: 520, w: 220,
              attrs: ['Patterns: []string', 'Check: bool'], ops: ['Run(ctx): error'],
              note: 'A real command from the SDK. Exported fields become flags. The generated init() registers it on cli.Default.' }
          ],
          relations: [
            { from: 'OptionFunc', to: 'Option', kind: 'realize' },
            { from: 'optfn', to: 'Option', kind: 'depend', label: 'folds', route: 'v', toAt: 0.5 },
            { from: 'optfn', to: 'Mode', kind: 'depend', route: 'v' },
            { from: 'optfn', to: 'Validator', kind: 'depend', route: 'v' },
            { from: 'App', to: 'Option', kind: 'depend', label: 'opts', route: 'h', fromAt: 0.3 },
            { from: 'App', to: 'command', kind: 'directed', label: 'runs', route: 'v' },
            { from: 'App', to: 'ExitCoder', kind: 'depend', label: 'errors.As', route: 'v' },
            { from: 'RequiredError', to: 'ExitCoder', kind: 'realize', route: 'v' },
            { from: 'GenerateCmd', to: 'command', kind: 'realize', route: [[440, 575], [440, 285]], fromSide: 'r', toSide: 'l' },
            { from: 'CliFlagSource', to: 'ConfFlagSource', kind: 'realize', route: 'h' },
            { from: 'errfn', to: 'Wrapper', kind: 'directed', label: 'returns', route: 'v' },
            { from: 'errfn', to: 'Coded', kind: 'depend', label: 'reads', route: 'v' }
          ]
        });
      } catch (e) { /* fallback stays */ }
    }

    /* ---------- 3. glacier generate, end to end (sequence) ---------- */
    var seqEl = document.getElementById('glacier-flow');
    if (seqEl) {
      try {
        D.sequence(seqEl, {
          id: 'gen',
          title: 'glacier generate --check, from main to exit code',
          summary: 'Before main runs, a generated init() has already registered each command on cli.Default.',
          minScale: 0.6,
          groups: [
            { id: 'sdk', label: 'cmd/glacier', color: 'amber' },
            { id: 'leaf', label: 'leaf packages', color: 'violet' },
            { id: 'lower', label: 'mid and internal', color: 'blue' }
          ],
          participants: [
            { id: 'sh', label: 'Shell', sub: 'user', kind: 'actor', color: 'muted' },
            { id: 'main', label: 'main', sub: 'main.go', group: 'sdk' },
            { id: 'cmd', label: 'GenerateCmd', sub: 'commands/', group: 'sdk' },
            { id: 'app', label: 'cli.App', sub: 'cli.Default', group: 'leaf' },
            { id: 'gen', label: 'Generators', sub: 'cli/gen, mock/gen', group: 'leaf' },
            { id: 'sigh', label: 'sigh', sub: 'internal/sigh', group: 'lower' },
            { id: 'grp', label: 'concur.Group', sub: 'concur', group: 'lower' },
            { id: 'fs', label: 'Files', sub: 'zz_generated_*.go', kind: 'store', color: 'muted' }
          ],
          steps: [
            { from: 'sh', to: 'main', label: 'glacier generate --check' },
            { from: 'main', to: 'main', label: 'configure color, logging, telemetry',
              note: 'Telemetry is opt-in: obs.Init is called only when OTEL_EXPORTER_OTLP_ENDPOINT is set. Otherwise no provider is built.' },
            { from: 'main', to: 'app', label: 'cli.Default.Main()' },
            { from: 'app', to: 'app', label: 'Run(ctx, argv): check argv, root flags',
              note: 'argv is capped at 64 KiB and may not contain NUL bytes. Root persistent flags are peeled off and applied through ApplyRoot.' },
            { from: 'app', to: 'app', label: 'resolve "generate", parse and validate flags',
              note: 'A flag.FlagSet is built from the struct fields. Env overrides apply, then required, choices and custom validation (validateGeneratorList for --only).' },
            { from: 'app', to: 'sigh', label: 'Notify(ctx)' },
            { from: 'sigh', to: 'app', label: 'ctx, cancelled on SIGINT or SIGTERM', kind: 'reply' },
            { from: 'app', to: 'cmd', label: 'Run(sigCtx)',
              note: 'A deferred recover turns a handler panic into *cli.ErrPanic.' },
            { from: 'cmd', to: 'grp', label: 'NewGroup, then Go(ctx, ...) per generator' },
            { frame: { kind: 'par', label: 'one task per generator', steps: [
              { from: 'grp', to: 'gen', label: 'Generate(Options{Pattern, Check, Logger})', kind: 'async' },
              { from: 'gen', to: 'gen', label: 'load packages, find markers, emit source',
                note: 'cli/gen finds structs with Run(ctx) error. mock/gen finds interfaces marked +glacier:mock. The httpmock generator scans and returns nil in v0.' },
              { frame: { kind: 'alt', label: '--check', steps: [
                { from: 'gen', to: 'fs', label: 'checkDrift: compare with the file on disk' },
                { else: 'no --check' },
                { from: 'gen', to: 'fs', label: 'writeAtomic: temp file, then rename' }
              ] } },
              { from: 'gen', to: 'grp', label: 'error or nil', kind: 'reply' }
            ] } },
            { from: 'cmd', to: 'grp', label: 'WaitDone(ctx)' },
            { from: 'grp', to: 'cmd', label: 'joined result', kind: 'reply' },
            { from: 'cmd', to: 'app', label: 'nil, or an error that carries an exit code', kind: 'reply',
              note: 'Drift found maps to exit code 69. A generator failure maps to 64.' },
            { from: 'app', to: 'sh', label: 'os.Exit(code)', kind: 'reply',
              note: 'nil exits 0. Otherwise Main prints the error to stderr and exits with the ExitCoder code found by errors.As, else 1.' },
            { divider: 'interrupt path' },
            { frame: { kind: 'opt', label: 'Ctrl-C while generators run', steps: [
              { from: 'sh', to: 'sigh', label: 'SIGINT', kind: 'async' },
              { from: 'sigh', to: 'cmd', label: 'ctx.Done()', kind: 'async',
                note: 'App.Run checks the context only before dispatch. After that, honoring cancellation is the job of the handler.' }
            ] } }
          ]
        });
      } catch (e) { /* fallback stays */ }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
})();

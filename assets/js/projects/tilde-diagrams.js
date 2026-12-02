/* Tilde project page: three diagrams drawn with window.Diagrams.
   Facts come from the tilde-ide repo at tag v0.6.0. Classic script, no build step. */
(function () {
  'use strict';

  function mount(id) { return document.getElementById(id); }
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.warn('[tilde-diagrams]', e); } }

  function drawComponents() {
    var el = mount('tilde-components');
    if (!el || !window.Diagrams) return;

    var COL = [40, 240, 440, 640, 840, 1040];
    var W = 180;

    var views = [
      { id: 'v-shell', label: 'Shell', sub: 'App.vue, palette, leader rail',
        detail: 'App.vue is the shell and holds view state. There is no router and no store library. The UIState returned by Go is the authoritative app state.' },
      { id: 'v-editor', label: 'Editor', sub: 'CodeMirror 6',
        detail: 'Editor text stays local in CodeMirror. The Go piece-table buffer is the backend mirror, synced on save.' },
      { id: 'v-read', label: 'Reading views', sub: 'markdown, OpenAPI, graphs',
        detail: 'RenderView (markdown, mermaid, OpenAPI), CallGraphView and PackageGraphView. Cytoscape and mermaid.js are lazy-loaded.' },
      { id: 'v-trust', label: 'Trust views', sub: 'specs, review, risk, tests',
        detail: 'SpecsPanel and SpecDetailView, ChangeReviewView, InsightsView, TestsPanel and CoverageReport, ClaudeExplorer.' },
      { id: 'v-git', label: 'Git views', sub: 'status, graph, history',
        detail: 'GitPanel, CommitGraph, FileHistory and the side-by-side DiffTable.' },
      { id: 'v-term', label: 'Terminal', sub: 'xterm.js',
        detail: 'Terminal.vue renders the quake terminal with xterm.js and the fit addon.' }
    ];

    var services = [
      { id: 's-state', label: 'App state', sub: 'app.go, watchserver.go',
        detail: 'Owns the Elm model, the workspace and settings. Dispatch(name, arg) runs the pure reducer and returns UIState. A polling watcher (1.5 s) emits workspace:changed.' },
      { id: 's-lang', label: 'Language services', sub: 'langserver.go, callgraphserver.go',
        detail: 'Starts a language server on first use per language and proxies hover, definition, references, rename and completion. The call graph walks the gopls call hierarchy and adds cyclomatic complexity from go/ast.' },
      { id: 's-schema', label: 'Schema and render', sub: 'schemaserver.go, renderserver.go',
        detail: 'JSON-Schema diagnostics and completion for YAML and JSON, bound by Kubernetes GVK or path glob. RenderOpenAPI turns a spec into endpoints and schemas. jsonserver.go formats JSON and JSONC.' },
      { id: 's-spec', label: 'Spec, review, risk', sub: 'specserver.go, changeserver.go, insightsserver.go',
        detail: 'The server files gather raw measurements (git, AST, files) and hand them to pure cores. SpecCatalog, SpecForFile, SpecDetail, SpecRunTests, ChangeReview, ChangeReviewDiff, ReviewFileCoverage, InsightsReport, InsightsFileEvidence.' },
      { id: 's-test', label: 'Tests and git', sub: 'testserver.go, gitserver.go',
        detail: 'Test discovery and runs through go test -json, per-line coverage and patch coverage. Git status, diffs, log and commit detail by running the git binary.' },
      { id: 's-term', label: 'PTY session', sub: 'terminal.go',
        detail: 'Starts the login shell in a PTY in the workspace root. Output streams up as term:data. Input and resize come back over bound methods.' }
    ];

    var cores = [
      { id: 'c-state', label: 'app, workspace, buffer', sub: 'also fs, config, clock',
        detail: 'app is the pure Elm reducer and UIState. buffer is a fuzz-tested piece table. fs has an OS implementation and an in-memory fake.' },
      { id: 'c-lang', label: 'lsp, langreg, callgraph', sub: 'JSON-RPC client, registry',
        detail: 'lsp is a hand-rolled JSON-RPC client over stdio with Content-Length framing. langreg holds language definitions as schema-validated JSONC.' },
      { id: 'c-schema', label: 'schema, openapi, jsonfmt', sub: 'no external process',
        detail: 'A native JSON-Schema engine with vendored Kubernetes schemas and workspace CRDs, an OpenAPI parser with $ref resolution, and a comment-preserving JSON formatter.' },
      { id: 'c-spec', label: 'spec, review, insights', sub: 'pure functions',
        detail: 'Pure analysis cores. insights.Build(files, commits, now) takes its inputs and the clock as arguments, so the risk math is unit-tested without git or an AST. pkggraph and claude follow the same pattern.' },
      { id: 'c-test', label: 'test, git', sub: 'Provider seams with fakes',
        detail: 'git shells out to the git binary behind a Provider interface with a Fake. test has TestRunner and CoverageProvider seams, a Go runner and a cover profile parser.' }
    ];

    var nodes = [];
    views.forEach(function (v, i) { nodes.push({ id: v.id, label: v.label, sub: v.sub, detail: v.detail, x: COL[i], y: 60, w: W, color: 'violet' }); });
    nodes.push({ id: 'bridge-ts', label: 'bridge.ts', sub: 'the single typed door to Go, with standalone fakes', x: 40, y: 150, w: 1180, h: 50, color: 'violet',
      detail: 'Mirrors every Go result type as a TypeScript interface. When window.go is absent it falls back to scripted local fakes, so the whole UI runs in plain vite dev with no backend.' });
    nodes.push({ id: 'wails', label: 'Wails v2 bridge', sub: 'in-process IPC, no loopback socket', kind: 'queue', x: 40, y: 290, w: 1180, h: 50, color: 'amber',
      detail: 'Wails hosts a system webview and the Go backend in one process. The built Vue app is embedded in the binary. Calls go down as request and response. Three kinds of events come up: workspace:changed, lsp:diagnostics, and term:data / term:exit.' });
    nodes.push({ id: 'app', label: '*App', sub: 'one Go struct bound to the webview, every service method hangs off it', x: 40, y: 430, w: 1180, h: 50, color: 'teal',
      detail: 'A single struct in package main is bound with Bind: []any{backend}. UI state goes through Dispatch and a pure reducer. Heavy paths (LSP, git, tests, schema, call graph, specs, insights) are direct request and response methods.' });
    services.forEach(function (s, i) { nodes.push({ id: s.id, label: s.label, sub: s.sub, detail: s.detail, x: COL[i], y: 520, w: W, color: 'teal' }); });
    cores.forEach(function (c, i) { nodes.push({ id: c.id, label: c.label, sub: c.sub, detail: c.detail, x: COL[i], y: 680, w: W, color: 'blue' }); });
    nodes.push({ id: 'x-fs', label: 'File system', sub: 'workspace, ~/.tilde, ~/.claude', kind: 'store', x: COL[0], y: 880, w: W,
      detail: 'The workspace root, user settings and language definitions in ~/.tilde, and the .claude folders the explorer reads.' });
    nodes.push({ id: 'x-ls', label: 'Language servers', sub: 'gopls built in, others by definition', kind: 'external', x: COL[1], y: 880, w: W,
      detail: 'gopls is built in. pyright-langserver, rust-analyzer and typescript-language-server ship as presets. A missing server binary fails cleanly and the editor runs without intelligence.' });
    nodes.push({ id: 'x-tools', label: 'git and go test', sub: 'command line tools', kind: 'external', x: COL[4], y: 880, w: W,
      detail: 'Git is driven as exec git -C <root> --no-pager. Tests and coverage run through the Go toolchain. Go is the only test provider today.' });
    nodes.push({ id: 'x-shell', label: 'Login shell', sub: 'in a PTY', kind: 'external', x: COL[5], y: 880, w: W,
      detail: 'The quake terminal is a real login shell, started in the workspace root.' });

    var edges = [];
    views.forEach(function (v) { edges.push({ from: v.id, to: 'bridge-ts' }); });
    edges.push({ from: 'bridge-ts', to: 'wails', label: 'window.go.main.App.*', fromAt: 0.25, toAt: 0.25 });
    edges.push({ from: 'wails', to: 'bridge-ts', kind: 'event', label: 'workspace:changed  lsp:diagnostics  term:data', fromAt: 0.72, toAt: 0.72 });
    edges.push({ from: 'wails', to: 'app', label: 'bound methods', fromAt: 0.25, toAt: 0.25 });
    edges.push({ from: 'app', to: 'wails', kind: 'event', label: 'runtime events', fromAt: 0.72, toAt: 0.72 });
    // *App spans every column, so each straight vertical needs an explicit port
    services.forEach(function (s, i) {
      edges.push({ from: 'app', to: s.id, fromSide: 'b', toSide: 't', fromAt: (COL[i] + W / 2 - 40) / 1180, toAt: 0.5 });
    });
    edges.push({ from: 's-state', to: 'c-state' });
    edges.push({ from: 's-lang', to: 'c-lang' });
    edges.push({ from: 's-schema', to: 'c-schema' });
    edges.push({ from: 's-spec', to: 'c-spec' });
    edges.push({ from: 's-test', to: 'c-test' });
    edges.push({ from: 's-spec', to: 'c-test', fromSide: 'b', toSide: 't', fromAt: 0.8, toAt: 0.2, route: [[784, 625], [876, 625]] });
    edges.push({ from: 'c-state', to: 'x-fs', label: 'read, write' });
    edges.push({ from: 'c-lang', to: 'x-ls', label: 'JSON-RPC, stdio', bidirectional: true });
    edges.push({ from: 'c-test', to: 'x-tools', label: 'exec' });
    edges.push({ from: 's-term', to: 'x-shell', label: 'PTY', bidirectional: true });

    Diagrams.componentDiagram(el, {
      id: 'tilde',
      title: 'Tilde: one process, four tiers',
      summary: 'Calls go down, events come up. Only the bottom row leaves the process.',
      width: 1260, height: 970,
      minScale: 0.6,
      key: [
        { label: 'Webview (Vue 3, TypeScript)', color: 'violet' },
        { label: 'Wails bridge', color: 'amber' },
        { label: 'Go services (package main)', color: 'teal' },
        { label: 'Internal packages', color: 'blue' }
      ],
      groups: [
        { id: 'g-web', label: 'Webview', sub: 'Vue 3 + TypeScript + Vite', color: 'violet', x: 20, y: 20, w: 1220, h: 200, kind: 'zone' },
        { id: 'g-go', label: 'Go backend', sub: 'package main', color: 'teal', x: 20, y: 390, w: 1220, h: 200, kind: 'zone' },
        { id: 'g-int', label: 'internal/', color: 'blue', x: 20, y: 640, w: 1020, h: 110, kind: 'package' },
        { id: 'g-os', label: 'Outside the process', color: 'muted', x: 20, y: 840, w: 1220, h: 110, kind: 'boundary' }
      ],
      nodes: nodes,
      edges: edges
    });
  }

  function drawModel() {
    var el = mount('tilde-spec-model');
    if (!el || !window.Diagrams) return;

    Diagrams.classDiagram(el, {
      id: 'spec',
      title: 'The spec backbone as data',
      summary: 'A spec names its files and tests. Review follows the same link in reverse, from a changed file back to its spec.',
      width: 1240, height: 540,
      minScale: 0.6,
      key: [
        { label: 'internal/spec', color: 'violet' },
        { label: 'What the globs resolve to', color: 'teal' },
        { label: 'Change review', color: 'blue' }
      ],
      groups: [
        { id: 'p-spec', label: 'internal/spec', color: 'violet', x: 20, y: 70, w: 520, h: 450 },
        { id: 'p-ws', label: 'workspace', color: 'teal', x: 620, y: 70, w: 240, h: 450 },
        { id: 'p-rev', label: 'review', color: 'blue', x: 920, y: 70, w: 300, h: 450 }
      ],
      classes: [
        { id: 'Catalog', name: 'Catalog', group: 'p-spec', x: 40, y: 110, w: 180,
          attrs: ['specDir: string', 'specs: []Spec', 'apis: []API', 'docs: []Doc'],
          note: 'Built by spec.Discover in one walk of the workspace: markdown in the spec folder, OpenAPI files found anywhere (strict content sniffing), and key architecture docs.' },
        { id: 'API', name: 'API', group: 'p-spec', x: 40, y: 270, w: 180,
          attrs: ['path: string', 'title: string', 'version: string'],
          note: 'An OpenAPI or Swagger file. Detection needs a version string and an info object, so files that only carry an openapi: key are rejected.' },
        { id: 'Doc', name: 'Doc', group: 'p-spec', x: 40, y: 410, w: 180,
          attrs: ['path: string', 'title: string'],
          note: 'A key architecture document: README, ARCHITECTURE, docs, ADRs.' },
        { id: 'Spec', name: 'Spec', group: 'p-spec', x: 320, y: 110, w: 200,
          attrs: ['id: string', 'path: string', 'title: string', 'status: string', 'governs: []glob', 'tests: []glob', 'tagged: bool', 'health: Health'],
          note: 'One markdown intent spec. governs and tests come from the YAML front matter. tagged means the front matter is present, so the spec takes part in matching.' },
        { id: 'Health', name: 'Health', stereotype: 'enum', group: 'p-spec', x: 320, y: 350, w: 200,
          attrs: ['Unknown', 'Satisfied (reserved)', 'Unmet (reserved)', 'Orphan', 'Reference'],
          note: 'Static discovery yields Unknown, Orphan or Reference today. Satisfied and Unmet exist as values for the planned enforcement and are not set by shipped code.' },
        { id: 'File', name: 'Governed file', stereotype: 'workspace file', group: 'p-ws', x: 640, y: 110, w: 200,
          attrs: ['path: string'],
          note: 'Not a Go type. SpecDetail resolves the governs globs to real workspace paths (SpecDetailPayload.governedFiles). A glob that matches nothing marks the spec an orphan.' },
        { id: 'TestResult', name: 'TestResult', group: 'p-ws', x: 640, y: 350, w: 200,
          attrs: ['id: string', 'package: string', 'name: string', 'status: string', 'elapsed: float64', 'output: string'],
          note: 'SpecRunTests turns the tests globs into one anchored go test -run pattern, scoped to the Go packages the spec governs, and returns one result per test.' },
        { id: 'FileReview', name: 'FileReview', group: 'p-rev', x: 940, y: 110, w: 260,
          attrs: ['path: string', 'changed: int', 'spec: string', 'specTitle: string', 'specHealth: int', 'tests: []string', 'attention: []string', 'status: "attention" | "ok"'],
          note: 'One changed file in a review, built by the pure function review.Assess. attention holds plain-English reasons. An empty list means clean.' },
        { id: 'ChangeReviewData', name: 'ChangeReviewData', group: 'p-rev', x: 940, y: 370, w: 260,
          attrs: ['base: string', 'mode: string', 'hasBase: bool', 'files: []FileReview'],
          note: 'The payload of ChangeReview(base, mode). No tests run to build it. Diffs and coverage load per file on demand.' }
      ],
      relations: [
        { from: 'Catalog', to: 'Spec', kind: 'compose', fromMult: '1', toMult: '0..*', fromAt: 0.3, toAt: 0.19 },
        { from: 'Catalog', to: 'API', kind: 'compose', toMult: '0..*' },
        { from: 'Catalog', to: 'Doc', kind: 'compose', route: [[262, 190], [262, 445]], fromSide: 'r', toSide: 'r', toMult: '0..*' },
        { from: 'Spec', to: 'Health', kind: 'directed' },
        { from: 'Spec', to: 'File', kind: 'directed', label: 'governs', toMult: '0..*', fromAt: 0.2, toAt: 0.5 },
        { from: 'Spec', to: 'TestResult', kind: 'directed', label: 'tests', toMult: '0..*', fromSide: 'r', toSide: 'l', fromAt: 0.75, route: [[580, 233], [580, 400]], labelPos: 0.55 },
        { from: 'FileReview', to: 'File', kind: 'directed', label: 'path', toMult: '1', fromAt: 0.2, toAt: 0.5 },
        { from: 'FileReview', to: 'Spec', kind: 'directed', label: 'governing spec: first tagged match', toMult: '0..1', fromSide: 't', toSide: 't', route: [[1070, 40], [420, 40]] },
        { from: 'ChangeReviewData', to: 'FileReview', kind: 'compose', toMult: '0..*' }
      ]
    });
  }

  function drawFlow() {
    var el = mount('tilde-review-flow');
    if (!el || !window.Diagrams) return;

    Diagrams.sequence(el, {
      id: 'review',
      title: 'Reviewing an AI change',
      summary: 'The first call runs no tests. The diff, coverage and declared tests each run on request.',
      minScale: 0.6,
      colWidth: 180,
      groups: [
        { id: 'ui', label: 'Webview', color: 'violet' },
        { id: 'go', label: 'Go, same process', color: 'teal' },
        { id: 'os', label: 'Child processes', color: 'muted' }
      ],
      participants: [
        { id: 'reader', label: 'Reader', kind: 'actor', group: 'ui' },
        { id: 'view', label: 'Change review', sub: 'ChangeReviewView.vue', group: 'ui' },
        { id: 'app', label: '*App', sub: 'changeserver.go', group: 'go' },
        { id: 'spec', label: 'spec', sub: 'internal/spec', group: 'go' },
        { id: 'review', label: 'review', sub: 'internal/review', group: 'go' },
        { id: 'git', label: 'git', sub: 'CLI via internal/git', group: 'os', kind: 'external' },
        { id: 'gotest', label: 'go test', sub: 'via internal/test', group: 'os', kind: 'external' }
      ],
      steps: [
        { divider: 'Build the review (no test runs)' },
        { from: 'reader', to: 'view', label: 'pick base and mode', note: 'Modes: base (tip of the base branch), mine (fork point), unpushed (upstream).' },
        { from: 'view', to: 'app', label: 'ChangeReview(base, mode)', event: true, note: 'One call through bridge.ts and the Wails bridge.' },
        { from: 'app', to: 'git', label: 'resolve the compare ref', note: 'BaseRef when base is empty. MergeBase for mine, Upstream for unpushed.' },
        { from: 'app', to: 'git', label: 'ChangedLinesAgainst(root, ref)', event: true },
        { from: 'git', to: 'app', label: 'path to changed lines', kind: 'reply' },
        { from: 'app', to: 'spec', label: 'Discover(ws, "specs")', event: true },
        { from: 'spec', to: 'app', label: 'catalog', kind: 'reply' },
        { from: 'app', to: 'app', label: 'match each path to its spec', note: 'First tagged spec whose governs globs match. Carries the spec title, health and declared tests.' },
        { from: 'app', to: 'review', label: 'Assess(inputs)', event: true },
        { from: 'review', to: 'app', label: 'reasons, attention first', kind: 'reply', note: 'For example: "no governing spec - unspec\'d change".' },
        { from: 'app', to: 'view', label: 'ChangeReviewData', kind: 'reply', event: true },
        { divider: 'On demand, per file' },
        { from: 'reader', to: 'view', label: 'select a file' },
        { from: 'view', to: 'app', label: 'ChangeReviewDiff(base, mode, path)', event: true },
        { from: 'app', to: 'git', label: 'SplitDiffAgainst', event: true, note: 'One net diff. Intervening commits collapse into the latest state.' },
        { from: 'app', to: 'view', label: '[]DiffRow', kind: 'reply', event: true },
        { frame: { kind: 'opt', label: 'reader asks for coverage', steps: [
          { from: 'view', to: 'app', label: 'ReviewFileCoverage(path)', event: true },
          { from: 'app', to: 'gotest', label: 'RunCoverage, file\'s package', note: 'Scoped to the package that contains the file.' },
          { from: 'app', to: 'view', label: 'line to covered', kind: 'reply', note: 'A map of line number to "ran at least once", drawn as a gutter.' }
        ] } },
        { frame: { kind: 'opt', label: 'reader runs the spec\'s tests', steps: [
          { from: 'view', to: 'app', label: 'SpecRunTests(specPath)', event: true },
          { from: 'app', to: 'gotest', label: 'go test -json -run <pattern>', event: true, note: 'The tests globs become one anchored pattern, scoped to the governed packages.' },
          { from: 'app', to: 'view', label: '[]TestResult', kind: 'reply', event: true }
        ] } }
      ]
    });
  }

  function run() {
    safe(drawComponents);
    safe(drawModel);
    safe(drawFlow);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

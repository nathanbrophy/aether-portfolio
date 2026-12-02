/*
 * Aether architecture explorer: the cube.
 * Mounts into #explorer-mount on aether/index.html. Classic script, no
 * dependencies. Needs window.AETHER (data.js); does nothing without it or
 * without the mount. Never throws (boot is wrapped).
 *
 * Four layers drawn as an exploded isometric stack. Click a plane (or its
 * label card) to open it: the camera tilts into that plane, which shows its
 * components as cards joined by wires, each wire labelled with its event.
 * Dashed chips at the plane edges lead to the other layers. Runs ("flows"
 * and "break it") play a sequence of real events across the layers, with a
 * hop between planes and a trace below.
 *
 * Deep links (query string, any order, other parameters are kept):
 *   ?layer=data|control|supply|front     open a layer
 *   ?comp=<id>                           select a component (opens its layer)
 *   ?run=<id>&step=<n>                   a run, paused at step n (1-based)
 *   ?hop=1                               with run+step: freeze the hop into step n
 *   ?view=2d                             the flat diagram
 *   ?depth=30s|5min|deep                 detail level
 *   ?motion=reduce                       no camera animation, no dash flow
 * Runs: change, advisory, agent, breaking, tamper, canary, egress.
 *
 * Colors come only from base.css tokens (set in aether.css or as var() in
 * inline styles), so the AAA and mono display modes apply.
 *
 * The second IIFE at the bottom is the scroll spy for the page's section nav.
 */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------------------------------------------------------------------- */
  /* Plane geometry: a 5 x 3 grid on a 1540 x 800 plane.                     */
  /* ---------------------------------------------------------------------- */
  var X0 = 170, DX = 300, Y0 = 150, DY = 250, PW = 1540, PH = 800;
  var LIFT = 130;             // gap between planes in the closed stack
  function cell(c) { return [X0 + c[0] * DX, Y0 + c[1] * DY]; }

  /* ---------------------------------------------------------------------- */
  /* Layers                                                                  */
  /* ---------------------------------------------------------------------- */
  var ORDER = ['data', 'control', 'supply', 'front'];   // bottom to top
  var LAYER = {
    data: {
      tag: 'L1', name: 'Data', cls: 'layer-data',
      line: 'Schemas, mocks, seeds and tests, fed by one event stream and written to a tamper-evident log.',
      zones: [{ label: 'TAMPER-EVIDENT|hash-chained, Object Lock', cells: [0, 2, 0, 2], tone: 'teal', padB: 45 }]
    },
    control: {
      tag: 'L2', name: 'Control plane', cls: 'layer-control',
      line: 'Policy at every decision point, the CI action, GitOps deploys with a breaker, sandboxes and network isolation.',
      zones: []
    },
    supply: {
      tag: 'L3', name: 'Supply chain', cls: 'layer-supply',
      line: 'Lockfiles verified, builds attested, SBOMs reconciled, artifacts signed, vulnerabilities ranked.',
      zones: [
        { label: 'TEAM CI|SLSA Build L2', cells: [0, 0, 0, 1], tone: 'blue' },
        { label: 'HOSTED ATTESTOR|signs only verified builds', cells: [1, 0, 3, 1], tone: 'violet', padR: 225 }
      ]
    },
    front: {
      tag: 'L4', name: 'Front door', cls: 'layer-front',
      line: 'The only way in, for people and their agents: web UI, CLI, API and a managed MCP server.',
      zones: [{ label: 'FRONT DOOR|the only way in', cells: [1, 0, 3, 2], tone: 'amber' }]
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Icons (24 x 24 strokes)                                                 */
  /* ---------------------------------------------------------------------- */
  var IC = {
    ext: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18',
    svc: 'M4 5h16v14H4z M4 9h16 M8 13h5',
    queue: 'M4 6h16 M4 12h16 M4 18h16',
    store: 'M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3v12c0 1.7-3.1 3-7 3s-7-1.3-7-3z M5 6c0 1.7 3.1 3 7 3s7-1.3 7-3',
    ctrl: 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v4h-4',
    key: 'M8 15a4 4 0 1 1 0-8a4 4 0 0 1 0 8z M12 11h9 M18 11v3 M21 11v2',
    box: 'M3 7l9-4 9 4-9 4z M3 7v10l9 4 9-4V7 M12 11v10',
    shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    agent: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z',
    human: 'M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M4 21c0-4 3.6-6 8-6s8 2 8 6',
    door: 'M4 4h16v16H4z M9 12h7 M13 9l3 3-3 3',
    env: 'M3 6h18v12H3z M7 10h2 M7 14h10',
    gate: 'M6 3v18 M18 3v18 M6 8h12 M6 16h12',
    lanes: 'M4 7h16 M4 12h16 M4 17h16 M16 4l4 3-4 3',
    doc: 'M6 3h9l3 3v15H6z M14 3v4h4 M9 12h6 M9 16h6',
    term: 'M4 5h16v14H4z M8 10l3 2-3 2 M13 15h4',
    chain: 'M9 15l6-6 M10 6l1-1a4 4 0 0 1 6 6l-1 1 M14 18l-1 1a4 4 0 0 1-6-6l1-1',
    diff: 'M7 4v10 M7 14a3 3 0 1 0 0 .01 M17 20V10 M17 10a3 3 0 1 0 0-.01 M7 7h6 M11 17h6',
    seed: 'M12 21V11 M12 11c0-4 3-7 7-7 0 4-3 7-7 7z M12 14c0-3-2-5-6-5 0 3 2 5 6 5z',
    scan: 'M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4 M8 12h8',
    gauge: 'M4 16a8 8 0 1 1 16 0 M12 16l4-5',
    check: 'M4 12l5 5L20 6',
    chat: 'M4 5h16v11H9l-5 4z M8 10h8'
  };

  /* ---------------------------------------------------------------------- */
  /* Components (hand-placed per plane)                                      */
  /* code: { key in AETHER.contracts, lang, name, from?, to? }               */
  /* ---------------------------------------------------------------------- */
  var COMPS = [
    // L1 Data
    { id: 'spec', layer: 'data', cell: [0, 0], name: 'Spec repo integration', icon: 'doc',
      desc: "Specs live in a spec repo in the team's own org, and an MR links to its spec with an Aether-Spec trailer.",
      code: { key: 'specFrontMatter', lang: 'yaml', name: 'specs/partial-refunds.md (front matter)' } },
    { id: 'breaking', layer: 'data', cell: [1, 0], name: 'Breaking-change engines', icon: 'diff',
      owns: ['oasdiff · buf', 'Avro · Atlas'],
      desc: 'oasdiff, buf breaking, the Avro checker and Atlas, each normalized to one Finding format.' },
    { id: 'schema', layer: 'data', cell: [2, 0], name: 'Schema registry', icon: 'store',
      owns: ['compat mode', 'versions by commit'],
      desc: 'OpenAPI, AsyncAPI, Protobuf, Avro, CRDs and migrations as versioned schemas, with the version declared in the file.',
      code: { key: 'aetherYaml', lang: 'yaml', name: 'aether.yaml (schemas)', from: 'schemas:', to: 'tests:' } },
    { id: 'mock', layer: 'data', cell: [3, 0], name: 'Mock bundle builder', icon: 'box',
      owns: ['WireMock mappings', 'signed OCI'],
      desc: 'Standard WireMock mappings per schema version, shipped as signed OCI bundles. There are no hosted mock endpoints.' },
    { id: 'catalog', layer: 'data', cell: [4, 0], name: 'Third-party mock catalog', icon: 'ext',
      desc: 'Mocks built from official vendor OpenAPI specs. Vendor updates arrive as shared _global events.' },
    { id: 'tests', layer: 'data', cell: [0, 1], name: 'Test registry', icon: 'check',
      owns: ['flake score', 'quarantine'],
      desc: 'JUnit results and coverage per commit, a patch coverage gate, and a flake score over the last 50 runs.' },
    { id: 'seed', layer: 'data', cell: [3, 1], name: 'Seed generator', icon: 'seed',
      owns: ['fixed seed', 'spec fixtures'],
      desc: "A deterministic generator with a fixed seed for Postgres, MongoDB and DynamoDB, plus optional enrichment on the team's model key.",
      code: { key: 'seedConfig', lang: 'yaml', name: 'seeds/aether.seed.yaml' } },
    { id: 'changelog', layer: 'data', cell: [0, 2], name: 'Change log writer', icon: 'chain',
      owns: ['Rekor anchor', 'Object Lock'],
      desc: 'Every event, hash-chained per tenant, anchored hourly in Rekor and stored with S3 Object Lock.',
      code: { key: 'changeLogEntry', lang: 'text', name: 'Change log entry' } },
    { id: 'nats', layer: 'data', cell: [2, 2], name: 'NATS JetStream', icon: 'queue',
      owns: ['account per tenant', '30 days'],
      desc: 'Every fact lands here first: delivered at least once, ordered per repo, kept for 30 days.',
      code: { key: 'subjects', lang: 'text', name: 'NATS subjects' } },
    { id: 'projectors', layer: 'data', cell: [3, 2], name: 'Projectors', icon: 'ctrl',
      owns: ['Neptune graph', 'Turbopuffer vectors'],
      desc: 'Idempotent projectors build the Neptune graph and the Turbopuffer vectors, and both can be rebuilt from the log.',
      code: { key: 'storageFlow', lang: 'text', name: 'Storage model' } },

    // L2 Control plane
    { id: 'ci', layer: 'control', cell: [0, 0], name: 'CI action', icon: 'lanes',
      owns: ['verify · report-tests', 'attest'],
      desc: "One action with three phases, verify, report-tests and attest, called inside the team's own workflow.",
      code: { key: 'ciWorkflow', lang: 'yaml', name: '.github/workflows/build.yml (excerpt)' } },
    { id: 'policy', layer: 'control', cell: [2, 0], name: 'CEL policy engine', icon: 'shield',
      owns: ['hooks', 'decision log'],
      desc: 'YAML policies with CEL rules, checked at each decision point. CEL does no I/O, and each decision keeps its result and reasons.',
      code: { key: 'policyDocument', lang: 'yaml', name: 'policies/no-breaking-without-approval.yaml' } },
    { id: 'bundles', layer: 'control', cell: [4, 0], name: 'Policy bundles', icon: 'box',
      owns: ['signed', 'cached at the edge'],
      desc: 'Signed, versioned packs cached at the edge, so pipelines keep running if Aether is unreachable.' },
    { id: 'sandbox', layer: 'control', cell: [0, 1], name: 'Sandbox orchestration', icon: 'env',
      owns: ['Firecracker', 'Kata'],
      desc: "Sandboxes run only in the team's cloud or cluster, or locally for anyone with no cloud." },
    { id: 'netiso', layer: 'control', cell: [1, 1], name: 'Network isolation', icon: 'gate',
      owns: ['egress allowlist', 'NetworkPolicies'],
      desc: 'A sandbox egress allowlist, default-deny NetworkPolicies opened as PRs, and a CI egress audit.' },
    { id: 'rebuilder', layer: 'control', cell: [3, 1], name: 'Rebuilder', icon: 'ctrl',
      owns: ['PR per fix'],
      desc: 'Opens a PR that takes the same path as any change, and merges it only when the rebuild.automerge hook allows it.' },
    { id: 'exposure', layer: 'control', cell: [4, 1], name: 'Exposure score', icon: 'gauge',
      owns: ['P0 to P3'],
      desc: 'Plain tiers from P0 to P3, with the reasons always shown. A policy pack can tune them.',
      code: { key: 'exposureTiers', lang: 'text', name: 'Exposure tiers' } },
    { id: 'gitops', layer: 'control', cell: [2, 2], name: 'GitOps CD', icon: 'lanes',
      owns: ['PR to env repo'],
      desc: "A promotion is a PR that bumps the digest in the team's env repo. Aether never pushes to a cluster." },
    { id: 'breaker', layer: 'control', cell: [3, 2], name: 'Circuit breaker', icon: 'gate',
      owns: ['project level'],
      desc: 'Argo Rollouts or Flagger judge the canary. A project-level breaker pauses promotions when rollouts fail.' },

    // L3 Supply chain
    { id: 'lockfile', layer: 'supply', cell: [0, 0], name: 'Lockfile verifier', icon: 'check',
      owns: ['baseline pack'],
      desc: 'aether ci verify checks resolved lockfile entries against the baseline policy pack. There is no dependency proxy.' },
    { id: 'attestor', layer: 'supply', cell: [1, 0], name: 'Attestor', icon: 'shield',
      owns: ['OIDC verify', 'materials check'],
      desc: "Verifies the CI's OIDC claims and cross-checks build materials against the verified lockfiles.",
      code: { key: 'twoStageBuild', lang: 'text', name: 'Build trust: two-stage' } },
    { id: 'sbom', layer: 'supply', cell: [2, 0], name: 'SBOM', icon: 'doc',
      owns: ['Syft', 'reconcile'],
      desc: 'Syft runs on the artifact and the SBOM is checked against the lockfiles. Any mismatch is a finding.' },
    { id: 'provenance', layer: 'supply', cell: [3, 0], name: 'Provenance', icon: 'chain',
      owns: ['SLSA v1', 'in-toto'],
      desc: 'SLSA v1 provenance as in-toto attestations, recording whether Aether ran the build or the team brought their own.' },
    { id: 'signer', layer: 'supply', cell: [3, 1], name: 'Signer', icon: 'key',
      owns: ['Fulcio identity'],
      desc: 'Signs with a per-tenant Fulcio identity, and only after policy at artifact.sign allows it.',
      code: { key: 'byoSign', lang: 'sh', name: 'BYO build' } },
    { id: 'rekor', layer: 'supply', cell: [4, 1], name: 'Rekor', icon: 'store',
      desc: 'The transparency log: the public-good instance by default, or a private one per tenant.' },
    { id: 'vuln', layer: 'supply', cell: [1, 2], name: 'Vulnerability registry', icon: 'scan',
      owns: ['Grype', 'OSV · GHSA · NVD'],
      desc: 'Grype matches stored SBOMs against OSV, GHSA and NVD, and again on every new advisory.' },
    { id: 'reach', layer: 'supply', cell: [2, 2], name: 'Reachability', icon: 'scan',
      owns: ['govulncheck'],
      desc: 'govulncheck for Go and import checks for JS and Python. Anything else is "unknown".' },
    { id: 'vex', layer: 'supply', cell: [3, 2], name: 'VEX', icon: 'doc',
      owns: ['OpenVEX'],
      desc: 'Only evidence-backed "not reachable" becomes an OpenVEX not_affected statement.' },
    { id: 'registry', layer: 'supply', cell: [4, 2], name: 'Team OCI registry', icon: 'store',
      owns: ['referrers'],
      desc: "Image, attestation, SBOM and signature stay in the team's own registry as OCI referrers." },

    // L4 Front door
    { id: 'dev', layer: 'front', cell: [0, 0], name: 'Developers', icon: 'human',
      desc: 'People sign in with OIDC or SSO and come in through the web UI or the CLI.' },
    { id: 'webui', layer: 'front', cell: [1, 0], name: 'Web UI', icon: 'env',
      owns: ['changes · contracts · audit'],
      desc: 'Web first, with tabs for Changes, Contracts, Supply chain, Deploys & Environments, and Audit.' },
    { id: 'mcp', layer: 'front', cell: [3, 0], name: 'Managed MCP server', icon: 'door',
      owns: ['repo · project · org'],
      desc: 'One endpoint per repo, project and org. Every call passes the agent.action hook and is logged.',
      code: { key: 'mcpReadTools', lang: 'text', name: 'MCP read tools' } },
    { id: 'agents', layer: 'front', cell: [4, 0], name: 'Agents', icon: 'agent',
      desc: 'Claude Code, Codex, Cursor or any MCP client, acting for a person with short-lived tokens.' },
    { id: 'cli', layer: 'front', cell: [1, 1], name: 'CLI', icon: 'term',
      owns: ['aether init'],
      desc: 'Mirrors every step of the web flow: init, ci verify, sign, verify, mock up, seed, sandbox.' },
    { id: 'api', layer: 'front', cell: [2, 1], name: 'API', icon: 'svc',
      owns: ['Protobuf', 'gRPC + Connect'],
      desc: 'Protobuf is the source of truth. gRPC and Connect are served, and REST is generated.' },
    { id: 'runtime', layer: 'front', cell: [3, 1], name: 'Agent runtime', icon: 'ctrl',
      owns: ["the team's model key"],
      desc: "Stateless hosted workers run the agent loop with the team's model key. Aether does not host models." },
    { id: 'ask', layer: 'front', cell: [2, 2], name: 'Ask Aether', icon: 'chat',
      desc: 'Questions about a change, answered with the same MCP tools and plain-language reasons.' },
    { id: 'review', layer: 'front', cell: [3, 2], name: 'Review agent', icon: 'agent',
      owns: ['comments, no gate'],
      desc: 'Reviews a PR with specs, schemas, tests, policy and exposure. It comments; policy decides the merge.' }
  ];
  var C = {};
  COMPS.forEach(function (c) { C[c.id] = c; });

  /* ---------------------------------------------------------------------- */
  /* Wires inside a plane. via: waypoints; oa/ob: end offsets; ls: label side */
  /* ---------------------------------------------------------------------- */
  var WIRES = [
    // L1
    { from: 'breaking', to: 'schema', ev: 'schema.break.detected' },
    { from: 'schema', to: 'mock', ev: 'schema.version.published' },
    { from: 'catalog', to: 'mock', ev: 'thirdparty.spec.updated' },
    { from: 'schema', to: 'seed', ev: 'schema.version.published', via: [[770, 400]], lab: [872, 408] },
    { from: 'tests', to: 'spec', ev: 'spec.criterion.uncovered' },
    { from: 'tests', to: 'nats', ev: 'test.coverage.reported', via: [[170, 525], [740, 525]], ob: [-30, 0], lab: [420, 533] },
    { from: 'seed', to: 'nats', ev: 'seed.set.built', via: [[1070, 525], [800, 525]], ob: [30, 0], lab: [960, 533] },
    { from: 'nats', to: 'changelog', ev: 'aether.acme.>' },
    { from: 'nats', to: 'projectors', ev: 'aether.acme.>' },
    // L2
    { from: 'ci', to: 'policy', ev: 'deps.lockfile' },
    { from: 'bundles', to: 'policy', ev: 'policy.bundle.published' },
    { from: 'sandbox', to: 'netiso', ev: 'sandbox.started', lab: [420, 458] },
    { from: 'netiso', to: 'policy', ev: 'sandbox.egress', via: [[470, 275], [734, 275]], ob: [-36, 0], lab: [600, 283] },
    { from: 'exposure', to: 'rebuilder', ev: 'P0 to P3' },
    { from: 'rebuilder', to: 'policy', ev: 'rebuild.automerge', via: [[1070, 275], [806, 275]], ob: [36, 0], lab: [940, 283] },
    { from: 'policy', to: 'gitops', ev: 'policy.decision.made', ls: 'c', lab: [770, 520] },
    { from: 'gitops', to: 'breaker', ev: 'deploy.rollout.failed' },
    // L3
    { from: 'lockfile', to: 'attestor', ev: 'deps.lockfile.verified' },
    { from: 'attestor', to: 'sbom', ev: 'build.admitted' },
    { from: 'sbom', to: 'provenance', ev: 'sbom.generated' },
    { from: 'provenance', to: 'signer', ev: 'artifact.attested' },
    { from: 'signer', to: 'rekor', ev: 'rekor_uuid', lab: [1206, 458] },
    { from: 'signer', to: 'registry', ev: 'artifact.signed', via: [[1070, 525], [1370, 525]], lab: [1220, 533] },
    { from: 'sbom', to: 'vuln', ev: 'sbom.generated', via: [[770, 530], [470, 530]], lab: [784, 380] },
    { from: 'vuln', to: 'reach', ev: 'vuln.matched' },
    { from: 'reach', to: 'vex', ev: 'not_affected' },
    { from: 'vex', to: 'registry', ev: 'vuln.vex.issued' },
    // L4
    { from: 'dev', to: 'webui', ev: 'OIDC / SSO' },
    { from: 'dev', to: 'cli', ev: 'aether init', via: [[170, 400]], lab: [244, 408] },
    { from: 'webui', to: 'api', ev: 'gRPC + Connect', via: [[770, 150]], lab: [620, 208] },
    { from: 'cli', to: 'api', ev: 'REST' },
    { from: 'agents', to: 'mcp', ev: 'MCP tools' },
    { from: 'runtime', to: 'mcp', ev: 'MCP tools', ls: 'l' },
    { from: 'api', to: 'ask', ev: 'question' },
    { from: 'review', to: 'runtime', ev: 'agent loop' },
    { from: 'ask', to: 'runtime', ev: 'agent loop', via: [[920, 650], [920, 400]], lab: [934, 560] }
  ];

  /* Cross-layer edges: each end shows as a port chip on its plane edge.
     fs/ts = side (top|bottom), fx/tx = the gap column the line runs in. */
  var CROSS = [
    { from: 'ci', to: 'tests', ev: 'test.run.completed', fs: 'bottom', fx: 320, ts: 'top', tx: 320 },
    { from: 'ci', to: 'attestor', ev: 'build.reported', fs: 'bottom', fx: 320, ts: 'top', tx: 470 },
    { from: 'breaking', to: 'policy', ev: 'schema.break.detected', fs: 'top', fx: 470, ts: 'top', tx: 770 },
    { from: 'vuln', to: 'exposure', ev: 'vuln.matched', fs: 'bottom', fx: 470, ts: 'top', tx: 1220 },
    { from: 'mcp', to: 'projectors', ev: 'context.search', fs: 'top', fx: 1070, ts: 'bottom', tx: 1070 },
    { from: 'mcp', to: 'policy', ev: 'agent.action', fs: 'top', fx: 1070, ts: 'top', tx: 770 },
    { from: 'mcp', to: 'sandbox', ev: 'sandbox.start', fs: 'top', fx: 1070, ts: 'top', tx: 320 }
  ];
  /* Edges to things outside the four layers (customer-owned or global). */
  var EXT = [
    { node: 'nats', dir: 'in', who: 'team SCM', ev: 'change.opened', side: 'bottom', gx: 770 },
    { node: 'gitops', dir: 'out', who: 'team env repo', ev: 'deploy.promotion.proposed', side: 'bottom', gx: 770 },
    { node: 'rebuilder', dir: 'out', who: 'team SCM', ev: 'rebuild.proposed', side: 'bottom', gx: 1220 },
    { node: 'exposure', dir: 'in', who: 'team cluster', ev: 'runtime.inventory.reported', side: 'top', gx: 1370 },
    { node: 'lockfile', dir: 'in', who: 'team CI', ev: 'aether ci verify', side: 'top', gx: 170 },
    { node: 'vuln', dir: 'in', who: 'global feeds', ev: 'advisory.published', side: 'bottom', gx: 470 },
    { node: 'review', dir: 'out', who: 'team SCM', ev: 'review.posted', side: 'bottom', gx: 1070 }
  ];

  function wkey(w) { return w.from + '>' + w.to; }
  function xkey(x) { return 'x:' + x.node + ':' + x.ev; }

  /* ---------------------------------------------------------------------- */
  /* Runs                                                                    */
  /* span: [node, edge key or '', role, kind, message, duration]            */
  /* ---------------------------------------------------------------------- */
  function spans(list) {
    var t = 0;
    return list.map(function (s) {
      var d = s[5] || 2, o = { n: s[0], e: s[1] || null, r: s[2], kind: s[3], msg: s[4], t: t, d: d };
      t += d;
      return o;
    });
  }
  var RUNS = [
    { id: 'change', kind: 'flow', label: 'A change, end to end', title: 'A change, end to end',
      outcome: 'one MR · traced from push to rollout',
      note: 'Each step is an event the next one picks up, so the log can trace any deploy back to the MR that caused it.',
      spans: spans([
        ['nats', 'x:nats:change.opened', 'flow', 'change.opened', 'MR !142 on payments-api lands on the event stream'],
        ['schema', '', 'flow', 'schema.version.published', 'orders.openapi.yaml, compat backward, no breaking findings'],
        ['mock', 'schema>mock', 'flow', 'mock.bundle.built', 'WireMock mappings as a signed OCI bundle'],
        ['lockfile', 'x:lockfile:aether ci verify', 'flow', 'deps.lockfile.verified', 'go.sum checked against the baseline policy pack'],
        ['tests', 'ci>tests', 'flow', 'test.run.completed', 'JUnit uploaded by the report-tests phase', 3],
        ['tests', 'tests>nats', 'flow', 'test.coverage.reported', 'patch coverage and the lines still missing'],
        ['review', 'x:review:review.posted', 'flow', 'review.posted', 'comments on !142, without blocking the merge', 3],
        ['policy', '', 'flow', 'policy.decision.made', 'change.merge: allow, reasons stored'],
        ['nats', '', 'flow', 'change.merged', '!142 merged to main'],
        ['attestor', 'ci>attestor', 'flow', 'build.reported', 'image digest from the team CI, OIDC claims verified'],
        ['provenance', 'sbom>provenance', 'flow', 'artifact.attested', 'SLSA v1 provenance as in-toto'],
        ['signer', 'provenance>signer', 'flow', 'artifact.signed', 'per-tenant Fulcio identity, logged in Rekor'],
        ['gitops', 'x:gitops:deploy.promotion.proposed', 'flow', 'deploy.promotion.proposed', 'a PR to the env repo bumps the digest'],
        ['gitops', '', 'record', 'deploy.promotion.completed', 'Argo CD rolls it out and the cluster agent reports health', 3]
      ]) },
    { id: 'advisory', kind: 'flow', label: 'An advisory becomes a rebuild PR', title: 'An advisory becomes a rebuild PR',
      outcome: 'no ticket · the fix ships like any change',
      note: 'Nobody files a ticket. The fix takes the same path as any change, and it merges itself only because policy allows it.',
      spans: spans([
        ['vuln', 'x:vuln:advisory.published', 'flow', 'advisory.published', 'a GHSA advisory on the _global feed'],
        ['vuln', 'sbom>vuln', 'flow', 'vuln.matched', 'Grype re-matches the stored SBOMs'],
        ['reach', 'vuln>reach', 'flow', 'vuln.matched', 'reachable, according to govulncheck'],
        ['exposure', 'vuln>exposure', 'flow', 'vuln.matched', 'P1 · CVSS 8.1 · prod · handles PII · reachable(govulncheck)', 3],
        ['rebuilder', 'exposure>rebuilder', 'flow', 'rebuild.proposed', 'a PR bumps the lockfile and links a generated spec'],
        ['tests', '', 'flow', 'test.run.completed', 'tests run with mocks and seeds', 3],
        ['review', 'x:review:review.posted', 'flow', 'review.posted', 'review attached to the rebuild PR'],
        ['policy', 'rebuilder>policy', 'flow', 'policy.decision.made', 'rebuild.automerge: allow'],
        ['rebuilder', 'x:rebuilder:rebuild.proposed', 'flow', 'rebuild.merged', 'merges itself because policy allows it'],
        ['signer', '', 'flow', 'artifact.signed', 'the rebuilt image is signed'],
        ['gitops', 'x:gitops:deploy.promotion.proposed', 'record', 'deploy.promotion.proposed', 'the fix heads for prod through the env repo']
      ]) },
    { id: 'agent', kind: 'flow', label: 'An agent works through MCP', title: 'An agent works through MCP',
      outcome: 'same front door · same hooks · same log',
      note: 'The agent gets no side door. Every call passes the agent.action hook and is logged with the person it acts for.',
      spans: spans([
        ['mcp', 'agents>mcp', 'flow', 'context.search', 'Claude Code asks what touches orders'],
        ['policy', 'mcp>policy', 'flow', 'agent.action', 'the hook allows the read and the call is logged'],
        ['projectors', 'mcp>projectors', 'flow', 'context.search', 'graph half always, semantic half with the org key'],
        ['mcp', '', 'flow', 'tests.for_files', 'which tests cover the files it will touch'],
        ['sandbox', 'mcp>sandbox', 'flow', 'sandbox.started', 'a sandbox in the team cloud, with seeds and mocks', 3],
        ['mcp', '', 'flow', 'change.open', 'a PR with the Aether-Spec trailer'],
        ['nats', 'x:nats:change.opened', 'flow', 'change.opened', 'on behalf of the person who delegated the agent'],
        ['review', 'x:review:review.posted', 'record', 'review.posted', 'the review agent uses the same MCP tools']
      ]) },
    { id: 'breaking', kind: 'fault', label: 'A breaking schema change', title: 'A breaking schema change',
      protect: ['mock', 'seed'],
      outcome: 'blast radius · 1 MR · v1 mocks and seeds untouched',
      note: 'The break cannot merge without a contract owner. Publishing a new major keeps v1 alive for everyone who depends on it.',
      spans: spans([
        ['nats', 'x:nats:change.opened', 'origin', 'change.opened', 'MR !142 removes a field from orders.openapi.yaml'],
        ['breaking', 'breaking>schema', 'detect', 'schema.break.detected', 'oasdiff: breaking under compat backward'],
        ['policy', 'breaking>policy', 'contain', 'policy.decision.made', 'change.merge: deny, needs a contract owner'],
        ['webui', '', 'contain', 'policy.explain', 'the fix shows on the MR: bump to a new major, keep v1'],
        ['changelog', 'nats>changelog', 'record', 'policy.decision.made', 'the deny and its reasons, hash-chained'],
        ['schema', '', 'recover', 'schema.version.published', '2.0.0 published next to v1', 3]
      ]) },
    { id: 'tamper', kind: 'fault', label: 'A tampered build', title: 'A tampered build',
      protect: ['rekor', 'registry'],
      outcome: 'blast radius · 1 build · nothing signed',
      note: 'Nothing gets signed. A bad build can produce bad bytes, but it cannot make them look legitimate.',
      spans: spans([
        ['attestor', 'ci>attestor', 'origin', 'build.reported', 'a digest from a build that pulled a swapped package'],
        ['sbom', '', 'detect', 'sbom.generated', 'one package is not in go.sum'],
        ['attestor', '', 'contain', 'build.rejected', 'materials do not match the verified lockfile'],
        ['policy', '', 'contain', 'policy.decision.made', 'build.admit: deny'],
        ['changelog', '', 'record', 'build.rejected', 'reasons logged in the hash chain'],
        ['signer', '', 'contain', 'artifact.sign', 'never reached, nothing to sign']
      ]) },
    { id: 'canary', kind: 'fault', label: 'A bad canary', title: 'A bad canary',
      protect: [],
      outcome: 'blast radius · 1 canary · promotions paused',
      note: 'Aether does not query metrics. Argo Rollouts judges the canary, the project breaker pauses promotions, and a person resets it.',
      spans: spans([
        ['gitops', 'x:gitops:deploy.promotion.proposed', 'origin', 'deploy.promotion.proposed', 'payments-api heads for prod'],
        ['gitops', '', 'origin', 'deploy.rollout.failed', 'Argo Rollouts canary analysis failed', 3],
        ['breaker', 'gitops>breaker', 'detect', 'deploy.breaker.tripped', 'the project breaker opens'],
        ['policy', '', 'contain', 'policy.decision.made', 'deploy.promote: deny while the breaker is open'],
        ['changelog', '', 'record', 'deploy.breaker.tripped', 'failure and trip are in the log'],
        ['breaker', '', 'recover', 'deploy.breaker.reset', 'reset by a person after a look', 3]
      ]) },
    { id: 'egress', kind: 'fault', label: 'An agent reaches for the internet', title: 'An agent reaches for the internet',
      protect: [],
      outcome: 'blast radius · 1 sandbox · nothing left it',
      note: 'Sandboxes can reach only mocks and declared hosts. The request fails closed and leaves a record.',
      spans: spans([
        ['sandbox', 'mcp>sandbox', 'origin', 'sandbox.started', 'an agent sandbox with seeds and mocks'],
        ['netiso', 'sandbox>netiso', 'detect', 'sandbox.egress', 'a request to a host nobody declared'],
        ['policy', 'netiso>policy', 'contain', 'policy.decision.made', 'sandbox.egress: deny'],
        ['netiso', '', 'contain', 'sandbox.egress', 'only mocks and declared hosts are reachable'],
        ['changelog', '', 'record', 'policy.decision.made', 'logged with the agent and the person it acts for'],
        ['sandbox', '', 'recover', 'sandbox.stopped', 'the agent finished against the mocks', 3]
      ]) }
  ];
  var RUN = {};
  RUNS.forEach(function (r) { RUN[r.id] = r; });
  var ROLES_FAULT = ['origin', 'detect', 'contain', 'recover', 'record'];

  /* ---------------------------------------------------------------------- */
  /* Derived geometry                                                        */
  /* ---------------------------------------------------------------------- */
  function route(w) {
    var a = cell(C[w.from].cell), b = cell(C[w.to].cell);
    if (w.oa) a = [a[0] + w.oa[0], a[1] + w.oa[1]];
    if (w.ob) b = [b[0] + w.ob[0], b[1] + w.ob[1]];
    var pts = [a].concat(w.via || [], [b]);
    if (!w.via && a[0] !== b[0] && a[1] !== b[1]) {
      var mx = (a[0] + b[0]) / 2;
      pts = [a, [mx, a[1]], [mx, b[1]], b];
    }
    return pts;
  }
  // Pull the start and the end in so arrows meet the ring port, not its center.
  function trimPts(pts, ra, rb) {
    var p = pts.map(function (q) { return q.slice(); });
    function pull(i, j, r) {
      var dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      p[i][0] += dx / L * r; p[i][1] += dy / L * r;
    }
    pull(0, 1, ra); pull(p.length - 1, p.length - 2, rb);
    return p;
  }
  function pathD(pts) {
    return pts.map(function (q, i) { return (i ? 'L' : 'M') + Math.round(q[0]) + ' ' + Math.round(q[1]); }).join(' ');
  }
  // Event plate anchor: [x, y, side] where side c = centered above the anchor, r = right of it, l = left of it.
  function plateAt(w, pts) {
    if (w.lab) return [w.lab[0], w.lab[1], w.ls || (w.lab && isVerticalAt(pts, w.lab) ? 'r' : 'c')];
    var s = pts.length > 2 ? [pts[1], pts[2]] : [pts[0], pts[1]];
    if (s[0][0] === s[1][0]) {
      // Near the upper end: the card of the lower node stands up over the middle of the gap.
      var sd = w.ls || 'r', top = Math.min(s[0][1], s[1][1]);
      return [s[0][0] + (sd === 'l' ? -14 : 14), Math.min(top + 80, (s[0][1] + s[1][1]) / 2 + 16), sd];
    }
    return [(s[0][0] + s[1][0]) / 2, s[0][1] + (pts.length > 2 ? 8 : 58), 'c'];
  }
  function isVerticalAt(pts, lab) {
    for (var i = 0; i < pts.length - 1; i++) {
      if (pts[i][0] === pts[i + 1][0] && Math.abs(pts[i][0] - lab[0]) < 20) return true;
    }
    return false;
  }

  // Ports per layer.
  // Mono glyphs are about 0.6em wide; top chips are drawn larger (far edge).
  function portWidth(a, b, side) {
    var f = side === 'top' ? [20, 19] : [17, 16];
    return Math.max(a.length * f[0], b.length * f[1]) * 0.61 + 32;
  }
  function buildPorts(layer) {
    var list = [];
    CROSS.forEach(function (x) {
      var fl = C[x.from].layer, tl = C[x.to].layer;
      if (fl === layer) list.push({ key: wkey(x), node: x.from, dir: 'out', side: x.fs, gx: x.fx, other: tl, ev: x.ev, target: x.to });
      if (tl === layer) list.push({ key: wkey(x), node: x.to, dir: 'in', side: x.ts, gx: x.tx, other: fl, ev: x.ev, target: x.from });
    });
    EXT.forEach(function (x) {
      if (C[x.node].layer === layer) list.push({ key: xkey(x), node: x.node, dir: x.dir, side: x.side, gx: x.gx, other: null, who: x.who, ev: x.ev });
    });
    list.forEach(function (p) {
      p.head = (p.dir === 'in' ? 'from ' : 'to ') + (p.other ? LAYER[p.other].tag + ' ' + LAYER[p.other].name : p.who) + ' ↗';
      p.w = portWidth(p.head, p.ev, p.side);
    });
    // Ports that leave the same node on the same side get their own lane,
    // so an in and an out line never share a column or a jog.
    var lanes = {};
    list.forEach(function (p) {
      var k = p.node + ':' + p.side;
      p.lane = lanes[k] = (lanes[k] == null ? 0 : lanes[k] + 1);
    });
    ['top', 'bottom'].forEach(function (side) {
      var row = list.filter(function (p) { return p.side === side; }).sort(function (a, b) { return a.gx - b.gx; });
      row.forEach(function (p, i) {
        var min = i ? row[i - 1].x + (row[i - 1].w + p.w) / 2 + 14 : p.w / 2 + 6;
        p.x = Math.max(p.gx, min);
      });
      if (row.length) {
        var last = row[row.length - 1], over = last.x + last.w / 2 - (PW - 6);
        if (over > 0) row.forEach(function (p) { p.x -= over; });
      }
    });
    list.forEach(function (p) {
      var c0 = cell(C[p.node].cell), top = p.side === 'top', dl = p.lane * 26;
      var n = [c0[0] + dl, c0[1]], gx = p.gx + dl;
      var m = top ? 40 + p.lane * 16 : PH - 40 - p.lane * 16, edge = top ? 0 : PH;
      var y1 = top ? Math.max(n[1] - 125 - p.lane * 16, m) : Math.min(n[1] + 125 + p.lane * 16, m);
      var pts = [n, [n[0], y1]];
      if (gx !== n[0]) pts.push([gx, y1]);
      if (y1 !== m) pts.push([gx, m]);
      if (p.x !== gx) pts.push([p.x, m]);
      pts.push([p.x, edge]);
      if (p.dir === 'in') pts.reverse();
      p.pts = pts;
    });
    return list;
  }
  var PORTS = {};
  ORDER.forEach(function (l) { PORTS[l] = buildPorts(l); });

  function compsOf(layer) { return COMPS.filter(function (c) { return c.layer === layer; }); }
  function wiresOf(layer) { return WIRES.filter(function (w) { return C[w.from].layer === layer; }); }

  /* ---------------------------------------------------------------------- */
  /* DOM helpers                                                             */
  /* ---------------------------------------------------------------------- */
  function h(tag, cls, attrs, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function s(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    return e;
  }
  function icon(name, size) {
    var g = s('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', focusable: 'false', 'class': 'ax-ic' });
    g.appendChild(s('path', { d: IC[name] || IC.svc }));
    return g;
  }
  function layerLabel(l) { return LAYER[l].tag + ' ' + LAYER[l].name; }

  function codeFor(c) {
    if (!c.code) return null;
    var src = (window.AETHER.contracts || {})[c.code.key];
    if (!src) return null;
    if (c.code.from) {
      var lines = src.split('\n'), out = [], on = false;
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf(c.code.from) === 0) on = true;
        else if (on && c.code.to && lines[i].indexOf(c.code.to) === 0) break;
        if (on) out.push(lines[i]);
      }
      if (out.length) src = out.join('\n');
    }
    return src;
  }

  /* ---------------------------------------------------------------------- */
  /* Init                                                                    */
  /* ---------------------------------------------------------------------- */
  function init() {
    var mount = document.getElementById('explorer-mount');
    if (!mount || !window.AETHER) return;
    var Site = window.Site || null;
    var q = new URLSearchParams(location.search);
    var reduced = q.get('motion') === 'reduce' || !!(Site && Site.prefersReducedMotion && Site.prefersReducedMotion());
    if (q.get('motion') === 'reduce') document.documentElement.classList.add('ax-motion-reduce');

    // Deep dive cards are taller (owned resources), so the open camera tilts
    // less there: the plane opens up and cards stop covering plates and ports.
    var CLOSED_CAM = { pitch: 58, yaw: -38 }, OPEN_CAM = { pitch: 48, yaw: 0 }, DEEP_CAM = { pitch: 34, yaw: 0 };
    function openCam() { return S.depth === 'deep' ? DEEP_CAM : OPEN_CAM; }
    var S = {
      view: q.get('view') === '2d' ? '2d' : '3d',
      depth: ({ '30s': '30s', '5min': '5min', deep: 'deep', 'deep dive': 'deep' })[q.get('depth')] || '5min',
      open: LAYER[q.get('layer')] ? q.get('layer') : null,
      focus: C[q.get('comp')] ? q.get('comp') : null,
      run: null, step: 0, hover: null, playing: false, hop: null, speed: 1,
      hoverPlane: null,
      cam: { pitch: CLOSED_CAM.pitch, yaw: CLOSED_CAM.yaw, zoom: 1, x: 0, y: 0 },
      d2zoom: 1
    };
    if (S.focus) S.open = C[S.focus].layer;
    if (RUN[q.get('run')]) {
      S.run = RUN[q.get('run')];
      var st = parseInt(q.get('step'), 10);
      S.step = isNaN(st) ? 0 : Math.max(0, Math.min(S.run.spans.length - 1, st - 1));
      if (q.get('hop') === '1' && S.step > 0) {
        var la = C[S.run.spans[S.step - 1].n].layer, lb = C[S.run.spans[S.step].n].layer;
        if (la !== lb) S.hop = { from: la, to: lb, ev: S.run.spans[S.step].kind, frozen: true };
      }
      S.open = C[S.run.spans[S.step].n].layer;
      if (S.depth === '30s') S.depth = '5min';
    }
    if (S.open && S.depth === '30s') S.depth = '5min';
    // 30s is the four-layer summary, which is drawn in the flat view.
    if (S.depth === '30s') S.view = '2d';
    if (S.open) { S.cam.pitch = openCam().pitch; S.cam.yaw = openCam().yaw; }

    mount.classList.remove('mount-empty');
    mount.textContent = '';

    var root = h('div', 'ax' + (reduced ? ' ax-still' : ''));
    root.classList.add('ax-instant');
    mount.appendChild(root);

    /* ---- stage frame ---- */
    var stage = h('div', 'ax-stage panel');
    root.appendChild(stage);

    var top = h('div', 'ax-top');
    stage.appendChild(top);
    var topL = h('div', 'ax-top-group');
    top.appendChild(topL);
    var viewGroup = h('div', 'pill-group', { role: 'group', 'aria-label': 'View' });
    var b3d = h('button', 'pill', { type: 'button', 'aria-pressed': 'true' }, '3D');
    var b2d = h('button', 'pill', { type: 'button', 'aria-pressed': 'false' }, '2D diagram');
    viewGroup.appendChild(b3d); viewGroup.appendChild(b2d);
    topL.appendChild(viewGroup);
    var depthGroup = h('div', 'pill-group ax-depth', { role: 'group', 'aria-label': 'Depth' });
    var depthBtns = {};
    [['30s', '30s'], ['5min', '5min'], ['deep', 'deep dive']].forEach(function (d) {
      var b = h('button', 'pill', { type: 'button', 'aria-pressed': 'false' }, d[1]);
      b.addEventListener('click', function () { setDepth(d[0]); });
      depthBtns[d[0]] = b;
      depthGroup.appendChild(b);
    });
    topL.appendChild(depthGroup);
    var hint = h('span', 'ax-hint mono', null, 'drag to tilt · ctrl+scroll to zoom · click a component');
    top.appendChild(hint);
    var playRing = h('span', 'spectral-ring ax-play-ring');
    var playStory = h('button', 'btn ax-play', { type: 'button' }, '▶ Play the story');
    playRing.appendChild(playStory);
    top.appendChild(playRing);

    var canvas = h('div', 'ax-canvas');
    stage.appendChild(canvas);

    /* ---- 3D stack ---- */
    var stk = h('div', 'ax-stk st-closed', { role: 'region', 'aria-label': 'Architecture cube. Four layers; open one to see its components. With this region focused, the mouse wheel zooms.', tabindex: '0' });
    canvas.appendChild(stk);
    var scene = h('div', 'ax-scene');
    scene.style.width = PW + 'px'; scene.style.height = PH + 'px';
    scene.style.marginLeft = (-PW / 2) + 'px'; scene.style.marginTop = (-PH / 2) + 'px';
    stk.appendChild(scene);

    var P = {};      // per layer: plane parts
    ORDER.forEach(function (l, li) { P[l] = buildPlane(l, li); scene.appendChild(P[l].el); });

    var hopDot = h('div', 'ax-hop', { 'aria-hidden': 'true' });
    scene.appendChild(hopDot);
    var hopCap = h('div', 'ax-hopcap mono', { 'aria-hidden': 'true' });
    stk.appendChild(hopCap);

    var labels = h('div', 'ax-labels');
    stk.appendChild(labels);
    var labelBtns = {};
    ORDER.forEach(function (l, i) {
      var L = LAYER[l];
      var b = h('button', 'ax-label ax-l' + i + ' ' + L.cls, { type: 'button', 'aria-label': 'Open ' + layerLabel(l) + ': ' + L.line });
      b.appendChild(h('span', 'ax-label-k mono', null, L.tag + ' · ' + L.name.toUpperCase()));
      b.appendChild(h('span', 'ax-label-sum', null, L.line));
      b.appendChild(h('span', 'ax-label-go mono', null, 'open layer →'));
      b.addEventListener('click', function () { openLayer(l); });
      b.addEventListener('mouseenter', function () { S.hoverPlane = l; paintPlanes(); });
      b.addEventListener('mouseleave', function () { S.hoverPlane = null; paintPlanes(); });
      labels.appendChild(b);
      labelBtns[l] = b;
    });

    var crumb = h('div', 'ax-crumb');
    var backBtn = h('button', 'btn-chip', { type: 'button' }, '← back to the cube');
    backBtn.addEventListener('click', function () { closeLayer(); });
    crumb.appendChild(backBtn);
    var crumbGroup = h('div', 'pill-group', { role: 'group', 'aria-label': 'Layers' });
    var crumbBtns = {};
    ORDER.forEach(function (l) {
      var b = h('button', 'pill', { type: 'button', 'aria-pressed': 'false' }, layerLabel(l));
      b.addEventListener('click', function () { openLayer(l); });
      crumbBtns[l] = b;
      crumbGroup.appendChild(b);
    });
    crumb.appendChild(crumbGroup);
    stk.appendChild(crumb);

    var zoomBar = h('div', 'ax-zoom pill-group', { role: 'group', 'aria-label': 'Camera' });
    var zFlat = h('button', 'pill', { type: 'button' }, 'flat');
    var zOut = h('button', 'pill', { type: 'button', 'aria-label': 'Zoom out' }, '−');
    var zIn = h('button', 'pill', { type: 'button', 'aria-label': 'Zoom in' }, '+');
    var zReset = h('button', 'pill', { type: 'button' }, 'reset');
    [zFlat, zOut, zIn, zReset].forEach(function (b) { zoomBar.appendChild(b); });
    stk.appendChild(zoomBar);
    zFlat.addEventListener('click', function () { S.cam.pitch = 0; S.cam.yaw = 0; paintCam(); });
    zOut.addEventListener('click', function () { S.cam.zoom = Math.max(0.7, S.cam.zoom / 1.25); paintCam(); });
    zIn.addEventListener('click', function () { S.cam.zoom = Math.min(3, S.cam.zoom * 1.25); paintCam(); });
    zReset.addEventListener('click', function () { resetCam(); paintCam(); });

    /* mobile list (open layer on a narrow screen) */
    var mlist = h('div', 'ax-mlist');
    canvas.appendChild(mlist);

    /* ---- 2D ---- */
    var d2wrap = h('div', 'ax-d2wrap');
    var d2 = h('div', 'ax-d2', { tabindex: '0', role: 'region', 'aria-label': 'Flat diagram of the whole platform' });
    d2wrap.appendChild(d2);
    var d2ctl = h('div', 'ax-d2ctl pill-group', { role: 'group', 'aria-label': 'Diagram zoom' });
    var d2in = h('button', 'pill', { type: 'button', 'aria-label': 'Zoom in' }, '+');
    var d2out = h('button', 'pill', { type: 'button', 'aria-label': 'Zoom out' }, '−');
    var d2fit = h('button', 'pill', { type: 'button' }, 'fit width');
    d2ctl.appendChild(d2in); d2ctl.appendChild(d2out); d2ctl.appendChild(d2fit);
    d2wrap.appendChild(d2ctl);
    canvas.appendChild(d2wrap);
    d2in.addEventListener('click', function () { S.d2zoom = Math.min(2.4, S.d2zoom + 0.35); paint(); });
    d2out.addEventListener('click', function () { S.d2zoom = Math.max(1, S.d2zoom - 0.35); paint(); });
    d2fit.addEventListener('click', function () { S.d2zoom = 1; paint(); });

    /* ---- trays ---- */
    var trays = h('div', 'ax-trays');
    var runBtns = {};
    [['flow', 'flows ›'], ['fault', 'break it ›']].forEach(function (t) {
      var row = h('div', 'ax-tray ax-tray-' + t[0], { role: 'group', 'aria-label': t[0] === 'flow' ? 'Flows' : 'Break it' });
      row.appendChild(h('span', 'ax-tray-k mono', { 'aria-hidden': 'true' }, t[1]));
      RUNS.filter(function (r) { return r.kind === t[0]; }).forEach(function (r) {
        var b = h('button', 'btn-chip ax-run-btn', { type: 'button', 'aria-pressed': 'false' }, r.label);
        b.addEventListener('click', function () { play(r.id); });
        runBtns[r.id] = b;
        row.appendChild(b);
      });
      trays.appendChild(row);
    });

    /* ---- foot (detail or trace) ---- */
    // The trace (or the detail block) sits right under the stage; the trays close the frame.
    var foot = h('div', 'ax-foot');
    stage.appendChild(foot);
    stage.appendChild(trays);

    /* ---- screen reader text ---- */
    var live = h('p', 'sr-only', { 'aria-live': 'polite', 'aria-atomic': 'true' });
    root.appendChild(live);
    root.appendChild(buildTextList());

    /* ------------------------------------------------------------------ */
    /* Plane builder                                                       */
    /* ------------------------------------------------------------------ */
    function buildPlane(l, li) {
      var L = LAYER[l];
      var el = h('div', 'ax-plane ' + L.cls);
      var svg = s('svg', { 'class': 'ax-psvg', viewBox: '0 0 ' + PW + ' ' + PH, 'aria-hidden': 'true', focusable: 'false' });
      var defs = s('defs');
      var mk = s('marker', { id: 'ax-a-' + l, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' });
      mk.appendChild(s('path', { d: 'M0 0 L10 5 L0 10 z', 'class': 'ax-mk' }));
      defs.appendChild(mk);
      svg.appendChild(defs);
      var gz = s('g', { 'class': 'ax-zones' }), gw = s('g', { 'class': 'ax-wires' }), gp = s('g', { 'class': 'ax-plines' }),
        gn = s('g', { 'class': 'ax-nodes' });
      [gz, gp, gw, gn].forEach(function (g) { svg.appendChild(g); });
      el.appendChild(svg);

      L.zones.forEach(function (z) {
        var a = cell([z.cells[0], z.cells[1]]), b = cell([z.cells[2], z.cells[3]]);
        var x = a[0] - 140, y = a[1] - 115, w = b[0] - a[0] + 140 + (z.padR || 140), hh = b[1] - a[1] + 190 + (z.padB || 0);
        var g = s('g', { 'class': 'ax-zone ax-tone-' + z.tone });
        g.appendChild(s('rect', { x: x, y: y, width: w, height: hh, rx: 20 }));
        gz.appendChild(g);
        // The label stands up like the plates (flat text on the tilted plane reads as slanted).
        var zl = h('span', 'ax-zlabel mono ax-tone-' + z.tone, { 'aria-hidden': 'true' });
        z.label.split('|').forEach(function (t, i) { zl.appendChild(h('span', i ? 'ax-zone-sub' : 'ax-zone-k', null, t)); });
        zl.style.left = (x + 18) + 'px'; zl.style.top = (y + hh - 14) + 'px';
        el.appendChild(zl);
      });

      var wires = {}, plates = {}, ports = {}, plines = {}, cards = {}, nodes = {}, glows = {}, rings = {};
      wiresOf(l).forEach(function (w) {
        var pts = route(w), k = wkey(w);
        var path = s('path', { d: pathD(trimPts(pts, 14, 16)), 'class': 'ax-wire', 'marker-end': 'url(#ax-a-' + l + ')' });
        var comet = s('path', { d: pathD(trimPts(pts, 14, 16)), 'class': 'ax-comet', pathLength: '100' });
        gw.appendChild(path); gw.appendChild(comet);
        wires[k] = { path: path, comet: comet };
        var pa = plateAt(w, pts);
        var plate = h('span', 'ax-ev mono ax-ev-' + pa[2], null, w.ev);
        plate.style.left = pa[0] + 'px'; plate.style.top = pa[1] + 'px';
        el.appendChild(plate);
        plates[k] = plate;
      });
      PORTS[l].forEach(function (p) {
        var line = s('path', { d: pathD(p.pts), 'class': 'ax-pline' });
        gp.appendChild(line);
        plines[p.key] = line;
        var tag = p.other ? 'button' : 'span';
        var pe = h(tag, 'ax-port mono ax-port-' + p.side + (p.other ? ' ' + LAYER[p.other].cls : ' ax-port-ext'),
          p.other ? { type: 'button', 'aria-label': p.head.replace(' ↗', '') + ': ' + p.ev + '. Open ' + layerLabel(p.other) } : null);
        pe.appendChild(h('span', 'ax-port-h', null, p.head));
        pe.appendChild(h('span', 'ax-port-ev', null, p.ev));
        pe.style.left = p.x + 'px';
        pe.style.top = (p.side === 'top' ? 0 : PH) + 'px';
        if (p.other) {
          pe.addEventListener('click', function (e) { e.stopPropagation(); if (moved) return; S.focus = null; openLayer(p.other, p.target); });
        }
        el.appendChild(pe);
        ports[p.key] = pe;
      });
      compsOf(l).forEach(function (c) {
        var xy = cell(c.cell);
        var n = s('circle', { cx: xy[0], cy: xy[1], r: 28, 'class': 'ax-node' });
        gn.appendChild(n);
        nodes[c.id] = n;
        var glow = h('span', 'ax-glow', { 'aria-hidden': 'true' });
        glow.style.left = xy[0] + 'px'; glow.style.top = xy[1] + 'px';
        el.appendChild(glow);
        glows[c.id] = glow;
        var ring = h('span', 'ax-ring', { 'aria-hidden': 'true' });
        ring.style.left = xy[0] + 'px'; ring.style.top = xy[1] + 'px';
        el.appendChild(ring);
        rings[c.id] = ring;
        var card = h('button', 'ax-card', { type: 'button', 'aria-label': c.name + '. ' + c.desc });
        card.style.left = xy[0] + 'px'; card.style.top = xy[1] + 'px';
        var badge = h('span', 'ax-badge mono', { 'aria-hidden': 'true' });
        card.appendChild(badge);
        card.appendChild(icon(c.icon, 24));
        card.appendChild(h('span', 'ax-name', null, c.name));
        // Deep dive: the resources a component owns hang under its name,
        // inside the card, so they never cover a wire or an event plate.
        if (c.owns && c.owns.length) {
          card.appendChild(h('span', 'ax-own mono', { 'aria-hidden': 'true' }, 'owns ' + c.owns.join(' · ')));
        }
        card.addEventListener('click', function (e) {
          e.stopPropagation();
          if (moved) return;
          pick(c.id);
        });
        el.appendChild(card);
        cards[c.id] = { el: card, badge: badge };
      });
      var tag = h('span', 'ax-ptag mono', { 'aria-hidden': 'true' }, L.tag + ' · ' + L.name.toUpperCase());
      el.appendChild(tag);

      el.addEventListener('click', function () {
        if (moved || S.hop) return;
        if (S.open !== l) openLayer(l);
      });
      el.addEventListener('keydown', function (e) {
        if ((e.key === 'Enter' || e.key === ' ') && e.target === el && S.open !== l) { e.preventDefault(); openLayer(l); }
      });
      el.addEventListener('mouseenter', function () { if (!S.open) { S.hoverPlane = l; paintPlanes(); } });
      el.addEventListener('mouseleave', function () { if (S.hoverPlane === l) { S.hoverPlane = null; paintPlanes(); } });
      return { el: el, i: li, wires: wires, plates: plates, ports: ports, plines: plines, cards: cards, nodes: nodes, glows: glows, rings: rings };
    }

    function buildTextList() {
      var box = h('div', 'sr-only');
      box.appendChild(h('h3', null, null, 'The four layers as text'));
      ORDER.slice().reverse().forEach(function (l) {
        box.appendChild(h('h4', null, null, layerLabel(l) + ': ' + LAYER[l].line));
        var ul = h('ul');
        compsOf(l).forEach(function (c) { ul.appendChild(h('li', null, null, c.name + ': ' + c.desc)); });
        box.appendChild(ul);
        var wl = h('ul');
        wiresOf(l).forEach(function (w) { wl.appendChild(h('li', null, null, C[w.from].name + ' to ' + C[w.to].name + ': ' + w.ev)); });
        PORTS[l].forEach(function (p) {
          if (p.dir === 'out') wl.appendChild(h('li', null, null, C[p.node].name + ' ' + p.head.replace(' ↗', '') + ': ' + p.ev));
        });
        box.appendChild(wl);
      });
      return box;
    }

    /* ------------------------------------------------------------------ */
    /* State changes                                                       */
    /* ------------------------------------------------------------------ */
    var timer = null, moved = false, scale = 1, narrow = false, visible = true, resumeOnShow = false;

    function resetCam() {
      var c = S.open ? openCam() : CLOSED_CAM;
      S.cam.pitch = c.pitch; S.cam.yaw = c.yaw; S.cam.zoom = 1; S.cam.x = 0; S.cam.y = 0;
    }
    function openLayer(l, focusId) {
      if (S.view === '2d') S.view = '3d';
      if (S.depth === '30s') S.depth = '5min';
      var was = S.open;
      S.open = l;
      if (focusId) S.focus = focusId;
      else if (S.focus && C[S.focus].layer !== l) S.focus = null;
      if (was !== l || !was) resetCam();
      paint();
      writeUrl();
    }
    function closeLayer() {
      stopRun(true);
      S.open = null; S.focus = null;
      resetCam();
      paint();
      writeUrl();
    }
    function pick(id) {
      if (S.run) stopRun(true);
      S.focus = S.focus === id ? null : id;
      paint();
      writeUrl();
    }
    function setDepth(d) {
      var wasDeep = S.depth === 'deep';
      S.depth = d;
      if (S.open && wasDeep !== (d === 'deep')) S.cam.pitch = openCam().pitch;
      if (d === '30s') {
        if (S.run) stopRun(true);
        S.view = '2d'; S.open = null; S.focus = null; resetCam();
      }
      paint();
      writeUrl();
    }
    function setView(v) {
      S.view = v;
      if (v === '3d' && S.depth === '30s') S.depth = '5min';
      paint();
      writeUrl();
    }
    b3d.addEventListener('click', function () { setView('3d'); });
    b2d.addEventListener('click', function () { setView('2d'); });
    playStory.addEventListener('click', function () { play('change'); });

    function clearTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    function play(id) {
      clearTimer();
      S.run = RUN[id]; S.step = 0; S.hover = null; S.hop = null; S.focus = null;
      if (S.depth === '30s') S.depth = '5min';
      S.open = C[S.run.spans[0].n].layer;
      resetCam();
      S.playing = !reduced;
      paint();
      writeUrl();
      announce();
      tick();
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
    function stopRun(silent) {
      var id = S.run && S.run.id;
      clearTimer();
      S.run = null; S.step = 0; S.playing = false; S.hop = null; S.hover = null;
      if (!silent) {
        var inRoot = root.contains(document.activeElement);
        paint(); writeUrl();
        if (inRoot && id && runBtns[id]) runBtns[id].focus({ preventScroll: true });
      }
    }
    function tick() {
      clearTimer();
      if (!S.run || !S.playing || !visible) return;
      var sp = S.run.spans;
      if (S.step >= sp.length - 1) { S.playing = false; paint(); return; }
      var a = C[sp[S.step].n].layer, b = C[sp[S.step + 1].n].layer;
      timer = setTimeout(function () {
        if (a === b || reduced) { advance(); return; }
        S.hop = { from: a, to: b, ev: sp[S.step + 1].kind };
        paint();
        timer = setTimeout(function () { S.hop = null; advance(); }, 1900 / S.speed);
      }, 2600 / S.speed);
    }
    function advance() {
      S.step += 1;
      S.open = C[S.run.spans[S.step].n].layer;
      paint();
      announce();
      writeUrl();
      tick();
    }
    function scrub(n) {
      if (!S.run) return;
      clearTimer();
      S.playing = false; S.hop = null; S.hover = null;
      S.step = Math.max(0, Math.min(S.run.spans.length - 1, n));
      S.open = C[S.run.spans[S.step].n].layer;
      paint();
      announce();
      writeUrl();
    }
    function togglePlay() {
      if (!S.run) return;
      if (S.step >= S.run.spans.length - 1) { play(S.run.id); return; }
      S.playing = !S.playing; S.hop = null;
      paint();
      if (S.playing) tick(); else clearTimer();
    }
    function announce() {
      if (!S.run) { live.textContent = ''; return; }
      var sp = S.run.spans[S.step], c = C[sp.n];
      live.textContent = 'Event ' + (S.step + 1) + ' of ' + S.run.spans.length + '. ' + sp.kind + ' at ' + c.name + ', ' +
        layerLabel(c.layer) + ': ' + sp.msg + '.' + (S.step === S.run.spans.length - 1 ? ' ' + S.run.outcome + '. ' + S.run.note : '');
    }
    function writeUrl() {
      try {
        var u = new URL(location.href), p = u.searchParams;
        ['layer', 'comp', 'run', 'step', 'view', 'depth', 'hop'].forEach(function (k) { p.delete(k); });
        if (S.view === '2d') p.set('view', '2d');
        if (S.depth !== '5min') p.set('depth', S.depth === 'deep' ? 'deep' : S.depth);
        if (S.run) { p.set('run', S.run.id); p.set('step', String(S.step + 1)); }
        else if (S.focus) p.set('comp', S.focus);
        else if (S.open) p.set('layer', S.open);
        var str = u.pathname + (p.toString() ? '?' + p.toString() : '') + u.hash;
        if (str !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', str);
      } catch (e) { /* file:// or old browser: the state still works, just not in the URL */ }
    }

    /* ------------------------------------------------------------------ */
    /* Paint                                                               */
    /* ------------------------------------------------------------------ */
    function runState() {
      var r = S.run, o = { nodeRole: {}, edgeRole: {}, touched: {}, cur: -1, curSpan: null, done: false };
      if (!r) return o;
      r.spans.slice(0, S.step + 1).forEach(function (p) { o.nodeRole[p.n] = p.r; if (p.e) o.edgeRole[p.e] = p.r; });
      r.spans.forEach(function (p) {
        o.touched[p.n] = 1;
        if (p.e && p.e.indexOf('x:') !== 0) p.e.split('>').forEach(function (n) { o.touched[n] = 1; });
      });
      o.cur = S.hover != null ? S.hover : S.step;
      o.curSpan = r.spans[o.cur];
      o.done = S.step >= r.spans.length - 1;
      return o;
    }

    function camTransform() {
      var c = S.cam;
      if (S.hop || !S.open) {
        var pitch = S.hop ? CLOSED_CAM.pitch : c.pitch, yaw = S.hop ? CLOSED_CAM.yaw : c.yaw, z = S.hop ? 1 : c.zoom;
        return 'translateY(10px) scale(' + (scale * 0.72 * z).toFixed(4) + ') rotateX(' + pitch + 'deg) rotateZ(' + yaw + 'deg)';
      }
      return 'translate(' + c.x + 'px, ' + (20 + c.y) + 'px) scale(' + (scale * c.zoom).toFixed(4) + ') rotateX(' + c.pitch + 'deg) rotateZ(' + c.yaw + 'deg)';
    }
    function paintCam() {
      scene.style.transform = camTransform();
      var pitch = (S.hop || !S.open) ? CLOSED_CAM.pitch : S.cam.pitch, yaw = (S.hop || !S.open) ? CLOSED_CAM.yaw : S.cam.yaw;
      scene.style.setProperty('--bill', 'rotateZ(' + (-yaw) + 'deg) rotateX(' + (-pitch) + 'deg)');
    }

    function paintPlanes() {
      var open = S.hop ? null : S.open, D = open ? ORDER.indexOf(open) : -1;
      ORDER.forEach(function (l, i) {
        var p = P[l], isOpen = open === l, lit = S.hop && (S.hop.from === l || S.hop.to === l);
        var z = open ? (isOpen ? 0 : (i - D) * 480) : i * LIFT + (S.hoverPlane === l && !S.hop ? 30 : 0);
        p.el.style.transform = 'translateZ(' + z + 'px)';
        p.el.style.opacity = open && !isOpen ? '0' : (S.hop && !lit ? '0.3' : '1');
        p.el.style.pointerEvents = open && !isOpen ? 'none' : 'auto';
        p.el.classList.toggle('is-open', isOpen);
        p.el.classList.toggle('is-hover', !open && S.hoverPlane === l);
        p.el.classList.toggle('hop-lit', !!lit);
        if (!open && !S.hop) {
          p.el.setAttribute('role', 'button');
          p.el.setAttribute('tabindex', '0');
          p.el.setAttribute('aria-label', 'Open ' + layerLabel(l));
        } else {
          p.el.removeAttribute('role'); p.el.removeAttribute('tabindex'); p.el.removeAttribute('aria-label');
        }
        labelBtns[l].classList.toggle('is-hover', S.hoverPlane === l);
      });
    }

    function paint3d(R) {
      var open = S.hop ? null : S.open;
      stk.classList.toggle('st-open', !!open);
      stk.classList.toggle('st-closed', !open);
      stk.classList.toggle('is-hop', !!S.hop);
      paintPlanes();
      paintCam();
      var lit = !!S.run;
      ORDER.forEach(function (l) {
        var p = P[l], isOpen = open === l;
        compsOf(l).forEach(function (c) {
          var role = R.nodeRole[c.id], prot = R.done && S.run && (S.run.protect || []).indexOf(c.id) >= 0;
          var isCur = R.curSpan && R.curSpan.n === c.id && !S.hop;
          var dim = (lit && !role && !prot && !R.touched[c.id]) || (!lit && S.focus && S.focus !== c.id);
          var n = p.nodes[c.id];
          n.setAttribute('r', isOpen ? 12 : 28);
          setRole(n, prot ? 'protect' : role);
          n.classList.toggle('is-dim', !!(lit && !role && !R.touched[c.id]));
          var card = p.cards[c.id];
          setRole(card.el, prot ? 'protect' : role);
          card.el.classList.toggle('is-cur', !!isCur);
          card.el.classList.toggle('is-sel', S.focus === c.id);
          card.el.classList.toggle('is-dim', !!dim);
          card.el.setAttribute('aria-pressed', S.focus === c.id ? 'true' : 'false');
          card.el.tabIndex = isOpen ? 0 : -1;
          card.badge.textContent = prot ? 'protected' : (role || '');
          p.glows[c.id].classList.toggle('is-on', !!(role || prot) && isOpen);
          setRole(p.glows[c.id], prot ? 'protect' : role);
          p.rings[c.id].classList.toggle('is-on', !!isCur && isOpen);
          setRole(p.rings[c.id], role);
        });
        wiresOf(l).forEach(function (w) {
          var k = wkey(w), role = R.edgeRole[k], wi = p.wires[k];
          var isCur = R.curSpan && R.curSpan.e === k && !S.hop;
          var related = !lit && S.focus && (w.from === S.focus || w.to === S.focus);
          setRole(wi.path, role || (related ? 'hl' : null));
          wi.path.classList.toggle('is-flow', !!role);
          wi.path.classList.toggle('is-dim', !!((lit && !role) || (!lit && S.focus && !related)));
          wi.comet.classList.toggle('is-on', !!isCur);
          var pl = p.plates[k];
          setRole(pl, role || (related ? 'hl' : null));
          pl.classList.toggle('is-dim', !!((lit && !role) || (!lit && S.focus && !related)));
        });
        PORTS[l].forEach(function (pt) {
          var role = R.edgeRole[pt.key];
          var related = !lit && S.focus && pt.node === S.focus;
          var line = p.plines[pt.key], chip = p.ports[pt.key];
          setRole(line, role || (related ? 'hl' : null));
          line.classList.toggle('is-flow', !!role);
          line.classList.toggle('is-dim', !!((lit && !role) || (!lit && S.focus && !related)));
          setRole(chip, role || (related ? 'hl' : null));
          chip.classList.toggle('is-dim', !!((lit && !role) || (!lit && S.focus && !related)));
          if (chip.tagName === 'BUTTON') chip.tabIndex = isOpen ? 0 : -1;
        });
      });
      // hop
      if (S.hop) {
        hopDot.style.setProperty('--za', ORDER.indexOf(S.hop.from) * LIFT + 'px');
        hopDot.style.setProperty('--zb', ORDER.indexOf(S.hop.to) * LIFT + 'px');
        hopDot.className = 'ax-hop is-on' + (S.hop.frozen ? ' is-frozen' : '');
        // restart the animation for each hop
        void hopDot.offsetWidth;
        hopCap.textContent = '';
        var a = h('span', 'ax-hc ' + LAYER[S.hop.from].cls, null, layerLabel(S.hop.from));
        var ev = h('span', 'ax-hc-ev', null, S.hop.ev + ' →');
        var b = h('span', 'ax-hc ' + LAYER[S.hop.to].cls, null, layerLabel(S.hop.to));
        hopCap.appendChild(a); hopCap.appendChild(ev); hopCap.appendChild(b);
        hopCap.classList.add('is-on');
      } else {
        hopDot.className = 'ax-hop';
        hopCap.classList.remove('is-on');
      }
      ORDER.forEach(function (l) { crumbBtns[l].setAttribute('aria-pressed', S.open === l ? 'true' : 'false'); });
    }

    function setRole(elm, role) {
      if (role) elm.setAttribute('data-role', role); else elm.removeAttribute('data-role');
    }

    function paintMobileList(R) {
      mlist.textContent = '';
      if (!(narrow && S.view === '3d' && S.open && !S.hop)) return;
      var l = S.open;
      var head = h('div', 'ax-ml-head ' + LAYER[l].cls);
      head.appendChild(h('span', 'ax-ml-k mono', null, LAYER[l].tag + ' · ' + LAYER[l].name.toUpperCase()));
      mlist.appendChild(head);
      var ul = h('ul', 'ax-ml ' + LAYER[l].cls);
      compsOf(l).forEach(function (c) {
        var li = h('li');
        var role = R.nodeRole[c.id], prot = R.done && S.run && (S.run.protect || []).indexOf(c.id) >= 0;
        var b = h('button', 'ax-card ax-ml-card', { type: 'button', 'aria-pressed': S.focus === c.id ? 'true' : 'false', 'data-fk': 'ml-' + c.id });
        setRole(b, prot ? 'protect' : role);
        if (R.curSpan && R.curSpan.n === c.id) b.classList.add('is-cur');
        if (S.focus === c.id) b.classList.add('is-sel');
        if ((S.run && !role && !prot && !R.touched[c.id]) || (!S.run && S.focus && S.focus !== c.id)) b.classList.add('is-dim');
        if (prot || role) b.appendChild(h('span', 'ax-badge mono', null, prot ? 'protected' : role));
        b.appendChild(icon(c.icon, 20));
        b.appendChild(h('span', 'ax-name', null, c.name));
        b.addEventListener('click', function () { pick(c.id); });
        li.appendChild(b);
        var outs = h('ul', 'ax-ml-outs');
        wiresOf(l).forEach(function (w) {
          if (w.from !== c.id) return;
          var o = h('li', 'mono', null, '→ ' + w.ev + ' · ' + C[w.to].name);
          if (R.edgeRole[wkey(w)]) setRole(o, R.edgeRole[wkey(w)]);
          outs.appendChild(o);
        });
        PORTS[l].forEach(function (pt) {
          if (pt.node !== c.id) return;
          var txt = (pt.dir === 'in' ? '← ' : '→ ') + pt.ev + ' · ' + pt.head.replace(' ↗', '');
          if (pt.other) {
            var lb = h('button', 'ax-ml-port mono ' + LAYER[pt.other].cls, { type: 'button', 'data-fk': 'mlp-' + pt.key + '-' + pt.dir }, txt + ' ↗');
            lb.addEventListener('click', function () { openLayer(pt.other, pt.target); });
            var li2 = h('li'); li2.appendChild(lb);
            if (R.edgeRole[pt.key]) setRole(lb, R.edgeRole[pt.key]);
            outs.appendChild(li2);
          } else {
            var o2 = h('li', 'mono ax-ml-ext', null, txt);
            if (R.edgeRole[pt.key]) setRole(o2, R.edgeRole[pt.key]);
            outs.appendChild(o2);
          }
        });
        if (outs.children.length) li.appendChild(outs);
        ul.appendChild(li);
      });
      mlist.appendChild(ul);
    }

    /* ---- 2D diagram ---- */
    var HX = 1.42, CW = 210, CH = 72, GX = 70, KE = 70, PANEL = PH + KE + 40, PGAP = 90, D2W = Math.round(PW * HX + 140);
    function d2pos(id) {
      var c = C[id], xy = cell(c.cell), i = ORDER.indexOf(c.layer);
      return [GX + xy[0] * HX, i * (PANEL + PGAP) + KE + xy[1]];
    }
    function splitName(nm) {
      if (nm.length <= 17) return [nm];
      var w = nm.split(' '), a = '';
      while (w.length && (a + ' ' + w[0]).trim().length <= 17) a = (a + ' ' + w.shift()).trim();
      return [a, w.join(' ')];
    }
    function txt(parent, x, y, cls, t, anchor) {
      var e = s('text', { x: x, y: y, 'class': cls, 'text-anchor': anchor || null });
      e.textContent = t;
      parent.appendChild(e);
      return e;
    }
    function paint2d(R) {
      d2.textContent = '';
      if (S.view !== '2d') return;
      if (S.depth === '30s') { paint2dSummary(); return; }
      var H2 = ORDER.length * (PANEL + PGAP);
      var svg = s('svg', { viewBox: '0 0 ' + D2W + ' ' + H2, 'class': 'ax-d2svg', role: 'img', 'aria-label': 'The whole platform as one diagram: four layer panels, every component and every event.' });
      svg.style.width = (S.d2zoom * 100) + '%';
      var defs = s('defs');
      ['', '-on'].forEach(function (sfx) {
        var mk = s('marker', { id: 'ax-d2a' + sfx, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
        mk.appendChild(s('path', { d: 'M0 0 L10 5 L0 10 z', 'class': 'ax-mk' + sfx }));
        defs.appendChild(mk);
      });
      var pat = s('pattern', { id: 'ax-d2g', width: '48', height: '48', patternUnits: 'userSpaceOnUse' });
      pat.appendChild(s('path', { d: 'M48 0 H0 V48', 'class': 'ax-d2grid' }));
      defs.appendChild(pat);
      svg.appendChild(defs);
      var bg = s('rect', { x: 0, y: 0, width: D2W, height: H2, fill: 'url(#ax-d2g)' });
      bg.addEventListener('click', function () { if (S.focus) { S.focus = null; paint(); } });
      svg.appendChild(bg);
      var lit = !!S.run;

      ORDER.forEach(function (l, i) {
        var L = LAYER[l], y0 = i * (PANEL + PGAP);
        var g = s('g', { 'class': 'ax-d2panel ' + L.cls });
        g.appendChild(s('rect', { x: 14, y: y0, width: D2W - 28, height: PANEL, rx: 22, 'class': 'ax-d2frame' }));
        txt(g, 40, y0 + 34, 'ax-d2title', L.tag + ' · ' + L.name.toUpperCase());
        txt(g, 40 + (L.tag.length + L.name.length + 3) * 13.5 + 24, y0 + 34, 'ax-d2sum', L.line);
        L.zones.forEach(function (z) {
          var a = cell([z.cells[0], z.cells[1]]), b = cell([z.cells[2], z.cells[3]]);
          var x = GX + (a[0] - 140) * HX, y = y0 + KE + a[1] - 115, w = (b[0] - a[0] + 140 + (z.padR || 140)) * HX, hh = b[1] - a[1] + 190 + (z.padB || 0);
          var zg = s('g', { 'class': 'ax-zone ax-tone-' + z.tone });
          zg.appendChild(s('rect', { x: x, y: y, width: w, height: hh, rx: 20 }));
          var parts = z.label.split('|');
          parts.forEach(function (t, k) { txt(zg, x + 18, y + 28 + k * 20, k ? 'ax-zone-sub' : 'ax-zone-k', t); });
          g.appendChild(zg);
        });
        svg.appendChild(g);
      });

      // internal wires (plate boxes are kept so port lines can step around them)
      var plateBox = {};
      WIRES.forEach(function (w) {
        var k = wkey(w), role = R.edgeRole[k];
        var pts = route(w).map(function (q) { var i = ORDER.indexOf(C[w.from].layer); return [GX + q[0] * HX, i * (PANEL + PGAP) + KE + q[1]]; });
        // trim to the card edges
        function tr(a, b, extra) {
          var dx = b[0] - a[0], dy = b[1] - a[1];
          return Math.abs(dx) >= Math.abs(dy) ? [a[0] + Math.sign(dx) * (CW / 2 + extra), a[1]] : [a[0], a[1] + Math.sign(dy) * (CH / 2 + extra)];
        }
        var tp = pts.map(function (q) { return q.slice(); });
        tp[0] = tr(pts[0], pts[1], 0);
        tp[tp.length - 1] = tr(pts[pts.length - 1], pts[pts.length - 2], 4);
        var related = !lit && S.focus && (w.from === S.focus || w.to === S.focus);
        var on = role || (related ? 'hl' : null);
        var g = s('g', { 'class': 'ax-d2wire' + (((lit && !role) || (!lit && S.focus && !related)) ? ' is-dim' : '') });
        var path = s('path', { d: pathD(tp), 'class': 'ax-wire', 'marker-end': on ? 'url(#ax-d2a-on)' : 'url(#ax-d2a)' });
        setRole(path, on);
        if (R.curSpan && R.curSpan.e === k) path.classList.add('is-cur');
        g.appendChild(path);
        var sg = tp.length > 2 ? [tp[1], tp[2]] : [tp[0], tp[1]];
        var horiz = sg[0][1] === sg[1][1];
        var mx = (sg[0][0] + sg[1][0]) / 2, my = (sg[0][1] + sg[1][1]) / 2, wd = w.ev.length * 7.9 + 16;
        var px = horiz ? mx - wd / 2 : mx + 10, py = horiz ? my - 32 : my - 13;
        var pl = C[w.from].layer;
        (plateBox[pl] = plateBox[pl] || []).push([px, px + wd, py, py + 25]);
        var pr = s('rect', { x: px, y: py, width: wd, height: 25, rx: 6, 'class': 'ax-d2plate' });
        setRole(pr, on);
        g.appendChild(pr);
        txt(g, px + 8, py + 17, 'ax-d2ev' + (on ? ' is-on' : ''), w.ev);
        svg.appendChild(g);
      });

      // ports as dashed chips on the panel edges
      ORDER.forEach(function (l, i) {
        var y0 = i * (PANEL + PGAP);
        var chipX = {};
        ['top', 'bottom'].forEach(function (side) {
          var row = PORTS[l].filter(function (pt) { return pt.side === side; }).map(function (pt) {
            var label = pt.head.replace(' ↗', '') + ' · ' + pt.ev;
            return { pt: pt, wd: label.length * 7.6 + 34, x: GX + pt.x * HX };
          }).sort(function (a, b) { return a.x - b.x; });
          row.forEach(function (c, k) {
            var min = k ? row[k - 1].x + (row[k - 1].wd + c.wd) / 2 + 12 : c.wd / 2 + 24;
            c.x = Math.max(c.x, min);
          });
          if (row.length) {
            var last = row[row.length - 1], over = last.x + last.wd / 2 - (D2W - 24);
            if (over > 0) row.forEach(function (c) { c.x -= over; });
          }
          row.forEach(function (c) { chipX[c.pt.key] = c.x; });
        });
        PORTS[l].forEach(function (pt) {
          var role = R.edgeRole[pt.key], related = !lit && S.focus && pt.node === S.focus, on = role || (related ? 'hl' : null);
          var n = d2pos(pt.node), label = pt.head.replace(' ↗', '') + ' · ' + pt.ev, wd = label.length * 7.6 + 34;
          var cx = chipX[pt.key];
          var topSide = pt.side === 'top', cy = topSide ? y0 + 46 : y0 + PANEL - 34;
          var sideX = n[0] + CW / 2 + 24;
          var ya = topSide ? y0 + KE + 4 : n[1], yb = topSide ? n[1] : y0 + PANEL - 52;
          (plateBox[l] || []).forEach(function (b) {
            if (sideX > b[0] - 8 && sideX < b[1] + 8 && yb > b[2] && ya < b[3]) sideX = b[1] + 16;
          });
          var d = topSide
            ? 'M' + cx + ' ' + (cy + 26) + ' V' + (y0 + KE + 4) + ' H' + sideX + ' V' + n[1] + ' H' + (n[0] + CW / 2 + 4)
            : 'M' + (n[0] + CW / 2) + ' ' + n[1] + ' H' + sideX + ' V' + (y0 + PANEL - 52) + ' H' + cx + ' V' + cy;
          var g = s('g', { 'class': 'ax-d2port' + (((lit && !role) || (!lit && S.focus && !related)) ? ' is-dim' : '') + (pt.other ? ' ' + LAYER[pt.other].cls : ' ax-port-ext') });
          var ln = s('path', { d: d, 'class': 'ax-d2pline' });
          setRole(ln, on);
          g.appendChild(ln);
          var chip = s('g', pt.other ? { 'class': 'ax-d2chip', role: 'button', tabindex: '0', 'data-fk': 'chip-' + pt.key + '-' + pt.dir, 'aria-label': label + '. Go to ' + C[pt.target].name } : { 'class': 'ax-d2chip' });
          var r = s('rect', { x: cx - wd / 2, y: cy, width: wd, height: 26, rx: 7 });
          setRole(r, on);
          chip.appendChild(r);
          txt(chip, cx - wd / 2 + 10, cy + 17.5, 'ax-d2chip-t', label + (pt.other ? ' ↗' : ''));
          if (pt.other) {
            var go = function () { S.focus = pt.target; paint(); scrollD2To(pt.target); };
            chip.addEventListener('click', go);
            chip.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
          }
          g.appendChild(chip);
          svg.appendChild(g);
        });
      });

      // cards
      COMPS.forEach(function (c) {
        var xy = d2pos(c.id), role = R.nodeRole[c.id], prot = R.done && S.run && (S.run.protect || []).indexOf(c.id) >= 0;
        var sel = S.focus === c.id;
        var dim = lit ? !(role || prot || R.touched[c.id]) : (S.focus && !sel);
        var g = s('g', { 'class': 'ax-d2card ' + LAYER[c.layer].cls + (dim ? ' is-dim' : '') + (sel ? ' is-sel' : ''), role: 'button', tabindex: '0', 'data-fk': 'card-' + c.id, 'aria-label': c.name + '. ' + c.desc });
        var r = s('rect', { x: xy[0] - CW / 2, y: xy[1] - CH / 2, width: CW, height: CH, rx: 12, 'class': 'ax-d2box' });
        setRole(r, prot ? 'protect' : role);
        if (R.curSpan && R.curSpan.n === c.id) r.classList.add('is-cur');
        g.appendChild(r);
        g.appendChild(s('rect', { x: xy[0] - CW / 2, y: xy[1] - CH / 2, width: 5, height: CH, rx: 2, 'class': 'ax-d2acc' }));
        var ic = s('svg', { x: xy[0] - CW / 2 + 16, y: xy[1] - 12, width: 24, height: 24, viewBox: '0 0 24 24', 'class': 'ax-ic' });
        ic.appendChild(s('path', { d: IC[c.icon] || IC.svc }));
        g.appendChild(ic);
        var lines = splitName(c.name);
        lines.forEach(function (t, k) { txt(g, xy[0] - CW / 2 + 50, xy[1] + 6 + (k - (lines.length - 1) / 2) * 20, 'ax-d2name', t); });
        if (prot || role) {
          var bt = prot ? 'protected' : role;
          var bg2 = s('rect', { x: xy[0] - CW / 2 + 12, y: xy[1] - CH / 2 - 12, width: bt.length * 8 + 16, height: 22, rx: 11, 'class': 'ax-d2badge' });
          setRole(bg2, prot ? 'protect' : role);
          g.appendChild(bg2);
          var bt2 = txt(g, xy[0] - CW / 2 + 20, xy[1] - CH / 2 + 3, 'ax-d2badge-t', bt);
          setRole(bt2, prot ? 'protect' : role);
        }
        var go = function () { pick(c.id); };
        g.addEventListener('click', go);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        svg.appendChild(g);
      });
      d2.appendChild(svg);
    }
    function scrollD2To(id) {
      var svg = d2.querySelector('svg');
      if (!svg) return;
      var p = d2pos(id), r = svg.getBoundingClientRect().width / D2W;
      d2.scrollTo({ top: p[1] * r - d2.clientHeight / 2, left: p[0] * r - d2.clientWidth / 2, behavior: reduced ? 'auto' : 'smooth' });
    }
    function paint2dSummary() {
      var W2 = 1400, H2 = 640;
      var pos = { data: [260, 150], control: [700, 320], supply: [260, 490], front: [1140, 320] };
      var GE = [['data', 'control', 'facts and context'], ['control', 'supply', 'build.reported'], ['supply', 'control', 'vuln.matched'],
        ['front', 'control', 'agent.action'], ['front', 'data', 'context.search']];
      var svg = s('svg', { viewBox: '0 0 ' + W2 + ' ' + H2, 'class': 'ax-d2svg ax-d2sum-svg', role: 'img', 'aria-label': 'Four layers and how they talk: data feeds the control plane, the control plane and the supply chain trade builds and matches, the front door calls into the control plane and reads context from data.' });
      svg.style.width = '100%';
      var defs = s('defs');
      var mk = s('marker', { id: 'ax-d2a', viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' });
      mk.appendChild(s('path', { d: 'M0 0 L10 5 L0 10 z', 'class': 'ax-mk' }));
      defs.appendChild(mk);
      svg.appendChild(defs);
      GE.forEach(function (e, i) {
        var a = pos[e[0]], b = pos[e[1]], off = (e[0] === 'supply' && e[1] === 'control') ? 18 : (e[0] === 'control' && e[1] === 'supply' ? -18 : 0);
        var ax = a[0] + off, bx = b[0] + off;
        var d = 'M' + ax + ' ' + a[1] + ' L' + bx + ' ' + b[1];
        var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy);
        var sx = ax + dx / L * 150, sy = a[1] + dy / L * 60, ex = bx - dx / L * 160, ey = b[1] - dy / L * 64;
        svg.appendChild(s('path', { d: 'M' + sx + ' ' + sy + ' L' + ex + ' ' + ey, 'class': 'ax-wire', 'marker-end': 'url(#ax-d2a)' }));
        var mx = (sx + ex) / 2, my = (sy + ey) / 2 + off * 0.9, wd = e[2].length * 8.4 + 16;
        svg.appendChild(s('rect', { x: mx - wd / 2, y: my - 13, width: wd, height: 25, rx: 6, 'class': 'ax-d2plate' }));
        txt(svg, mx - wd / 2 + 8, my + 4, 'ax-d2ev', e[2]);
        void i;
        void d;
      });
      ORDER.forEach(function (l) {
        var L = LAYER[l], p = pos[l];
        var g = s('g', { 'class': 'ax-d2card ax-d2big ' + L.cls, role: 'button', tabindex: '0', 'data-fk': 'big-' + l, 'aria-label': 'Open ' + layerLabel(l) + ': ' + L.line });
        g.appendChild(s('rect', { x: p[0] - 150, y: p[1] - 58, width: 300, height: 116, rx: 16, 'class': 'ax-d2box ax-d2bigbox' }));
        txt(g, p[0] - 126, p[1] - 18, 'ax-d2title', L.tag);
        txt(g, p[0] - 126, p[1] + 16, 'ax-d2bigname', L.name);
        var go = function () { setView('3d'); openLayer(l); };
        g.addEventListener('click', go);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        svg.appendChild(g);
      });
      d2.appendChild(svg);
    }

    /* ---- foot ---- */
    function chipBtn(text, cls, fn, attrs) {
      var b = h('button', 'btn-chip' + (cls ? ' ' + cls : ''), Object.assign({ type: 'button' }, attrs || {}), text);
      b.addEventListener('click', fn);
      return b;
    }
    function codeBlock(c) {
      var src = codeFor(c);
      if (!src) return null;
      var fig = h('figure', 'codeblock ax-code');
      var cap = h('figcaption', 'codeblock-head');
      cap.appendChild(h('span', 'codeblock-name', null, c.code.name));
      fig.appendChild(cap);
      var pre = h('pre', 'code', { 'data-lang': c.code.lang === 'text' ? null : c.code.lang });
      var code = h('code');
      var lang = c.code.lang === 'text' ? null : c.code.lang;
      if (lang && Site && Site.highlightText) code.innerHTML = Site.highlightText(src, lang);
      else code.textContent = src;
      pre.appendChild(code);
      fig.appendChild(pre);
      return fig;
    }
    function paintFoot(R) {
      foot.textContent = '';
      var r = S.run;
      if (r) {
        var isFault = r.kind === 'fault';
        var box = h('div', 'ax-trace' + (isFault ? ' is-fault' : ''));
        var head = h('div', 'ax-trace-head');
        head.appendChild(h('span', 'ax-k mono', null, isFault ? 'trace · fault injected' : 'trace · interaction flow'));
        head.appendChild(chipBtn('close', '', function () { stopRun(); }, { 'data-fk': 'close' }));
        box.appendChild(head);
        var left = h('div', 'ax-trace-l');
        left.appendChild(h('h3', 'ax-title display', null, r.title));
        var player = h('div', 'ax-player');
        player.appendChild(chipBtn('◀', '', function () { scrub(S.step - 1); }, { 'aria-label': 'Previous event', 'data-fk': 'prev' }));
        player.appendChild(chipBtn(R.done ? 'replay' : (S.playing ? 'pause' : 'play'), 'ax-pp', togglePlay, { 'data-fk': 'pp' }));
        player.appendChild(chipBtn('▶', '', function () { scrub(S.step + 1); }, { 'aria-label': 'Next event', 'data-fk': 'next' }));
        var sp = h('div', 'pill-group', { role: 'group', 'aria-label': 'Speed' });
        [0.5, 1, 2].forEach(function (v) {
          var b = h('button', 'pill', { type: 'button', 'aria-pressed': S.speed === v ? 'true' : 'false', 'data-fk': 'speed-' + v }, v + 'x');
          b.addEventListener('click', function () { S.speed = v; paint(); if (S.playing) tick(); });
          sp.appendChild(b);
        });
        player.appendChild(sp);
        left.appendChild(player);
        if (R.curSpan) {
          var cs = R.curSpan, cc = C[cs.n];
          var now = h('div', 'ax-now');
          now.setAttribute('data-role', cs.r);
          now.appendChild(h('span', 'ax-now-k mono', null, LAYER[cc.layer].tag + ' · ' + cc.name));
          var line = h('span', 'ax-now-l');
          line.appendChild(h('b', 'mono', null, cs.kind));
          line.appendChild(document.createTextNode(' ' + cs.msg));
          now.appendChild(line);
          left.appendChild(now);
        }
        var scr = h('label', 'ax-scrub mono');
        scr.appendChild(h('span', null, null, 'scrub the trace'));
        scr.appendChild(h('span', null, null, 'event ' + (S.step + 1) + ' of ' + r.spans.length));
        var range = h('input', null, { type: 'range', min: '0', max: String(r.spans.length - 1), value: String(S.step), 'aria-label': 'Trace position', 'data-fk': 'range' });
        range.addEventListener('input', function () { scrub(Number(range.value)); });
        scr.appendChild(range);
        left.appendChild(scr);
        var lg = h('div', 'ax-legend mono');
        (isFault ? ROLES_FAULT : ['flow', 'record']).forEach(function (k) {
          var it = h('span', null, { 'data-role': k });
          it.appendChild(h('i', null, { 'aria-hidden': 'true' }));
          it.appendChild(document.createTextNode(k === 'flow' ? 'event' : k));
          lg.appendChild(it);
        });
        if (isFault && (r.protect || []).length) {
          var it2 = h('span', null, { 'data-role': 'protect' });
          it2.appendChild(h('i', null, { 'aria-hidden': 'true' }));
          it2.appendChild(document.createTextNode('protected'));
          lg.appendChild(it2);
        }
        left.appendChild(lg);
        if (R.done) {
          var out = h('div', 'ax-outcome');
          out.appendChild(h('span', 'mono', null, r.outcome));
          out.appendChild(h('p', null, null, r.note));
          left.appendChild(out);
        }
        box.appendChild(left);
        var last = r.spans[r.spans.length - 1], total = last.t + last.d;
        var ol = h('ol', 'ax-spans', { 'aria-label': 'Trace spans' });
        r.spans.forEach(function (p, i) {
          var li = h('li', (i <= S.step ? 'is-past' : '') + (i === R.cur ? ' is-cur' : ''), { 'data-role': p.r, tabindex: '0', 'data-fk': 'span-' + i });
          li.appendChild(h('span', 'ax-svc mono', null, C[p.n].name));
          var bar = h('span', 'ax-bar', { 'aria-hidden': 'true' });
          var fill = h('i');
          fill.style.left = (p.t / total * 100) + '%';
          fill.style.width = Math.max(p.d / total * 100, 2.5) + '%';
          bar.appendChild(fill);
          li.appendChild(bar);
          var evs = h('span', 'ax-sev mono');
          evs.appendChild(h('b', null, null, p.kind));
          evs.appendChild(document.createTextNode(' ' + p.msg));
          li.appendChild(evs);
          li.addEventListener('click', function () { scrub(i); });
          li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scrub(i); } });
          li.addEventListener('mouseenter', function () { S.hover = i; paintLight(); });
          li.addEventListener('mouseleave', function () { S.hover = null; paintLight(); });
          ol.appendChild(li);
        });
        box.appendChild(ol);
        foot.appendChild(box);
        return;
      }
      var info = h('div', 'ax-info');
      var fc = S.focus ? C[S.focus] : null;
      if (fc) {
        var L = LAYER[fc.layer];
        info.classList.add(L.cls);
        info.appendChild(h('span', 'ax-k mono lc-text', null, L.tag + ' · ' + L.name.toUpperCase()));
        info.appendChild(h('h3', 'ax-title display', null, fc.name));
        info.appendChild(h('p', null, null, fc.desc));
        if (fc.code) {
          if (S.depth === 'deep') { var cb = codeBlock(fc); if (cb) info.appendChild(cb); }
          else info.appendChild(chipBtn('show the config (deep dive)', 'ax-more', function () { setDepth('deep'); }, { 'data-fk': 'more' }));
        }
        info.appendChild(chipBtn('back', '', function () { S.focus = null; paint(); writeUrl(); }, { 'data-fk': 'back' }));
      } else if (S.view === '2d') {
        info.appendChild(h('span', 'ax-k mono', null, 'AETHER'));
        info.appendChild(h('h3', 'ax-title display', null, S.depth === '30s' ? 'Four layers, one event stream' : 'The full diagram'));
        info.appendChild(h('p', null, null, S.depth === '30s'
          ? 'Data turns facts into context. The control plane decides. The supply chain proves what was built. The front door is how people and agents come in.'
          : 'Every component and every event, one panel per layer. Dashed chips show where a connection leaves for another layer; click one to follow it.'));
      } else if (S.open) {
        var L2 = LAYER[S.open];
        info.classList.add(L2.cls);
        info.appendChild(h('span', 'ax-k mono lc-text', null, L2.tag + ' · ' + L2.name.toUpperCase()));
        info.appendChild(h('h3', 'ax-title display', null, L2.name));
        info.appendChild(h('p', null, null, L2.line));
        info.appendChild(h('span', 'ax-index-k mono', null, 'components · click one'));
        var ul = h('ul', 'ax-index');
        compsOf(S.open).forEach(function (c) {
          var li = h('li');
          li.appendChild(chipBtn(c.name, '', function () { pick(c.id); }, { 'data-fk': 'pick-' + c.id }));
          ul.appendChild(li);
        });
        info.appendChild(ul);
        info.appendChild(h('span', 'ax-index-k mono', null, 'dashed chips at the edges lead to the other layers'));
      } else {
        info.appendChild(h('span', 'ax-k mono', null, 'AETHER'));
        info.appendChild(h('h3', 'ax-title display', null, 'Four layers, one event stream'));
        info.appendChild(h('p', null, null, 'Click a layer to open it. Each one shows only its part of the platform, with the connections to the others at its edges.'));
        // The layer callouts on the cube already open each layer; the chip row is only
        // needed on a narrow screen, where the callouts are small.
        if (narrow) {
          var ul2 = h('ul', 'ax-index');
          ORDER.forEach(function (l) {
            var li = h('li');
            li.appendChild(chipBtn(layerLabel(l), LAYER[l].cls + ' ax-lchip', function () { openLayer(l); }, { 'data-fk': 'layer-' + l }));
            ul2.appendChild(li);
          });
          info.appendChild(ul2);
        }
      }
      foot.appendChild(info);
      if (Site && Site.init && info.querySelector('.codeblock')) { try { Site.init(info); } catch (e) { /* plain block is fine */ } }
    }

    // Hover on a span only relights the stage, without rebuilding the trace.
    function paintLight() {
      var R = runState();
      if (S.view === '3d') paint3d(R); else paint2d(R);
      var lis = foot.querySelectorAll('.ax-spans li');
      for (var i = 0; i < lis.length; i++) lis[i].classList.toggle('is-cur', i === R.cur);
    }

    // Rebuilding the foot, the 2D diagram or the mobile list destroys the focused
    // element, and state changes hide others (labels, crumb). Put focus back on
    // the same control (data-fk) or on the nearest sensible one.
    var lastOpen = null;
    function shown(el) { return !!(el && el.isConnected && el.getClientRects().length); }
    function fallbackFocus() {
      if (S.view === '2d') return (S.focus && d2.querySelector('[data-fk="card-' + S.focus + '"]')) || d2;
      if (S.open && !S.hop) {
        if (!narrow && S.focus && P[S.open].cards[S.focus]) return P[S.open].cards[S.focus].el;
        return crumbBtns[S.open];
      }
      return labelBtns[lastOpen || ORDER[0]] || stk;
    }
    function keepFocus(prev, key) {
      if (!prev || shown(prev)) return;
      var el = key ? root.querySelector('[data-fk="' + key + '"]') : null;
      if (!shown(el)) el = fallbackFocus();
      if (shown(el)) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }
    function paint() {
      var ae = document.activeElement, prev = ae && ae !== document.body && root.contains(ae) ? ae : null;
      var key = prev ? prev.getAttribute('data-fk') : null;
      if (S.open) lastOpen = S.open;
      var R = runState();
      root.classList.toggle('is-2d', S.view === '2d');
      root.classList.toggle('is-3d', S.view === '3d');
      root.classList.toggle('ax-deep', S.depth === 'deep');
      root.classList.toggle('ax-d2sum-on', S.depth === '30s');
      root.classList.toggle('ax-narrow', narrow);
      root.classList.toggle('is-running', !!S.run);
      root.classList.toggle('is-open', !!S.open && !S.hop);
      b3d.setAttribute('aria-pressed', S.view === '3d' ? 'true' : 'false');
      b2d.setAttribute('aria-pressed', S.view === '2d' ? 'true' : 'false');
      for (var d in depthBtns) depthBtns[d].setAttribute('aria-pressed', S.depth === d ? 'true' : 'false');
      for (var id in runBtns) runBtns[id].setAttribute('aria-pressed', S.run && S.run.id === id ? 'true' : 'false');
      paint3d(R);
      paintMobileList(R);
      paint2d(R);
      paintFoot(R);
      keepFocus(prev, key);
    }

    /* ------------------------------------------------------------------ */
    /* Camera input                                                        */
    /* ------------------------------------------------------------------ */
    var drag = null;
    stk.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || S.hop || narrow) return;
      if (e.target.closest('.ax-crumb, .ax-zoom, .ax-labels')) return;
      drag = { x: e.clientX, y: e.clientY, pitch: S.cam.pitch, yaw: S.cam.yaw, cx: S.cam.x, cy: S.cam.y, pan: e.shiftKey, id: e.pointerId };
      moved = false;
    });
    stk.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 4) {
        moved = true;
        stk.classList.add('dragging');
        try { stk.setPointerCapture(drag.id); } catch (err) { /* ignore */ }
      }
      if (!moved) return;
      if (drag.pan && S.open) { S.cam.x = drag.cx + dx; S.cam.y = drag.cy + dy; }
      else if (S.open) {
        S.cam.yaw = Math.max(-40, Math.min(25, drag.yaw + dx * 0.2));
        S.cam.pitch = Math.max(0, Math.min(62, drag.pitch - dy * 0.2));
      } else {
        S.cam.yaw = Math.max(-75, Math.min(-5, drag.yaw + dx * 0.2));
        S.cam.pitch = Math.max(30, Math.min(72, drag.pitch - dy * 0.2));
      }
      paintCam();
    });
    function endDrag() {
      if (!drag) return;
      drag = null;
      stk.classList.remove('dragging');
      setTimeout(function () { moved = false; }, 0);
    }
    stk.addEventListener('pointerup', endDrag);
    stk.addEventListener('pointercancel', endDrag);
    stk.addEventListener('lostpointercapture', endDrag);
    // Zoom only with ctrl/cmd + wheel (or a pinch, which arrives as ctrl+wheel),
    // or when the stage region itself has focus. A focused card or button inside
    // it does not count, so the page keeps scrolling after a click.
    stk.addEventListener('wheel', function (e) {
      if (narrow || S.hop) return;
      if (!(e.ctrlKey || e.metaKey || document.activeElement === stk)) return;
      e.preventDefault();
      var z0 = S.cam.zoom, z1 = Math.max(0.7, Math.min(3, z0 * (e.deltaY > 0 ? 0.9 : 1.1)));
      if (z1 === z0) return;
      if (S.open) {
        // Keep the point under the cursor in place (the scene scales about the stage center).
        var r = stk.getBoundingClientRect(), k = z1 / z0;
        var rx = e.clientX - r.left - r.width / 2, ry = e.clientY - r.top - r.height / 2;
        var ty = 20 + S.cam.y;
        S.cam.x = rx - (rx - S.cam.x) * k;
        S.cam.y = ry - (ry - ty) * k - 20;
      }
      S.cam.zoom = z1;
      paintCam();
    }, { passive: false });
    d2.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      S.d2zoom = Math.max(1, Math.min(2.4, S.d2zoom + (e.deltaY > 0 ? -0.15 : 0.15)));
      var svg = d2.querySelector('svg');
      if (svg) svg.style.width = (S.d2zoom * 100) + '%';
    }, { passive: false });

    /* keyboard */
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (S.run) { stopRun(); e.preventDefault(); }
        else if (S.focus) { S.focus = null; paint(); writeUrl(); e.preventDefault(); }
        else if (S.open) {
          closeLayer(); e.preventDefault();
        }
        return;
      }
      if (S.run && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        var t = e.target;
        if (t && t.tagName === 'INPUT') return;
        e.preventDefault();
        scrub(S.step + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });

    /* size */
    function measure() {
      var r = canvas.getBoundingClientRect();
      var w = r.width || 1000, hh = r.height || 600;
      narrow = (root.getBoundingClientRect().width || w) <= 760;
      // Narrow: the closed stack (about 1700 x 1150 at scale 1 after the closed 0.72) fits the width.
      scale = narrow ? Math.max(0.2, Math.min(0.5, (w - 16) / 1380)) : Math.max(0.12, Math.min(w / (PW + 80), (hh - 60) / (PH + 260)));
    }
    measure();
    if (narrow) S.d2zoom = 2.4;
    if (window.ResizeObserver) {
      var lastNarrow = narrow;
      new ResizeObserver(function () {
        measure();
        if (narrow !== lastNarrow) { lastNarrow = narrow; paint(); } else paintCam();
      }).observe(canvas);
    } else {
      window.addEventListener('resize', function () { measure(); paint(); });
    }

    /* pause offscreen */
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        var e = entries[0];
        visible = e.isIntersecting;
        root.classList.toggle('ax-off', !visible);
        if (!visible && S.playing) { resumeOnShow = true; clearTimer(); }
        else if (visible && resumeOnShow) { resumeOnShow = false; tick(); }
      }).observe(root);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && S.playing) { S.playing = false; clearTimer(); paint(); }
    });

    /* hero links (index.html?layer=...#system) open in place */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-ax-layer]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      var l = a.getAttribute('data-ax-layer');
      if (!LAYER[l]) return;
      e.preventDefault();
      if (S.run) stopRun(true);
      S.view = '3d';
      openLayer(l);
      try { crumbBtns[l].focus({ preventScroll: true }); } catch (err) { /* ignore */ }
      var sys = document.getElementById('system') || root;
      sys.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });

    paint();
    if (S.run) announce();
    // First paint lands without transitions so deep links render their final state.
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove('ax-instant'); }); });
    if (S.run && S.playing) tick();
  }

  function boot() {
    try { init(); } catch (e) {
      if (window.console && console.warn) console.warn('aether explorer: not rendered', e);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* -------------------------------------------------------------------------- */
/* Section nav scroll spy for aether/index.html (.page-nav).                   */
/* -------------------------------------------------------------------------- */
(function () {
  'use strict';
  function boot() {
    try {
      var nav = document.querySelector('.page-nav');
      if (!nav) return;
      var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
      var items = [];
      links.forEach(function (a) {
        var el = document.getElementById(a.getAttribute('href').slice(1));
        if (el) items.push({ a: a, el: el });
      });
      if (!items.length) return;
      var scroller = nav.querySelector('.page-nav-inner') || nav;
      var current = null, ticking = false;
      function update() {
        ticking = false;
        var line = (window.innerHeight || 800) * 0.35, found = null;
        for (var i = 0; i < items.length; i++) {
          if (items[i].el.getBoundingClientRect().top <= line) found = items[i];
        }
        if (found === current) return;
        current = found;
        items.forEach(function (it) {
          if (it === found) it.a.setAttribute('aria-current', 'location'); else it.a.removeAttribute('aria-current');
        });
        if (found && scroller.scrollWidth > scroller.clientWidth) {
          var l = found.a.offsetLeft - scroller.offsetLeft;
          if (l < scroller.scrollLeft || l + found.a.offsetWidth > scroller.scrollLeft + scroller.clientWidth) {
            scroller.scrollLeft = Math.max(0, l - 24);
          }
        }
      }
      function onScroll() {
        if (ticking) return;
        ticking = true;
        (window.requestAnimationFrame || window.setTimeout)(update, 16);
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      update();
    } catch (e) { /* the nav still works as plain links */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

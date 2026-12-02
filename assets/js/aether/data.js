/* Aether design data: the contract and code blocks shown in the explorer. */
(function () {
  'use strict';
  var root = typeof window !== 'undefined' ? window : globalThis;

  // Strip the first and last newline of a template literal so blocks can start on their own line.
  function T(s) {
    return String(s).replace(/\r\n/g, '\n').replace(/^\n/, '').replace(/\n$/, '');
  }

  var AETHER_YAML = T(`
version: 1
project: payments
services:
  api:
    path: services/api
    provides: [schemas/orders.openapi.yaml, proto/refunds.proto]
    consumes: [stripe, schemas/ledger.avsc]
  worker:
    path: services/worker
schemas:
  - path: schemas/orders.openapi.yaml
    compat: backward          # backward | forward | full | none, default backward
  - path: db/migrations
    kind: postgres-migrations
tests:
  junit: ["**/junit*.xml"]
  coverage: ["**/coverage.out", "**/lcov.info"]
external: [stripe, openai]
features:
  build:
    mode: managed             # managed | byo | off
    byo:
      lockfiles: [package-lock.json, go.sum]
      sbom: dist/sbom.spdx.json   # optional; generated if absent
  sign: true
  mocks: true
  seeds: true
  tests: true
  review: true
  mcp: true
`);

  var SPEC_FRONT_MATTER = T(`
---
id: <uuidv7>
title: Partial refunds
status: approved        # draft | approved | shipped | superseded
changes: [api!142, worker!88]
contracts: [orders.openapi.yaml@^2]
acceptance:
  - id: AC1
    text: refund <= captured amount
    tests: [refunds_test.go:TestPartialCap]
---
## Intent
...
`);

  var SEED_CONFIG = T(`
# seeds/aether.seed.yaml
seed: 42
tables:
  customers: {rows: 50}
  orders:    {rows: 500, per: customers}
  orders.amount_cents: {range: [100, 50000]}
fixtures:
  - spec: 2026-11-refund-api
    ac: AC1
    rows:
      orders: [{id: o_1, amount_cents: 1000, captured: 1000}]
`);

  var POLICY_DOCUMENT = T(`
apiVersion: aether.dev/v1
kind: Policy
metadata:
  name: no-breaking-without-approval
  pack: baseline@1.2.0
spec:
  hook: change.merge
  mode: enforce                 # enforce | warn | audit
  match: "change.schemas.exists(s, s.breaking)"
  rules:
    - id: approved
      expr: "change.approvals.exists(a, a.role == 'contract-owner')"
      message: "Breaking schema change needs a contract owner's approval."
      fix: "Ask {{owners}} to approve, or bump to a new major and keep v1."
  exceptions:
    - expr: "repo.labels.exists(l, l == 'prototype')"
      expires: 2027-01-01
`);

  var CI_WORKFLOW = T(`
jobs:
  build:
    permissions: {id-token: write, contents: read}
    steps:
      - uses: actions/checkout@v4
      - uses: aether-dev/action@v1
        with: {phase: verify}          # lockfiles, deps.lockfile policy
      - run: make test                 # theirs
      - uses: aether-dev/action@v1
        with: {phase: report-tests}    # JUnit + coverage upload
      - run: docker build ... && docker push ...   # theirs
      - uses: aether-dev/action@v1
        with: {phase: attest, image: ghcr.io/acme/api@\${{ steps.push.outputs.digest }}}
`);

  var BYO_SIGN = T(`
aether sign ghcr.io/acme/api@sha256:... --lockfile go.sum --sbom dist/sbom.spdx.json
`);

  var CHANGE_LOG_ENTRY = T(`
entry_n = {
  seq:   <monotonic per tenant>,
  event: <CloudEvent>,
  prev:  sha256(entry_n-1),
  hash:  sha256(seq || event || prev)
}
hourly: merkle_root(entries) -> signed -> Rekor (public instance, or a private one per tenant)
path:   s3://aether-log-<cell>/<tenant>/<yyyy>/<mm>/<dd>/<hh>.jsonl.zst
lock:   S3 Object Lock, COMPLIANCE mode
retention: per tenant policy (default 1 year)
`);

  var EXPOSURE_TIERS = T(`
P0  (KEV or EPSS > 0.5) AND prod AND internet-facing
P1  CVSS >= 7 AND prod AND (internet-facing OR sensitive data)
P2  CVSS >= 7 AND prod
P3  everything else, or not reachable
`);

  var SUBJECTS = T(`
aether.<tenant>.<repo>.<domain>.<type>

aether.acme.payments-api.schema.version_published
aether.acme.payments-api.build.attested
aether.acme._org.policy.pack_updated
aether._global.advisory.published

subscribe example: aether.acme.*.schema.>
`);

  var STORAGE_FLOW = T(`
git / CI / cluster agent / feeds
        │ facts
        ▼
   NATS JetStream ──► change log (S3, hash-chained, permanent)
        │
   projectors (idempotent)
        ├─► Neptune      context graph
        ├─► Turbopuffer  embeddings
        └─► S3           blobs: SBOMs, attestation copies, build logs, mock bundles index
`);

  var TWO_STAGE_BUILD = T(`
team CI (their workflow, their registries)
  │ aether-dev/action@v1
  │   - build, push image digest
  │   - OIDC token (repo, workflow, sha)
  ▼
aether attestor (hosted)
  - verify OIDC claims against repo config
  - cross-check materials against the verified lockfiles at that commit
  - CEL hook build.admit
  - generate SBOM if absent + SLSA provenance
  - CEL hook artifact.sign
  - sign with the tenant's Fulcio identity -> Rekor
  ▼
team OCI registry: image + attestation + SBOM + signature (OCI referrers)
`);

  var MCP_READ = T(`
context.search(query, scope)          semantic + graph
change.get(id)                        diff, spec, tests, coverage gaps, decisions
schema.get(name, at?)
schema.diff
mocks.get(schema, version)            OCI ref + how to run
tests.for_files(files[])              which tests cover these files
coverage.missing(change)
vulns.list(scope, min_tier)
policy.explain(decision_id)
spec.get(id)
spec.list(status)
`);

  var AETHER = {
    contracts: {
      aetherYaml: AETHER_YAML,
      specFrontMatter: SPEC_FRONT_MATTER,
      seedConfig: SEED_CONFIG,
      policyDocument: POLICY_DOCUMENT,
      ciWorkflow: CI_WORKFLOW,
      byoSign: BYO_SIGN,
      changeLogEntry: CHANGE_LOG_ENTRY,
      exposureTiers: EXPOSURE_TIERS,
      subjects: SUBJECTS,
      storageFlow: STORAGE_FLOW,
      twoStageBuild: TWO_STAGE_BUILD,
      mcpReadTools: MCP_READ
    }
  };

  root.AETHER = AETHER;
  if (typeof module !== 'undefined' && module.exports) module.exports = AETHER;
})();

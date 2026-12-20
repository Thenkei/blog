/**
 * Stage units at the top of each scene's stage that its article figure leaves
 * out, per composition (BespokeMotionFigure, SceneViewport). The stage keeps
 * a 48-unit band for the kicker, which shows only full screen and in the lab:
 * in an article the figure's head names the scene, so the empty band would
 * sit between the head and the drawing.
 *
 * Measured, not guessed: the topmost painted point of every scene over its
 * whole timeline (every 4th frame, every theme's flourishes shown, the
 * backdrop left out), minus 16 units of air, kept within the band (0 to 48).
 * A scene that draws in the band keeps it. A scene whose drawing moves up
 * must be measured again; a test checks that every scene has an entry within
 * the band.
 */
export type SceneTopInset = { wide: number; compact: number };

export const SCENE_TOP_INSETS: Readonly<Record<string, SceneTopInset>> = {
  "activity-logs-shard-evolution": { wide: 43, compact: 42 },
  "agent-battle-2026": { wide: 23, compact: 33 },
  "agent-token-validation": { wide: 20, compact: 22 },
  "agents-behind-the-engine": { wide: 32, compact: 38 },
  "ai-force-multiplier": { wide: 30, compact: 30 },
  "ai-less-per-task-more-in-total": { wide: 46, compact: 34 },
  "ai-material-chain": { wide: 38, compact: 40 },
  "ai-review-meme": { wide: 48, compact: 38 },
  "backend-to-data-engineer-rockfi": { wide: 48, compact: 32 },
  "backpressure-propagation": { wide: 48, compact: 44 },
  "better-handoffs-checkpoints": { wide: 40, compact: 44 },
  "better-handoffs-relay": { wide: 39, compact: 44 },
  "bounded-ai-loop": { wide: 3, compact: 2 },
  "ci-reconciliation-meme": { wide: 30, compact: 30 },
  "claude-code-product-os": { wide: 21, compact: 40 },
  "cloud-lambda-pool-exhaustion": { wide: 48, compact: 40 },
  "context-engineering-beyond-prompt-engineering": { wide: 38, compact: 34 },
  "context-stack": { wide: 30, compact: 42 },
  "conversation-compaction-cuts": { wide: 3, compact: 38 },
  "core-engine-one-path": { wide: 48, compact: 35 },
  "dbt-state-selection": { wide: 40, compact: 26 },
  "debounce-trigger-storm": { wide: 36, compact: 34 },
  "defaults-not-conventions": { wide: 40, compact: 36 },
  "document-lifecycle-motion": { wide: 44, compact: 34 },
  "engineering-2026-ai-redefined-our-job": { wide: 48, compact: 48 },
  "engineering-documents-age-poorly": { wide: 48, compact: 36 },
  "field-level-masking-audit": { wide: 32, compact: 40 },
  "forest-admin-activity-logs-elasticsearch": { wide: 48, compact: 38 },
  "frontier-dimensions": { wide: 48, compact: 40 },
  "hat-switching-tax": { wide: 44, compact: 44 },
  "idempotency-debounce-jobify-bullmq": { wide: 38, compact: 40 },
  "identity-federation": { wide: 20, compact: 20 },
  "internal-tools-as-product": { wide: 48, compact: 40 },
  "jobify-payload-freshness": { wide: 48, compact: 38 },
  "jobify-sequential-lanes": { wide: 44, compact: 40 },
  "jobify-workers-queues-nestjs": { wide: 48, compact: 38 },
  "joining-rockfi": { wide: 44, compact: 34 },
  "jokarikara-containment": { wide: 48, compact: 38 },
  "locked-instead-of-hidden": { wide: 38, compact: 34 },
  "nodejs-stream-backpressure-history-export": { wide: 30, compact: 34 },
  "oidc-code-flow": { wide: 20, compact: 18 },
  "parallel-map-ordered": { wide: 44, compact: 48 },
  "pdf-engine-comparison": { wide: 38, compact: 36 },
  "polymagine-industry-4-eyewear-2017": { wide: 44, compact: 36 },
  "polymagine-pipeline": { wide: 44, compact: 33 },
  "postgresql-unique-nulls": { wide: 48, compact: 34 },
  "pr-stack-churn": { wide: 36, compact: 36 },
  "product-os-loop": { wide: 26, compact: 39 },
  "rebuilding-cloud-experience-forest-admin": { wide: 44, compact: 40 },
  "redis-cache-lifecycle-fixes": { wide: 40, compact: 34 },
  "redis-memory-exhaustion-post-mortem": { wide: 6, compact: 29 },
  "redis-memory-pressure": { wide: 48, compact: 44 },
  "rocket-curiosity": { wide: 0, compact: 12 },
  "rocket-earthbound-engineering": { wide: 0, compact: 0 },
  "rocket-heavencraft-systems": { wide: 15, compact: 16 },
  "saint-jacques-race": { wide: 0, compact: 0 },
  "saml-token-bridge": { wide: 20, compact: 26 },
  "scaling-ci-github-actions-forest-admin": { wide: 42, compact: 40 },
  "scim-user-provisioning-forest-admin": { wide: 48, compact: 42 },
  "security-authentication-idp-openid-connect": { wide: 21, compact: 21 },
  "self-service-analytics-that-doesnt-lie": { wide: 47, compact: 42 },
  "self-service-lanes": { wide: 40, compact: 38 },
  "sse-half-open-heartbeat": { wide: 48, compact: 39 },
  "sse-outbound-channel": { wide: 16, compact: 44 },
  "sse-polling-vs-stream": { wide: 15, compact: 27 },
  "sse-reconnect-storm": { wide: 48, compact: 40 },
  "the-onboarding-matrix-forest-admin": { wide: 48, compact: 38 },
  "trail-endurance-profile": { wide: 2, compact: 2 },
  "unknown-unknowns-software-architecture": { wide: 44, compact: 36 },
  "unknowns-review": { wide: 48, compact: 36 },
  "virtual-relation-batching": { wide: 42, compact: 34 },
  "webkit-filter-repaint": { wide: 48, compact: 38 },
  "websocket-reconnect-jitter": { wide: 48, compact: 38 },
};

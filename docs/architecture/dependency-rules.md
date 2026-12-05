# Dependency Rules

This document defines the allowed dependency directions between the SDK layers. It complements the architecture described in the project `README.md`.

## Layers

```text
Presentation  ->  Application  ->  Domain
      |                ^
      v                |
Infrastructure --------+
```

Infrastructure implements the ports (interfaces) defined by the application layer.

## Rules

1. **Domain** must not depend on any other SDK layer. It may only depend on itself and the JavaScript/TypeScript standard library.
2. **Application** may depend on the domain. It must not depend on infrastructure or presentation.
3. **Infrastructure** may depend on the application ports and the domain. It must not depend on presentation.
4. **Presentation** may depend on the application (and, where necessary, the domain). It must not depend directly on concrete infrastructure.
5. Dependencies always point inward, toward the domain.

## Import aliases

Layer boundaries are expressed with path aliases configured in `tsconfig.json`:

| Alias            | Directory            |
| ---------------- | -------------------- |
| `@domain/*`      | `src/domain/*`       |
| `@application/*` | `src/application/*`  |
| `@infrastructure/*` | `src/infrastructure/*` |
| `@presentation/*` | `src/presentation/*` |

## Enforcement

The rules are enforced by ESLint using `no-restricted-imports`, configured per layer in `eslint.config.js`. Violations make `bun run lint` fail.

Cross-layer imports must use the aliases above so the rules can be applied consistently.

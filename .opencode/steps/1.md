# Project Bootstrap Specification — rosikball-sdk

## 1. Objetivo

Crear desde cero la estructura inicial del proyecto **rosikball-sdk**, una librería TypeScript/JavaScript para interactuar con RosikBall mediante una API de alto nivel.

El proyecto debe utilizar:

- Bun como runtime, package manager y ejecutor de scripts.
- TypeScript como lenguaje principal.
- Clean Architecture para organizar las responsabilidades.
- Arquitectura Hexagonal (Ports & Adapters) para desacoplar el núcleo de las implementaciones externas.
- Vitest para testing.
- ESLint para análisis estático.
- Git para control de versiones.

**Importante:** esta tarea consiste exclusivamente en crear la infraestructura inicial del proyecto. No implementar todavía la lógica de negocio, el protocolo REP, la conexión WebSocket ni la integración real con RosikBall.

---

## 2. Contexto arquitectónico

El SDK debe poder comunicarse con un futuro RosikBall Runtime sin acoplarse a su implementación.

El runtime podría ejecutarse directamente en Node.js o mediante un navegador automatizado. Esta decisión todavía está pendiente de validación.

Por lo tanto:

- El dominio no debe conocer el runtime.
- La aplicación no debe depender de WebSocket directamente.
- Los mecanismos de comunicación deben implementarse mediante adaptadores.
- La API pública debe ocultar los detalles internos de comunicación.

### Arquitectura conceptual

```text
Consumer Application
        |
        v
Public SDK API
        |
        v
Application Layer
        |
        v
Domain Layer

Application Layer
        |
        v
Ports (Interfaces)
        ^
        |
Infrastructure Adapters
        |
        v
External Runtime
```

---

## 3. Estructura de directorios

Crear la siguiente estructura:

```text
rosikball-sdk/
│
├── src/
│   │
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   ├── errors/
│   │   └── index.ts
│   │
│   ├── application/
│   │   ├── use-cases/
│   │   ├── ports/
│   │   └── index.ts
│   │
│   ├── infrastructure/
│   │   ├── transport/
│   │   ├── protocol/
│   │   │   ├── messages/
│   │   │   ├── serializers/
│   │   │   └── validators/
│   │   └── index.ts
│   │
│   ├── presentation/
│   │   └── public-api/
│   │
│   └── index.ts
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
│
├── examples/
│   ├── javascript/
│   └── typescript/
│
├── docs/
│
├── .gitignore
├── .npmrc
├── eslint.config.js
├── tsconfig.json
├── tsconfig.build.json
├── vitest.config.ts
├── package.json
├── bun.lock
└── README.md
```

No crear archivos de implementación vacíos innecesarios. Los directorios pueden mantenerse mediante `.gitkeep` cuando corresponda.

---

## 4. Responsabilidades arquitectónicas

### Domain

Contendrá los conceptos y reglas propias del SDK.

Responsabilidades futuras:

- Entidades.
- Value Objects.
- Errores del dominio.
- Invariantes.

Restricciones:

- No importar módulos de Bun.
- No importar dependencias externas.
- No conocer WebSocket, HTTP, IPC ni detalles del runtime.
- No depender de Application, Infrastructure o Presentation.

### Application

Contendrá los casos de uso y la coordinación de operaciones.

Responsabilidades futuras:

- Use Cases.
- Interfaces de comunicación (Ports).
- Orquestación de operaciones.

Restricciones:

- Depender del Domain.
- Definir contratos mediante interfaces.
- No importar implementaciones concretas de Infrastructure.

### Infrastructure

Contendrá las implementaciones técnicas de los contratos definidos por las capas internas.

Responsabilidades futuras:

- WebSocket.
- Protocolo REP.
- Serialización.
- Validación de mensajes.
- Comunicación con el Runtime.

Restricciones:

- Implementar los Ports definidos por Application.
- No introducir reglas de negocio.
- No hacer que Domain dependa de Infrastructure.

### Presentation

Contendrá la API pública que consumirá el desarrollador.

Responsabilidades futuras:

- Clase o fachada principal `RosikBall`.
- API pública.
- Configuración de inicialización.
- Exposición de funcionalidades del SDK.

Restricciones:

- Delegar la lógica en Application.
- No implementar comunicación de red directamente.
- No exponer detalles internos innecesarios.

---

## 5. Configuración de Bun

Inicializar el proyecto utilizando Bun.

Configurar `package.json` con:

- Nombre: `rosikball-sdk`.
- Versión inicial: `0.1.0`.
- Descripción breve del SDK.
- Campo `private` en `false`, ya que se proyecta publicar el paquete en npm.
- Scripts para desarrollo, compilación, testing, lint y type checking.

Scripts esperados:

```json
{
  "scripts": {
    "dev": "bun --watch src/index.ts",
    "build": "bun run build:types",
    "build:types": "tsc -p tsconfig.build.json",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit"
  }
}
```

Se pueden ajustar los comandos si existe una justificación técnica, pero deben mantenerse las funcionalidades indicadas.

No utilizar simultáneamente npm, yarn o pnpm como gestores del proyecto.

---

## 6. TypeScript

Configurar TypeScript con:

- `strict: true`.
- `noImplicitAny: true`.
- `strictNullChecks: true`.
- `forceConsistentCasingInFileNames: true`.
- Resolución de módulos compatible con el ecosistema moderno de JavaScript.
- Separación entre configuración de desarrollo y compilación de distribución.

La librería debe poder distribuirse posteriormente en:

- ESM.
- CommonJS.
- Declaraciones de tipos `.d.ts`.

No es necesario completar todavía el empaquetado dual. Dejar la configuración preparada y documentar cualquier limitación.

---

## 7. Testing

Configurar Vitest.

Separar los tests por responsabilidad:

- `unit`: pruebas aisladas de componentes.
- `integration`: pruebas de interacción entre componentes.
- `fixtures`: datos reutilizables.

Crear al menos un test de ejemplo que permita verificar que el entorno de testing funciona correctamente.

No implementar tests ficticios de funcionalidades todavía inexistentes.

---

## 8. ESLint

Configurar ESLint para TypeScript.

Objetivos:

- Detectar errores comunes.
- Mantener consistencia.
- Evitar variables sin utilizar.
- Detectar problemas de tipado cuando corresponda.

No aplicar reglas excesivamente restrictivas que dificulten innecesariamente el desarrollo.

---

## 9. Archivos iniciales

### src/index.ts

Debe ser el punto de entrada principal de la librería.

Por ahora puede exportar únicamente los módulos públicos que existan.

No exportar implementaciones internas indiscriminadamente.

### README.md

Crear un README inicial con:

1. Nombre del proyecto.
2. Descripción.
3. Objetivo del SDK.
4. Arquitectura utilizada.
5. Tecnologías.
6. Estado actual del proyecto.
7. Instrucciones de instalación para desarrollo.
8. Comandos disponibles.

Indicar explícitamente que el SDK se encuentra en etapa inicial de desarrollo.

### .gitignore

Incluir como mínimo:

- node_modules.
- dist.
- coverage.
- archivos temporales.
- archivos de entorno `.env`.
- archivos y directorios propios del sistema operativo y del editor.

No ignorar `bun.lock`.

---

## 10. Reglas de calidad

El agente debe respetar estas reglas durante toda la creación:

1. No implementar funcionalidades de RosikBall.
2. No inventar contratos de la API oficial.
3. No crear entidades de dominio sin una necesidad real.
4. No introducir patrones complejos innecesarios.
5. No crear múltiples paquetes ni monorepos.
6. No incorporar bases de datos.
7. No incorporar servidores HTTP.
8. No implementar WebSocket todavía.
9. No instalar dependencias que no tengan una función concreta.
10. Mantener las dependencias entre capas según las reglas de Clean Architecture.

La arquitectura debe ser una base preparada para crecer, no una estructura sobredimensionada.

---

## 11. Criterios de aceptación

El trabajo se considerará terminado cuando:

- [ ] El proyecto `rosikball-sdk` esté inicializado con Bun.
- [ ] La estructura de directorios esté creada.
- [ ] TypeScript esté configurado en modo estricto.
- [ ] Vitest esté instalado y funcionando.
- [ ] ESLint esté configurado.
- [ ] Los scripts de `package.json` funcionen.
- [ ] `bun run typecheck` termine correctamente.
- [ ] `bun run test` termine correctamente.
- [ ] `bun run lint` termine correctamente.
- [ ] `bun run build` genere los artefactos configurados.
- [ ] README.md documente el proyecto.
- [ ] No existan dependencias arquitectónicas prohibidas.

---

## 12. Entrega del agente

Al finalizar, informar:

1. Estructura de archivos creada.
2. Dependencias instaladas y justificación.
3. Configuración aplicada.
4. Comandos disponibles.
5. Resultado de cada verificación.
6. Problemas o decisiones técnicas pendientes.

**No continuar con la implementación del SDK.**

La siguiente etapa será revisar la estructura generada, validar las dependencias arquitectónicas y comenzar el diseño formal del dominio y de los puertos de comunicación.

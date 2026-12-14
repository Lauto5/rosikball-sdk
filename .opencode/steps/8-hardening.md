# Stage 8.1 — Reliability Hardening & API Parity Corrections

## 1. Objetivo

Corregir los hallazgos identificados durante la revisión de `feature/stage-8-api-parity`, asegurando que:

1. El transporte REP no descarte silenciosamente eventos críticos cuando existe backpressure.
2. `Room.getBallPosition()` implemente correctamente la semántica documentada por RosikBall, incluyendo la variante con identificador de pelota.
3. La documentación de paridad distinga claramente entre implementación y evidencia real de verificación.
4. Los tests cubran los escenarios de fallo y los contratos afectados.

Esta etapa es de hardening. No se deben agregar funcionalidades ajenas a estos objetivos ni realizar una refactorización arquitectónica general.

## 2. Contexto y restricciones

- Rama de trabajo: `feature/stage-8-api-parity`.
- Rama base: `develop`.
- La documentación oficial es la fuente de verdad: https://rosikball.com/scripting
- Chromium es el runtime de referencia.
- Node.js nativo continúa siendo experimental.
- Mantener Clean Architecture y Hexagonal Architecture.
- El SDK no debe depender de implementaciones concretas del Engine.
- REP debe conservar compatibilidad con el contrato existente siempre que sea posible.
- No inventar métodos, propiedades, eventos ni semánticas que no estén respaldados por la documentación o el host real.

### Restricciones operativas

- No realizar commits.
- No realizar pushes.
- No abrir ni modificar Pull Requests.
- No modificar `main` ni `develop`.
- No publicar paquetes en npm.
- No eliminar funcionalidades existentes.
- No introducir dependencias innecesarias.
- No realizar refactors masivos fuera del alcance.
- Conservar todos los cambios preexistentes de la rama.

---

# 3. H-1 — REP Backpressure y confiabilidad de eventos

**Prioridad: HIGH**

## Problema

Archivo principal:

`engine/src/transport/websocket/WebSocketConnection.ts`

Actualmente, `sendEvent()` descarta eventos cuando:

`socket.bufferedAmount >= maxBufferedEventBytes`

El problema es que el mecanismo no diferencia eventos críticos de eventos de alta frecuencia.

Por lo tanto, puede descartar silenciosamente eventos como:

- `playerJoin`
- `playerLeave`
- `gameStart`
- `gameStop`
- `roomLink`

Esto provoca inconsistencias en el estado observado por el SDK.

Además, el contador de secuencia solamente se incrementa cuando el evento supera el control de backpressure. Por lo tanto, el consumidor no puede detectar pérdidas mediante gaps en la secuencia.

El comentario actual indica que se descartan eventos de alta frecuencia, pero la implementación puede descartar cualquier evento.

## Objetivo

Implementar una política explícita de backpressure que diferencie eventos críticos de eventos descartables o coalescibles.

### 3.1 Clasificación de eventos

Crear una clasificación centralizada y tipada.

Como mínimo, contemplar:

| Categoría | Eventos | Política |
|---|---|---|
| Critical | `playerJoin`, `playerLeave`, `gameStart`, `gameStop`, `roomLink` | No descartar silenciosamente |
| High-frequency | `gameTick`, `playerInput`, `playerButton` y equivalentes existentes | Pueden descartarse o coalescerse según corresponda |
| Normal | Resto de eventos | Política explícita y documentada |

La clasificación debe basarse en los nombres reales de eventos implementados en el proyecto.

No agregar nombres hipotéticos de eventos a la API pública.

### 3.2 Política de backpressure

Para eventos de alta frecuencia:

- Permitir descarte controlado.
- Considerar coalescing cuando el evento represente un estado reemplazable.
- Mantener límites de memoria.
- Evitar procesamiento innecesario cuando el socket está saturado.

Para eventos críticos:

- No descartarlos silenciosamente.
- Utilizar una cola acotada si corresponde.
- Si no es posible garantizar su entrega dentro de los límites configurados, ejecutar una desconexión controlada o un mecanismo explícito de recuperación.
- No implementar una cola ilimitada.
- No bloquear indefinidamente el loop de eventos.

La solución debe preservar el orden de los eventos críticos dentro de una conexión.

No asumir que WebSocket proporciona recuperación de eventos después de una desconexión.

### 3.3 Secuencias y detección de pérdidas

Revisar el mecanismo `nextSequence`.

El objetivo es que la secuencia permita detectar discontinuidades en los eventos efectivamente transmitidos.

Definir explícitamente qué ocurre cuando:

- Un evento descartable se elimina por backpressure.
- Un evento crítico no puede encolarse.
- Una conexión se cierra por saturación.
- Una cola se vacía y vuelve a aceptar eventos.

Si se decide incrementar la secuencia antes de descartar un evento, documentar cómo el cliente interpreta ese gap.

No modificar el protocolo de manera incompatible sin justificarlo.

Si es necesario incorporar metadatos de pérdida o un mecanismo de recuperación, documentar el cambio y actualizar tanto Engine como SDK.

### 3.4 Observabilidad

Incorporar métricas o diagnósticos internos para:

- Eventos descartados por backpressure.
- Eventos críticos pendientes.
- Máximo tamaño de cola alcanzado.
- Desconexiones provocadas por saturación.
- Cantidad de eventos enviados correctamente.

Los diagnósticos no deben incluir:

- Tokens de autenticación.
- Credenciales.
- Datos sensibles de jugadores.
- Contenido innecesario de eventos.

No introducir un sistema de métricas externo solamente para resolver esta tarea. Utilizar los mecanismos de observabilidad existentes y mantener los contadores accesibles para diagnóstico.

### 3.5 Tests obligatorios

Agregar tests que verifiquen:

1. Un evento crítico se envía correctamente cuando no existe saturación.
2. Los eventos de alta frecuencia pueden descartarse según la política.
3. El descarte no provoca corrupción del estado interno de la conexión.
4. La secuencia se comporta según el contrato definido.
5. Una cola crítica llena no produce crecimiento ilimitado de memoria.
6. La saturación termina en el comportamiento explícitamente definido.
7. Una desconexión por backpressure libera listeners, colas y recursos.
8. Los eventos críticos conservan su orden.
9. Una conexión recuperada o nueva no hereda eventos de una conexión anterior.

Los tests deben utilizar sockets controlados o dobles de prueba deterministas. No depender de condiciones de red reales para probar backpressure.

---

# 4. H-2 — Corregir la semántica de getBallPosition()

**Prioridad: MEDIUM**

## Problema

Archivo principal:

`src/sdk/Room.ts`

Actualmente:

```ts
public async getBallPosition(): Promise<Vec3 | null> {
  return this.parse(await this.request("room.getBallPosition"), parseVec3);
}
```

Sin embargo, la documentación oficial presenta dos formas de uso:

- `getBallPosition()` devuelve la posición de la primera pelota.
- `getBallPosition(id)` permite consultar una pelota específica y la documentación de Balls describe su resultado como un objeto de pelota equivalente al utilizado por `getBalls()`.

Esto sugiere que el método puede tener dos semánticas de retorno diferentes.

No implementar una sobrecarga basándose únicamente en esta interpretación. Primero verificar el comportamiento real del host oficial.

## 4.1 Investigación obligatoria

Consultar:

- https://rosikball.com/scripting
- Sección de métodos de pelota.
- Sección Balls.
- Implementación real del host, cuando esté disponible.

Determinar:

1. Qué devuelve `getBallPosition()` sin argumentos.
2. Qué devuelve `getBallPosition(id)` con identificador.
3. Qué representa exactamente el identificador.
4. Qué sucede con identificadores inexistentes.
5. Si el resultado contiene únicamente posición o propiedades adicionales.
6. Si existen diferencias entre el comportamiento documentado y el host real.

Registrar las conclusiones en la documentación de paridad.

No asumir que `BallSnapshot` es el tipo definitivo hasta confirmar la estructura real.

## 4.2 Implementación

Si se confirma la semántica de sobrecarga, implementar una API tipada equivalente a:

```ts
getBallPosition(): Promise<Vec3 | null>;

getBallPosition(ballId: string): Promise<BallSnapshot | null>;
```

`BallSnapshot` es un nombre ilustrativo: utilizar el tipo de dominio que corresponda al contrato real.

Actualizar todos los componentes necesarios:

- SDK público `Room`.
- Tipos de dominio.
- REP method table y validación de parámetros.
- REP request handler.
- `HostRoomPort`.
- Implementaciones concretas de `HostRoomPort`.
- Adaptadores de runtime.
- Mappers y parsers.
- Documentación.
- Tests unitarios y de integración.

### Requisitos de arquitectura

- No introducir tipos del host oficial en la API pública.
- No filtrar tipos de Chromium, Playwright o DOM.
- No duplicar parsing entre SDK y Engine.
- Mantener DTOs normalizados.
- Mantener la semántica consistente entre Chromium y Node cuando ambos runtimes soporten la operación.
- Si un runtime no soporta una operación, utilizar el mecanismo de capability/error ya existente.

## 4.3 Compatibilidad

La variante sin argumentos debe conservar su comportamiento actual, salvo que la verificación del host demuestre que es incorrecto.

La nueva variante debe ser compatible con TypeScript y JavaScript.

Verificar:

```ts
const position = await room.getBallPosition();

const ball = await room.getBallPosition("ball-id");
```

El autocompletado debe inferir correctamente el tipo de retorno según los argumentos.

## 4.4 Tests obligatorios

1. Consulta sin identificador.
2. Consulta con identificador válido.
3. Consulta con identificador inexistente.
4. Respuesta `null`.
5. Respuesta con estructura inválida.
6. Parsing de propiedades adicionales.
7. Validación de parámetros REP.
8. Tipos TypeScript y overload resolution.
9. Comportamiento equivalente en Chromium y Node cuando esté soportado.

No utilizar mocks que reproduzcan una estructura inventada. Los fixtures deben estar respaldados por el host real o por documentación verificable.

---

# 5. H-3 — Corregir el modelo de evidencia de API Parity

**Prioridad: MEDIUM**

## Problema

Archivo principal:

`docs/api-parity/implementation-status.md`

Actualmente, el documento presenta un porcentaje global de implementación y declara los grupos A–F implementados y el Group G terminado.

Sin embargo, el propio documento reconoce que varias funcionalidades todavía no cuentan con pruebas reales contra el host oficial.

Esto genera una diferencia entre:

- Funcionalidad implementada.
- Funcionalidad probada unitariamente.
- Contrato validado.
- Integración real ejecutada.
- Paridad verificada.

No deben considerarse equivalentes.

## 5.1 Modelo de estados

Actualizar `coverage-matrix.md` e `implementation-status.md` para distinguir claramente los siguientes estados:

| Estado | Significado |
|---|---|
| `NOT_IMPLEMENTED` | No existe implementación. |
| `IMPLEMENTED` | Existe implementación en el código. |
| `UNIT_VERIFIED` | Existen pruebas unitarias satisfactorias. |
| `CONTRACT_VERIFIED` | Se verificaron contratos y límites entre componentes. |
| `CHROMIUM_VERIFIED` | Se probó contra el host oficial utilizando Chromium. |
| `NODE_VERIFIED` | Se probó contra el host oficial utilizando Node.js. |
| `PARTIAL` | Implementación o validación incompleta. |
| `NOT_TESTED` | No existe evidencia suficiente de validación. |
| `BLOCKED` | La validación está bloqueada por una dependencia o limitación documentada. |

Los estados deben utilizarse de forma consistente.

No es obligatorio que todas las capacidades tengan todos los estados. Sí es obligatorio que no se presente evidencia inexistente como si estuviera verificada.

## 5.2 Evidencia por capacidad

Cada capacidad debe indicar:

- Estado de implementación.
- Estado de verificación.
- Runtime probado.
- Tipo de test ejecutado.
- Ubicación de los tests.
- Evidencia de integración real, si existe.
- Limitaciones conocidas.

Ejemplo conceptual:

| Capacidad | Implementación | Unit | Contract | Chromium | Node |
|---|---|---|---|---|---|
| `room.getPlayers` | Implemented | Verified | Verified | Verified | Not tested |
| `room.getBallPosition` | Implemented | Verified | Verified | Not tested | Not tested |

Los valores del ejemplo no deben copiarse sin comprobar la situación real del repositorio.

## 5.3 Group G

Revisar el estado del Group G.

No marcarlo como `DONE` mientras existan capacidades obligatorias sin evidencia suficiente según los criterios de aceptación de Stage 8.

Si el código está implementado pero falta validación, utilizar un estado que represente esa situación.

El objetivo de Group G es una auditoría de compatibilidad respaldada por evidencia, no solamente comprobar que existen métodos y tipos.

## 5.4 Porcentaje de cobertura

Revisar el porcentaje global de capacidades implementadas.

Separar, como mínimo:

- Capacidades implementadas.
- Capacidades verificadas unitariamente.
- Capacidades verificadas por contrato.
- Capacidades verificadas contra Chromium.
- Capacidades verificadas contra Node.
- Capacidades parciales o pendientes.

No utilizar un único porcentaje para representar simultáneamente implementación y validación.

Documentar cómo se calcula cada porcentaje.

## 5.5 Tests y evidencia

La matriz debe apuntar a tests reales existentes.

No inventar nombres de archivos, resultados ni ejecuciones.

Una prueba de contrato no debe contabilizarse como integración real contra el host oficial.

Una prueba con mocks tampoco debe contabilizarse como validación Chromium o Node.

---

# 6. Validación de integración

Una vez corregidos H-1 y H-2, ejecutar las validaciones disponibles.

## 6.1 Validación estática

Ejecutar los comandos reales definidos en el proyecto:

```bash
bun run typecheck
bun run lint
bun run build
```

Resolver todos los errores introducidos por esta etapa.

No modificar reglas de lint o TypeScript para ocultar errores.

## 6.2 Tests unitarios y de contrato

Ejecutar:

- Tests del SDK.
- Tests del Engine.
- Tests del transporte WebSocket.
- Tests de contratos de runtime.
- Tests de parsing y validación REP.
- Tests específicos de `getBallPosition()`.

Todos los tests existentes deben continuar pasando, excepto aquellos que se hayan actualizado justificadamente por cambios de contrato.

## 6.3 Integración Chromium

Ejecutar pruebas contra el host oficial utilizando Chromium.

Validar como mínimo:

- Creación y cierre de room.
- Consulta de posición de pelota.
- Consulta de pelota por identificador, si está soportada.
- Eventos críticos.
- Comportamiento ante desconexiones.
- Cierre limpio del Engine.

No declarar una capacidad `CHROMIUM_VERIFIED` si no se ejecutó realmente contra el host oficial.

## 6.4 Integración Node

Ejecutar únicamente las pruebas que el runtime Node experimental permita validar de forma real.

Las limitaciones existentes deben documentarse.

No marcar `NODE_VERIFIED` por haber ejecutado únicamente tests unitarios o mocks.

---

# 7. Consideraciones no funcionales

## Rendimiento

- No introducir colas ilimitadas.
- Evitar trabajo adicional por evento cuando el socket está saturado.
- No degradar innecesariamente el procesamiento de eventos de alta frecuencia.
- Mantener bajo el overhead del transporte REP.

## Escalabilidad

- La solución debe conservar el modelo actual de una room por Engine.
- No introducir soporte multi-room.
- Las estructuras de backpressure deben tener límites explícitos.

## Disponibilidad y resiliencia

- Los eventos críticos no deben perderse silenciosamente.
- Los fallos de transporte deben terminar en un estado conocido.
- Liberar recursos y listeners durante desconexiones.
- No dejar operaciones pendientes indefinidamente.

## Consistencia

- El SDK no debe asumir que recibió todos los eventos si el transporte reportó pérdidas.
- No prometer entrega exactly-once.
- Documentar las garantías reales de orden y entrega.
- La recuperación después de desconexiones debe ser explícita.

## Mantenibilidad

- Centralizar la clasificación de eventos.
- Evitar lógica de backpressure duplicada.
- Mantener los contratos de runtime desacoplados.
- No convertir `Room.ts` o `Engine.ts` en una refactorización general durante esta etapa.

## Seguridad

- No exponer tokens en logs.
- No introducir canales de recuperación sin autenticación.
- Mantener el límite de memoria y tamaño de mensajes.
- No permitir que una conexión saturada consuma recursos ilimitados.

## Observabilidad

- Registrar causas de desconexión.
- Exponer contadores de descarte y saturación.
- Mantener diagnósticos sin información sensible.
- Diferenciar errores del host, transporte y validación de requests.

---

# 8. Criterios de aceptación

La etapa se considera completada únicamente cuando:

- [ ] H-1 corregido.
- [ ] Eventos críticos protegidos contra descarte silencioso.
- [ ] Política de backpressure documentada.
- [ ] Límites de memoria definidos y probados.
- [ ] Secuencias REP verificadas.
- [ ] Desconexiones por saturación liberan correctamente los recursos.
- [ ] H-2 verificado contra documentación y comportamiento real del host.
- [ ] `getBallPosition()` tiene la semántica y los tipos correctos.
- [ ] SDK, Engine, REP y runtime adapters mantienen contratos consistentes.
- [ ] H-3 corregido en ambas matrices de documentación.
- [ ] Group G refleja el nivel real de validación.
- [ ] Porcentajes de implementación y verificación separados.
- [ ] Tests unitarios y de contrato satisfactorios.
- [ ] Integración Chromium ejecutada o sus bloqueos documentados.
- [ ] Integración Node documentada según la evidencia disponible.
- [ ] Typecheck, lint y build satisfactorios.
- [ ] No se introdujeron regresiones en la API pública existente.

---

# 9. Informe final requerido

Al finalizar, entregar un informe técnico con esta estructura:

## A. Resumen
- Hallazgos corregidos.
- Hallazgos pendientes.
- Estado general de la etapa.

## B. Cambios implementados
Para cada hallazgo:
- Archivos modificados.
- Decisión técnica tomada.
- Justificación.
- Impacto en contratos públicos o internos.

## C. Backpressure
- Clasificación de eventos.
- Política de descarte/coalescing.
- Política de eventos críticos.
- Límites de memoria.
- Comportamiento ante saturación.
- Garantías reales de secuencia y entrega.

## D. getBallPosition()
- Evidencia consultada.
- Semántica confirmada.
- Tipos implementados.
- Compatibilidad.
- Resultados de pruebas reales.

## E. API Parity
- Cambios en coverage matrix.
- Cambios en implementation status.
- Porcentajes actualizados.
- Capacidades pendientes de verificación.

## F. Validación
Tabla con:

| Validación | Resultado | Evidencia |
|---|---|---|
| Typecheck | | |
| Lint | | |
| Build | | |
| SDK tests | | |
| Engine tests | | |
| Contract tests | | |
| Chromium integration | | |
| Node integration | | |

## G. Riesgos pendientes
Enumerar cualquier limitación que impida considerar Stage 8 completamente verificada.

## H. Estado Git
Informar:
- Rama actual.
- Archivos modificados.
- Estado de working tree.
- Confirmación de que no se realizaron commits ni pushes.

---

# 10. Instrucción final

Trabajar de forma incremental y conservadora.

Primero investigar y reproducir los tres hallazgos. Después implementar H-1, H-2 y finalmente H-3.

No asumir que una solución es correcta solamente porque los tests unitarios pasan. La prioridad es preservar el contrato público, la consistencia del Engine y el comportamiento real contra el host oficial.

**No realizar commits, pushes, merges ni publicaciones.**

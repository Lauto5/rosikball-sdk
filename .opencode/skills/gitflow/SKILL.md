---
name: gitflow-workflow
description: Convenciones estrictas de Gitflow, nomenclatura de ramas, flujo de trabajo y mensajes de commit para el agente de desarrollo.
---

# Guía de Trabajo: Gitflow & Convenciones de Git

Cuando realices tareas que involucren control de versiones, creación de ramas, commits o preparación de Pull Requests, **DEBES** seguir estrictamente el modelo **Gitflow** y las convenciones detalladas a continuación.

---

## 1. Estructura de Ramas Principales

El repositorio se rige por dos ramas principales de vida infinita:

* **`main`** (o `master`): Contiene exclusivamente código en producción. **NUNCA** hagas commits directos ni merges de features directamente aquí.
* **`develop`**: Rama de integración para el próximo release. Es la rama base por defecto para cualquier desarrollo nuevo.

---

## 2. Ramas de Soporte (Nomenclatura Obligatoria)

Antes de escribir o modificar código, verifica en qué rama te encuentras (`git branch --show-current`). Si estás en `main` o `develop`, crea una rama de soporte siguiendo este formato estricto:

### A. Features (`feature/*`)
* **Propósito:** Nuevas funcionalidades, mejoras o refactorizaciones no críticas.
* **Rama origen:** `develop`
* **Rama destino:** `develop`
* **Formato:** `feature/<ticket-id>-<descripcion-corta-en-kebab-case>`
* **Ejemplos:** 
  * `feature/AUTH-12-login-oauth`
  * `feature/add-user-profile`

### B. Bugfixes (`bugfix/*`)
* **Propósito:** Corrección de errores detectados en desarrollo antes de llegar a producción.
* **Rama origen:** `develop`
* **Rama destino:** `develop`
* **Formato:** `bugfix/<ticket-id>-<descripcion-corta-en-kebab-case>`
* **Ejemplos:** 
  * `bugfix/FIX-45-validar-email-nulo`
  * `bugfix/fix-header-alignment`

### C. Releases (`release/*`)
* **Propósito:** Preparación de una nueva versión para producción (ajustes menores, bump de versiones, documentación). No se permiten nuevas features aquí.
* **Rama origen:** `develop`
* **Rama destino:** `main` **Y** `develop`
* **Formato:** `release/v<MAJOR>.<MINOR>.<PATCH>` (Semantic Versioning)
* **Ejemplo:** `release/v1.2.0`

### D. Hotfixes (`hotfix/*`)
* **Propósito:** Corrección urgente de errores críticos en producción.
* **Rama origen:** `main`
* **Rama destino:** `main` **Y** `develop` (o la rama `release/*` activa si existe)
* **Formato:** `hotfix/v<MAJOR>.<MINOR>.<PATCH>-<descripcion>`
* **Ejemplo:** `hotfix/v1.2.1-fix-payment-crash`

---

## 3. Convención de Commits (Conventional Commits)

Todos los commits generados deben seguir la especificación de **Conventional Commits** para mantener un historial limpio y legible:

```text
<tipo>(<alcance opcional>): <descripción breve en imperativo>

[cuerpo opcional explicando el "qué" y el "por qué"]

[footer opcional: BREAKING CHANGE, Closes #123]
```

### Tipos permitidos:
* `feat`: Nueva característica o funcionalidad.
* `fix`: Corrección de un bug.
* `docs`: Cambios solo en la documentación.
* `style`: Cambios de formato (espacios, punto y coma, etc.) que no afectan la lógica.
* `refactor`: Cambio de código que no corrige un bug ni añade una feature.
* `perf`: Cambio de código que mejora el rendimiento.
* `test`: Añadir o corregir tests.
* `chore`: Tareas de mantenimiento, actualización de dependencias o configuración de build.

**Ejemplos válidos:**
* `feat(auth): agregar autenticación con JWT`
* `fix(api): manejar timeout en la consulta de usuarios`
* `refactor(cart): simplificar cálculo de impuestos`

---

## 4. Flujo de Trabajo Paso a Paso para el Agente

1. **Verificación inicial:** Ejecuta `git status` y `git branch` antes de comenzar cualquier tarea.
2. **Aislamiento:** Si la tarea implica código nuevo, asegúrate de estar actualizado con `develop` (`git checkout develop && git pull`) y crea la rama correspondiente (`git checkout -b feature/...`).
3. **Commits atómicos:** Realiza commits pequeños, lógicos y autocontenidos. No mezcles refactorizaciones con nuevas funcionalidades en un mismo commit.
4. **Limpieza:** Antes de finalizar la tarea, verifica que no queden archivos temporales, logs de depuración (`console.log`, `print`) ni cambios sin trackear indeseados.
5. **Integración (No destructiva):**
   * Nunca uses `git push --force` en `main` o `develop`.
   * Al fusionar ramas locales hacia `develop` o `main`, utiliza `--no-ff` (`git merge --no-ff feature/...`) para preservar el historial de la rama de funcionalidad.
   * Si el flujo del proyecto usa Pull Requests, deja la rama lista, pusheada (`git push -u origin <rama>`) y redacta un resumen claro indicando la rama destino (`develop` o `main`).

---

## 5. Reglas de Oro (Restricciones)

* **PROHIBIDO** hacer commits directos en `main`.
* **PROHIBIDO** hacer commits directos en `develop` (salvo inicialización del repo o resolución explícita solicitada por el usuario).
* **PROHIBIDO** eliminar las ramas `main` o `develop`.
* Si tienes dudas sobre si un cambio debe ir a `develop` (bugfix) o a `main` (hotfix), **pregunta al usuario** antes de crear la rama.

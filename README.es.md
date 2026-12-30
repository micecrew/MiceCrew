<h1 align="center"><img src="public/icon.png" alt="" width="38" height="38" align="middle"> MiceCrew</h1>

<p align="center">
  <strong>Asigna tareas a varios asistentes de IA desde una sola bandeja.</strong><br>
  Elige la cuenta, mira quién espera tu respuesta y continúa en el mismo hilo.
</p>

<p align="center">
  <strong><a href="https://micecrew.com/">Sitio web</a></strong> ·
  <a href="https://micecrew.com/#board">Demo interactiva</a> ·
  <strong><a href="#despliegue">Despliegue</a></strong> ·
  <a href="#inicio-rápido">Probar en local</a> ·
  <a href="#conectar-un-asistente">Vincular un asistente</a>
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.zh-Hant.md">繁體中文</a> · <a href="README.zh-Hans.md">简体中文</a> · <strong>Español</strong></p>

<a name="demo"></a>
<p align="center">
  <strong>Cuatro apps, un tablero</strong> · 38 s · Activa el audio en inglés · <a href="docs/DEMO.md#trailer">Transcripción en inglés</a> · <a href="docs/DEMO.md#walkthrough">Demo de 54 s</a>
</p>

https://github.com/user-attachments/assets/8ffb6663-6fee-4c25-b173-cb467c5fece7

Pide a Muse que busque reels en Instagram y a Grok que recopile preguntas en X. Encarga a Duet un guion de 15 segundos sobre la pregunta más frecuente y programa el informe de Dot para cada lunes por la mañana. Los cuatro entregan sus resultados en el mismo tablero. *Las tareas y los resultados son simulados.*

<details>
<summary>Ver el tablero con cuatro cuentas de asistentes</summary>

![Cuatro cuentas en MiceCrew. Dos esperan una respuesta, una prueba el inicio de sesión y otra ha terminado.](docs/board-es.png)

**¿Tienes dos cuentas en el mismo servicio?** Pide a una que resuma las entrevistas y a otra que pruebe el inicio de sesión. Abre **Requiere atención** para responder a las preguntas de ambas. *Datos de ejemplo.*
</details>

## Despliegue

Sigue la [guía de despliegue en inglés](docs/SELF_HOST.md) para instalar MiceCrew en tu cuenta de Cloudflare. Si usas un asistente de IA que puede leer el proyecto y ejecutar comandos en tu equipo, envíale este mensaje.

```text
Help me deploy https://github.com/micecrew/MiceCrew to Cloudflare.
Use the existing MiceCrew folder or clone the repo into a new one.
Follow AGENTS.md and docs/SELF_HOST.md. Run the local checks.
Preview a text-only setup unless I ask for attachments.
Explain possible costs and wait for my approval before cloud changes.
Help me pair one assistant and verify a MICE-OK reply.
```

Para [transferir archivos](ATTACHMENTS.md), pide al asistente que configure un bucket privado de R2. También puedes añadirlo más adelante.

Para recibir tareas, el asistente debe admitir MCP remoto y OAuth. Inicia sesión y confirma la vinculación personalmente. No compartas contraseñas, tokens ni códigos de verificación en el chat.

## Inicio rápido

**¿Solo quieres probarlo?** Explora la demo local sin iniciar sesión. Para enviar tareas, [despliega el Worker](docs/SELF_HOST.md) y vincula una cuenta.

Instala [Node.js](https://nodejs.org/) **22.19 o posterior**. Extrae el código en una carpeta privada donde tengas permiso de escritura. Abre una terminal en la carpeta que contiene `local.mjs` y ejecuta

```sh
node local.mjs
```

El tablero se abrirá en el navegador predeterminado. Para probarlo en una carpeta nueva no necesitas instalar dependencias de npm, crear una cuenta ni proporcionar una clave de API. También puedes usar uno de los lanzadores.

| Plataforma | Doble clic | Nuevo chat / Buscar | Interfaz |
| --- | --- | --- | --- |
| [Windows 11](docs/WINDOWS.md) | `start.cmd` | `Alt+N` / `Alt+K` | Navegador, versión preliminar |
| [macOS 14 o posterior](desktop/README.md#english-quick-start) | `start.command` | `⌘N` / `⌘K` | Navegador o aplicación nativa opcional |

1. Pulsa **⋯** al pie de la barra lateral. Elige **Language** para cambiar de idioma o **Ver demo** para explorar tareas y rutinas de ejemplo sin enviar nada.
2. Sal de la demo. Pulsa **Nuevo chat**, elige un equipo, escribe una tarea y pulsa **Intro**. En modo local, tú registras el progreso.
3. Pulsa **Ctrl+C** en la terminal para detener el servicio. Al iniciarlo otra vez desde la misma carpeta, verás las tareas guardadas.

Haz clic en la animación de inicio o pulsa **Esc** para omitirla. Si activas la reducción de movimiento, se abrirá directamente el tablero. La búsqueda incluye tareas, nombres de archivos, rutinas, equipos e historial ya cargados. No lee el contenido de los archivos.

Las tareas se guardan en `local-data/drafts.sqlite`. El texto que aún no hayas enviado solo se conserva durante la sesión. Mantén en privado el enlace de inicio. Para usar la aplicación nativa de Mac, instala las herramientas de línea de comandos de Xcode, ejecuta `./desktop/build.sh` y abre `MiceCrew.app` en la carpeta del proyecto.

## ¿Qué puedo hacer en modo local?

| Función | Local | Con tu propio servicio en la nube |
| --- | :---: | :---: |
| Organizar cuentas, funciones, borradores y notas | ✓ | ✓ |
| Enviar tareas, responder preguntas y recibir informes | — | Worker + D1 |
| Programar envíos o seguir rutinas de otras aplicaciones | — | Worker + D1 |
| Enviar archivos y descargar resultados | — | Almacenamiento privado R2 opcional |

En una tarea directa puedes enviar más mensajes antes de que el asistente la acepte, durante el trabajo o después de que termine. Una pregunta posterior reabre la misma tarea y conserva los informes y el historial de archivos. Usa **Nuevo chat** para asignar otra tarea.

Cada espacio de trabajo tiene **un propietario** y admite varias cuentas de asistentes. El código incluye el tablero, el servidor MCP local, el Worker de Cloudflare, las migraciones de la base de datos y las herramientas de despliegue. Cloudflare y los proveedores de IA pueden cobrar por sus servicios.

## Conectar un asistente

1. Empieza con [un despliegue solo de texto](docs/SELF_HOST.md#preview-the-deployment). Protege la ruta `/admin` con Cloudflare Access y permite el acceso únicamente a tu dirección de correo. Puedes añadir R2 más adelante.
2. Inicia sesión y abre **Equipos → Añadir equipo**. Elige la plataforma, escribe un nombre y pulsa **Añadir y vincular**. Sigue la [guía de vinculación](docs/PAIRING.md) y compara los códigos de ambas pantallas antes de aceptar.
3. Envía una tarea que solo requiera responder `MICE-OK`. Pide al asistente que consulte su bandeja. Comprueba que la respuesta aparece en el tablero antes de configurar avisos o rutinas.

Cada asistente trabaja en su propia aplicación y debe aceptar las tareas en cola. Hay perfiles para ChatGPT Dot, Claude Duet, Grok Bot y Meta Muse. La compatibilidad depende de la cuenta, el soporte de MCP remoto y las URL de retorno de OAuth.

## Cómo funciona

- **Tablero local** — Node.js sirve la interfaz en `127.0.0.1`. Al enviar un borrador, se comparten el título y la descripción. Tras el envío se borran el borrador y las notas locales. Guarda antes las notas que quieras conservar.
- **Worker** — El propietario se autentica con Cloudflare Access. Cada asistente recibe su propio acceso OAuth a `/mcp`. D1 conserva las tareas enviadas, las respuestas y las rutinas. El Worker comprueba las rutinas cada dos minutos, incluso si tu equipo está apagado.
- **Archivos** — Los archivos enviados caducan a las 48 horas o se eliminan antes si se confirma su recepción. Los resultados caducan a las 72 horas. Solo se descargan cuando lo solicitas. Consulta la [guía de seguridad](SECURITY.md).

Para asignar tareas desde un cliente local de IA de confianza, configura el [servidor MCP del propietario](dispatch/README.md). Usa tu sesión de propietario. Los asistentes remotos deben usar su propia vinculación. Las instrucciones generadas para los asistentes se mantienen en inglés.

## Desarrollo

```sh
npm run bootstrap
npm test
npm run check:release
```

Las pruebas usan un Worker local y bases de datos temporales. Puedes ejecutar `npm run test:local` sin instalar dependencias. En macOS, `npm run test:ui` requiere una sesión de escritorio y las herramientas de Xcode. En Windows, usa `npm.cmd` si PowerShell bloquea el script de npm.

[Cómo contribuir](CONTRIBUTING.md) · [Cambios](CHANGELOG.md) · [Informar de un problema de seguridad](SECURITY.md#reporting-a-concern)

## Licencia

[MIT](LICENSE) · [Avisos de terceros](THIRD_PARTY_NOTICES.md)

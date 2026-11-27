---
name: browser-ichabod
description: "Adapter: Ichabod for the browser interface. Load when an Artemis skill needs browser and the workspace's integrations config names Ichabod. Not for direct use."
metadata:
  artemis-adapter-category: "browser"
  artemis-adapter-tool: "ichabod"
  artemis-adapter-operations: "open, read, screenshot, act"
  artemis-adapter-connector: "Ichabod (no official API or MCP documentation was found, so no base URL is stated)"
---

# Ichabod adapter for browser

Load `artemis:conventions` first. A core skill calls this adapter; a person never runs it directly.

## Interface

Every adapter in the `browser` category implements the same operations with the same inputs and outputs, so a core skill never knows which tool is behind it.

| Operation | Inputs | Returns |
|---|---|---|
| `open` | `url` | `{ session_id, url, title, status }` |
| `read` | `session_id`, `format` (text, markdown or html; default markdown) | `{ url, title, content }` |
| `screenshot` | `session_id`, `full_page` (boolean, default false) | `{ file_path, width, height }` |
| `act` | `session_id`, `action` (click, type, select, scroll, wait), `target` (selector or visible text), `value` (optional) | `{ ok, url, title }` |

An operation the tool's API cannot do stays in the interface and returns `{ "error": "unsupported", "detail": "<reason>" }`; the calling skill then stops at that step and says what would unlock it.

## Field mapping

The mapping between the interface's fields and this tool's fields lives in Quiver, in the workspace's integrations config under `integrations.browser.ichabod`, filled in by `/artemis:onboarding`. Read it before the first call. Never hard-code a workspace's field names here.

When the mapping is missing, stop and say: "Ichabod is connected but not mapped. Run `/artemis:onboarding` to map its fields."

This adapter reads no config keys, because no Ichabod call is specified.

## Calls

Verification result: a web search for Ichabod's official documentation (API reference, MCP server or developer guide) returned no vendor page. Several unrelated projects share the name, and none of them has a documented browser-session API that matches this interface. Because every call must be verified against the vendor's official documentation, this adapter specifies none. The calling skill stops at the step and names what would unlock it: the official Ichabod API or MCP documentation, or a different `browser` adapter (Browserbase or Playwright local).

### Auth

Not specified: no authentication scheme was found in official documentation.

### `open`

Not supported by Ichabod's API: no official documentation of a session or navigation call was found. Return `{ "error": "unsupported", "detail": "No official Ichabod API or MCP documentation was found, so open is not specified." }`.

Run only on a decision answered yes or by the calling skill's declared carry-out; the calling skill completes the decision.

### `read`

Not supported by Ichabod's API: no official documentation of a page-read call was found. Return `{ "error": "unsupported", "detail": "No official Ichabod API or MCP documentation was found, so read is not specified." }`.

### `screenshot`

Not supported by Ichabod's API: no official documentation of a screenshot call was found. Return `{ "error": "unsupported", "detail": "No official Ichabod API or MCP documentation was found, so screenshot is not specified." }`.

### `act`

Not supported by Ichabod's API: no official documentation of an interaction call was found. Return `{ "error": "unsupported", "detail": "No official Ichabod API or MCP documentation was found, so act is not specified." }`.

Run only on a decision answered yes or by the calling skill's declared carry-out; the calling skill completes the decision.

## Rate limits

No numeric limit is documented, because no official Ichabod documentation was found. At any limit response, stop and report it.

## Errors

- **401 or 403:** stop. Say which service refused and that its connection needs to be renewed. In the agent this pauses the job (spec, "Auth failures").
- **429 or a documented limit:** stop the current operation and report the limit. The agent's carry-out backs off; a session reports the limit and the reset time when the tool gives one.
- **Not found:** return an empty result, never a guessed one.

No Ichabod-specific status codes or error shapes were found in official documentation.

## Data handling

Return ids and the fields the interface names. Never copy a contact record, an email body or any other payload into an artifact, a log or memory unless the calling skill's deliverable needs that field.

This category returns session ids, page urls, titles, page content and screenshot file paths. It never copies cookies, form values the person typed, or page content beyond what the calling skill needs.

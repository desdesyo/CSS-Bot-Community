# CSS v34 / CSS Bot Community Project Context (Effective as of 2024-06-SOLO)

## Target repository, branch, and canonical deployment
- Repository: desdesyo/CSS-Bot-Community
- Target branch: sdk-foundation (authoritative native GameDLL/VSP integration)
- UI/prototype branch: github-chat-prototype (SOLO.Chat deployment per contract)
- Installer branch: main (desdesyo/modhaul for CSS Overhaul staging)
- Game root: C:\Games\Counter-Strike Source v34
- Canonical linked application: [SOLO.Chat](https://cssbc-github-chat.descapan.workers.dev/)

## Authoritative build provenance (sdk-foundation)
- Latest verified Win32 workflow run: 43487000595
- Commit: e76ad4a7dcbc08e125aa73092596cc875b8cccc2
- Jobs: build-vsp, build-v34-gamedll, build-installer; all succeeded
- Resulting assets:
  - VSP DLL: cssbc.vsp
  - GameDLL: binserver.dll (CSSBC-integrated)
  - Installer: CSSBC_Setup.exe
- Integration script: tools/integrate-v34-gamedll.ps1
- Integration points:
  - portable CSSBC core directory
  - sdk/server/CSSBC_EngineAdapter.cpp
  - CC Bot Update hook (InPlace, Including Detailed)

## SourceMod/PCBridge/CSS Overhaul status
- SDK foundation is natively threaded. The optional SourceMod prototype in sdk-foundation/sourcemod/scripting/cssbc.sp (current commands: sm_cssbc, sm_support, sm_juggernaut) does NOT spawn squad, implement armor plates, full bot nav, or final HUD/VGUI, so it should not be presented as complete functionality.

## Game-filename constraints
- Game-access operations are SCANNING & ENUMERATION ONLY. Never write game files.
- Installers use backup rules and require local confirm before replacement:
  - binserver.dll → binserver.dll.cssbc-backup
  - VSP: cstrike\addons\cssbc\bin\CSSBC_VSP.dll
  - VSP manifest: cstrike\addons\cssbc.vdf
- For SourceMod plugin deployment, use only the dedicated verified .smx installer from GitHub; locally, only read/write-approved local text files (via computer_write_text_file with existing-file SHA-256 or NEW only into a verified parent folder).

## Context branches and overlap
- sdk-foundation: authorative source and build (native GameDLL/vsp, core Loop includes NOT Sparse Bots currently, but rollback should not rewrite anything else).
- github-chat-prototype: SOLO.Chat UI/prototype only, uses agent-skills for policy-driven analysis/retrieval capabilities.
- modhaul/main: CSS Overhaul staging, currently only quick cssbc.smx push and native/CSSBC_Native.cpp; not source of truth for mod features.

## Common typed references (persistent)
- GameRoot: C:\Games\Counter-Strike Source v34
- Server DLL: C:\Games\Counter-Strike Source v34\cstrike\binserver.dll
- CSSBC path: cstrike\addons\cssbc\bin\CSSBC_VSP.dll, cstrike\addons\cssbc.vdf
- SourceMod plugins: cstrike\addons\sourcemod\plugins\cssbc.smx

## Self-healing as an agent pattern
- Test-run metadata storage: web-chat/tester-run-metadata.json (latest current/last-run populated; no cohort field).
- Progressive rollout: Add progressive singleton tests and drift into a new run file; doc only (agent-skills.css-v34-project-context.md) continues to track checkfile behaviour per scoped file.

## Interface contract
- If in conversation state that has needed gameRoot, repos, or branches: use ONLY desdesyo/CSS-Bot-Community (sdk-foundation or github-chat-prototype) unless explicitly directed to another workspace; treat modhaul/main as staging/stage-only.
- When deploying to Cloudflare via workflow: compare SHA against .github/workflows/deploy-github-chat.yml; verify live app link against canonical https://cssbc-github-chat.descapan.workers.dev/.

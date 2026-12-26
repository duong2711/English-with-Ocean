---
name: agent-skills-authoring
description: Use when creating, installing, editing, evaluating, packaging, or troubleshooting Agent Skills for this repository or coding agents.
---

# Agent Skills authoring — LDD English

Follow the Agent Skills specification: https://agentskills.io/specification

1. Define one capability and a precise activation boundary. The description must state what it does and when to use it.
2. Use a lowercase hyphenated directory/name matching the SKILL.md `name`.
3. Keep SKILL.md concise. Put longer instructions in relative `references/`, deterministic checks in `scripts/`, and fixed resources in `assets/`.
4. Use progressive disclosure: load only references needed for the current task.
5. Include positive activation prompts and near-miss negative prompts. Evaluate false positives.
6. Validate frontmatter, folder/name match, references, script syntax, and eval JSON.
7. Record source URL, pinned commit, license, and omitted dependencies. Do not imply that a partial copy includes the upstream runtime.
8. Verify the intended agent's project skill path. Repository files do not install Skills into unrelated runtimes.

## Project discovery paths
- Codex: `.agents/skills/<skill-name>/SKILL.md`
- Claude Code: `.claude/skills/<skill-name>/SKILL.md`

ChatGPT web does not become permanently skill-installed merely because these repository files exist. Read and apply the source files when available.

Definition of done: specific trigger; concise guidance; valid references; recorded provenance/license; structural validation; positive and near-miss evals; explicit runtime limitations.

#!/bin/sh
# SessionStart hook for the Artemis plugin.
# A hook cannot run a skill. It prints instructions; Claude Code adds a
# SessionStart hook's plain-text stdout to the model's context, and the
# model then invokes the skills.
cat <<'MSG'
Artemis is installed. Before your first reply in this session:
1. Load the artemis:conventions skill.
2. If the Quiver tools are available, invoke /artemis:brief and show its output before anything else. If they are not available, say in one line that the Quiver connector is not connected and that /artemis:onboarding sets it up.
MSG

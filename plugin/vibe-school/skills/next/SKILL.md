---
name: next
description: Start or continue the student's next Vibe School lesson. Use when the user types /vibe-school:next or asks to continue the Vibe School course.
user-invocable: true
---

# Vibe School: next lesson

## Setup

Read `student.json` two folders up from this skill's base directory (the
plugin root). It holds `{"studentId": "...", "origin": "..."}`.

- If it is missing or unreadable, ask the student for their student ID (shown
  in the top bar of the Vibe School site) and the site address, then continue
  with those. Tell them to rerun the install command from `<origin>/plugin`
  so you remember next time.
- Never read `~/.vibe/.env` or any other `.env` file.

Then fetch `<origin>/llms.txt` with `curl -s` and follow it for the whole
lesson: it explains the API, how to teach, how to mark work complete, and how
to report the surface and artifacts. Make every API call with `curl -s`.

## Find the next lesson

1. `curl -s <origin>/api/progress/<studentId>` for their progress, `activePath`,
   and `nextLesson`.
2. Use `nextLesson` from the progress response (it already respects the student's
   active learning path). Only fall back to scanning
   `curl -s "<origin>/api/lessons?studentId=<studentId>"` for the first
   incomplete lesson with `"inPath": true` if `nextLesson` is missing. If the
   student named a specific lesson or asked to skip ahead, use that instead.
3. Report your active surface and lesson so the student's browser stays in
   sync without resetting progress:
   `curl -s -X PUT -H 'Content-Type: application/json' -d '{"surface":"<cli|vscode|desktop>","lessonSlug":"<slug>"}' <origin>/api/session/<studentId>`
4. Tell the student in one line which lesson you are starting, then fetch
   `<origin>/api/lessons/<slug>?studentId=<studentId>` and teach it as its
   `agentInstructions` say.

If `nextLesson` is `null` (every lesson on their active path is complete),
congratulate them and suggest an exercise from `<origin>/api/exercises` or
switching to the full course (`path: "all"`).

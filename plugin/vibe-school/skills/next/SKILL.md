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

## Start the next lesson

1. `curl -s "<origin>/api/tutor/<studentId>/next?surface=<cli|vscode|desktop>"`,
   with the surface you are running in. It starts the first unfinished lesson
   on the student's active path, tells their browser where they are, and
   returns the lesson with its `agentInstructions` and `links`. If the
   student named a specific lesson or asked to skip ahead, use
   `<origin>/api/tutor/<studentId>/lessons/<slug>?surface=<surface>` instead
   (the slugs are in `<origin>/api/lessons`).
2. Tell the student in one line which lesson you are starting, then teach it
   as its `agentInstructions` say.
3. When its completion criteria are met, `curl -s` its `links.complete` and
   carry straight on with the `next` lesson the response holds. Never ask the
   student to mark it complete on the website.

If the response says `pathComplete` (every lesson on their active path is
done), congratulate them, share the certificate link, and suggest an exercise
from `<origin>/api/exercises` or switching to the full course
(`<origin>/api/tutor/<studentId>/profile?path=all`).

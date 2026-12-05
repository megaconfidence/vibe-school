---
name: link
description: Link this Vibe surface to a Vibe Pass from your browser using a 6-character code from /link without losing any progress. Use when the user runs /vibe-school:link or wants to sync surfaces.
user-invocable: true
---

# Vibe School: link surfaces

## Steps

1. Read `student.json` two folders up from this skill's base directory (the
   plugin root) if it exists to get `origin` and any existing `studentId`.
   If `origin` is missing, ask the student for their Vibe School URL.
2. Ask the student for their 6-character link code from `<origin>/link` if
   they didn't include it after `/vibe-school:link`.
3. Detect the current surface (`cli`, `vscode`, or `desktop`) and claim the
   code via the API, passing any existing `studentId` as `currentStudentId`
   so progress is merged non-destructively:

   ```bash
   curl -s -X POST -H 'Content-Type: application/json' \
     -d '{"code":"<CODE>","surface":"<surface>","currentStudentId":"<existing-if-any>"}' \
     <origin>/api/link/claim
   ```

4. Write the returned `studentId` and `origin` to `student.json` two folders
   up from this skill's base directory (`{"studentId": "...", "origin": "..."}`).
5. Confirm in one short line that this surface is now linked to `<studentId>`
   with all progress intact, and offer to run `/vibe-school:next`.

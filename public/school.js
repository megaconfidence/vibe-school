// Copyright (c) 2026 Zeke Sikelianos
// Licensed under the Apache 2.0 license found in the LICENSE file or at:
//     https://opensource.org/licenses/Apache-2.0
// Modified for Vibe School.
//
// Vibe School client API: student ID, progress cache, preferences, and the
// checkmark updates used by every page. Loaded synchronously in <head>.
(() => {
  const memory = {};

  function read(key) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? memory[key] || null : v;
    } catch (_e) {
      return memory[key] || null;
    }
  }

  function write(key, value) {
    memory[key] = value;
    try {
      localStorage.setItem(key, value);
    } catch (_e) {
      // Some browsers block localStorage. Keep the page working.
    }
  }

  function remove(key) {
    delete memory[key];
    try {
      localStorage.removeItem(key);
    } catch (_e) {}
  }

  function deviceId() {
    let id = read("deviceId");
    if (!id) {
      id =
        window.crypto && typeof window.crypto.randomUUID === "function"
          ? window.crypto.randomUUID()
          : `device-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      write("deviceId", id);
    }
    return id;
  }

  function slugOf(entry) {
    return typeof entry === "string" ? entry : entry.slug;
  }

  function asCompletion(entry) {
    return typeof entry === "string"
      ? { slug: entry, completedAt: null, source: "browser" }
      : entry;
  }

  // Paths by role. Mirrors src/lib/paths.ts.
  const PATHS = window.__schoolPaths || {};
  // [{slug, title, order, track, description, minutes, surfaces}] in order.
  const COURSE = window.__schoolCourse || [];
  // Path labels ("Terminal developer"). Mirrors PATH_LABELS in src/lib/paths.ts.
  const PATH_LABELS = window.__schoolPathLabels || {};

  // "all" or a filtered path (same as isPathId in src/lib/paths.ts).
  function isPath(p) {
    return p === "all" || Array.isArray(PATHS[p]);
  }

  // [{id, label, icon}] for every surface, from src/lib/tracks.ts.
  const SURFACES = window.__schoolSurfaces || [];

  function isSurface(s) {
    return SURFACES.some((x) => x.id === s);
  }

  // Writes to the student's record go out one at a time. The API reads,
  // changes and saves the whole record, so two writes in flight together (a
  // surface report and a path change, say) could undo each other.
  let writing = Promise.resolve();
  function serial(task) {
    const run = writing.then(() => task());
    writing = run.catch(() => null);
    return run;
  }

  // Cross-surface session sync: the newest session followed here, the last
  // one this browser reported, and the one whose strip was dismissed (each
  // by its updatedAt).
  const SESSION_KEYS = [
    "school:session-seen",
    "school:session-mine",
    "school:session-dismissed",
  ];
  // True while following a surface picked elsewhere, so it isn't sent back.
  let following = false;

  window.school = {
    read: read,
    write: write,
    remove: remove,

    getStudentId: () => read("studentId"),
    setStudentId: (id) => {
      // Another student: session sync starts over.
      if (read("studentId") !== id) {
        for (const key of SESSION_KEYS) remove(key);
      }
      write("studentId", id);
    },
    getDeviceId: deviceId,

    // Preferences picked on /start. Surface also drives <SurfaceTabs>.
    getSurface: () => read("school:surface"),
    // Every surface picker on the page (SurfaceTabs, the launch bar)
    // listens for "school:surface" so they stay in sync. A pick made here
    // also goes to the server, so Vibe and the student's other browsers
    // follow; a surface followed from there isn't sent back.
    setSurface: function (s) {
      write("school:surface", s);
      document.documentElement.dataset.surface = s;
      document.dispatchEvent(
        new CustomEvent("school:surface", { detail: { surface: s } }),
      );
      if (following || !this.getStudentId()) return;
      // The session known now is older than this pick: never follow it back.
      const known = this.getActiveSession();
      if (known?.updatedAt > (read("school:session-seen") || "")) {
        write("school:session-seen", known.updatedAt);
      }
      this.reportSession({ surface: s });
    },
    getRole: () => read("school:role"),
    setRole: (r) => {
      write("school:role", r);
      document.documentElement.dataset.role = r;
    },
    // The path picked in this browser, else the one on the student's
    // profile (what the tutor follows), else a default from role and
    // surface (same rule as defaultPath in src/lib/paths.ts).
    getPath: function () {
      const saved = read("school:path");
      if (isPath(saved)) return saved;
      const progress = this.getCachedProgress() || {};
      const prof = progress.profile || {};
      const synced = prof.path || progress.activePath;
      if (isPath(synced)) return synced;
      const role = read("school:role") || prof.role;
      const surface = read("school:surface") || (prof.surfaces || [])[0];
      if (role === "team-lead") return "team-lead";
      if (role === "knowledge-worker" || surface === "work") return "work";
      if (surface === "vscode" || surface === "cli" || surface === "desktop")
        return surface;
      return "all";
    },
    // Saves the path here and, once enrolled, on the profile too, so the
    // tutor follows the same path. Resolves when the profile is saved.
    setPath: function (p) {
      write("school:path", p);
      return this.getStudentId()
        ? this.saveProfile({ path: p })
        : Promise.resolve(null);
    },
    pathLessons: function (p) {
      return PATHS[p || this.getPath()] || null;
    },
    /** The label of the student's path (or `p`), e.g. "Terminal developer". */
    pathLabel: function (p) {
      return (
        PATH_LABELS[p || this.getPath()] || PATH_LABELS.all || "Full course"
      );
    },

    // ---- Progress model, shared by every page ----
    course: () => COURSE,
    lessonInfo: (slug) => COURSE.find((l) => l.slug === slug) || null,
    /** Lessons on the student's path, in course order. */
    pathCourse: function (p) {
      const list = this.pathLessons(p);
      return list ? COURSE.filter((l) => list.indexOf(l.slug) !== -1) : COURSE;
    },
    /** { done, total, pct, next } for the student's path. */
    pathProgress: function (p) {
      const items = this.pathCourse(p);
      const done = items.filter((l) => this.isLessonComplete(l.slug)).length;
      const next = items.find((l) => !this.isLessonComplete(l.slug)) || null;
      return {
        done: done,
        total: items.length,
        pct: items.length ? Math.round((100 * done) / items.length) : 0,
        next: next,
      };
    },
    /** The lesson after `slug` on the student's path (navigation only). */
    nextOnPath: function (slug, p) {
      const items = this.pathCourse(p);
      const i = items.findIndex((l) => l.slug === slug);
      if (i !== -1) return items[i + 1] || null;
      const here = COURSE.find((l) => l.slug === slug);
      return (here && items.find((l) => l.order > here.order)) || null;
    },

    getCachedProgress: () => {
      try {
        return JSON.parse(read("progress") || "null");
      } catch (_e) {
        return null;
      }
    },
    setCachedProgress: (progress) => {
      write("progress", JSON.stringify(progress));
    },

    isLessonComplete: function (slug) {
      const p = this.getCachedProgress();
      return !!p?.completedLessons?.some((l) => slugOf(l) === slug);
    },
    getLessonCompletion: function (slug) {
      const p = this.getCachedProgress();
      const e = p?.completedLessons?.find((l) => slugOf(l) === slug);
      return e ? asCompletion(e) : null;
    },
    isExerciseComplete: function (slug) {
      const p = this.getCachedProgress();
      return !!p?.completedExercises?.some((e) => slugOf(e) === slug);
    },
    getExerciseCompletion: function (slug) {
      const p = this.getCachedProgress();
      const e = p?.completedExercises?.find((x) => slugOf(x) === slug);
      return e ? asCompletion(e) : null;
    },
    getArtifacts: function () {
      const p = this.getCachedProgress();
      return p?.artifacts || [];
    },
    getSurfacesUsed: function () {
      const p = this.getCachedProgress();
      return p?.surfacesUsed || [];
    },
    /** Where the student is active: { surface, lessonSlug, updatedAt }. */
    getActiveSession: function () {
      const p = this.getCachedProgress();
      return p?.activeSession || null;
    },
    /** True when this browser reported the session (not Vibe elsewhere). */
    isOwnSession: (session) =>
      !!session?.updatedAt && session.updatedAt === read("school:session-mine"),
    /** { id, label, icon } for a surface, or null. */
    surfaceInfo: (id) => SURFACES.find((s) => s.id === id) || null,

    getVisitedLessons: () => {
      try {
        return JSON.parse(read("visitedLessons") || "[]");
      } catch (_e) {
        return [];
      }
    },
    isLessonVisited: function (slug) {
      return this.getVisitedLessons().indexOf(slug) !== -1;
    },
    markLessonVisited: function (slug) {
      const v = this.getVisitedLessons();
      if (v.indexOf(slug) === -1) {
        v.push(slug);
        write("visitedLessons", JSON.stringify(v));
      }
    },

    enroll: async function () {
      const res = await fetch("/api/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: deviceId() }),
      });
      if (!res.ok) throw new Error("Enrollment failed");
      const data = await res.json();
      this.setStudentId(data.studentId);
      this.setCachedProgress(data.progress);
      return data;
    },

    saveProfile: function (fields) {
      const id = this.getStudentId();
      if (!id) return Promise.resolve(null);
      return serial(async () => {
        try {
          const res = await fetch(`/api/profile/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(fields),
            keepalive: true,
          });
          return res.ok ? res.json() : null;
        } catch (_e) {
          return null;
        }
      });
    },

    // Never rejects: offline or a restarting server just returns null.
    fetchProgress: async function () {
      const id = this.getStudentId();
      if (!id) return null;
      try {
        const res = await fetch(`/api/progress/${id}`);
        if (!res.ok) return null;
        const progress = await res.json();
        this.setCachedProgress(progress);
        this._followSession(progress);
        return progress;
      } catch (_e) {
        return null;
      }
    },

    // A session newer than any seen here (Vibe starting a lesson in the CLI,
    // another browser picking a surface): take its surface as this
    // browser's too. Only the preference changes, never progress.
    _followSession: function (progress) {
      const s = progress?.activeSession;
      if (!s?.updatedAt || s.updatedAt <= (read("school:session-seen") || ""))
        return;
      write("school:session-seen", s.updatedAt);
      if (!isSurface(s.surface) || s.surface === read("school:surface")) return;
      following = true;
      try {
        this.setSurface(s.surface);
      } finally {
        following = false;
      }
    },

    // Tells the server which surface or lesson this browser is on, so Vibe
    // and the student's other browsers can follow. Only the active session
    // changes, never progress. Skipped when the server already has it, so
    // repeats are free. Never rejects; there's no need to await it.
    reportSession: function (fields) {
      const id = this.getStudentId();
      const body = {};
      if (isSurface(fields?.surface)) body.surface = fields.surface;
      if (typeof fields?.lessonSlug === "string" && fields.lessonSlug) {
        body.lessonSlug = fields.lessonSlug;
      }
      if (!id || !(body.surface || body.lessonSlug)) {
        return Promise.resolve(null);
      }
      return serial(async () => {
        // Checked when its turn comes, after earlier reports have landed.
        if (this.getStudentId() !== id) return null;
        const known = this.getActiveSession();
        if (
          known &&
          (!body.surface || body.surface === known.surface) &&
          (!body.lessonSlug || body.lessonSlug === known.lessonSlug)
        ) {
          return null;
        }
        try {
          const res = await fetch(`/api/session/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            keepalive: true,
          });
          if (!res.ok) return null;
          const progress = await res.json();
          if (this.getStudentId() !== id) return null;
          this.setCachedProgress(progress);
          const at = progress.activeSession?.updatedAt;
          if (at) {
            write("school:session-mine", at);
            if (at > (read("school:session-seen") || "")) {
              write("school:session-seen", at);
            }
          }
          return progress;
        } catch (_e) {
          return null;
        }
      });
    },

    // Resolves after the first server fetch on this page (or right away when
    // not enrolled). Pages compare later progress against this baseline.
    ready: null,

    // Keyboard and ARIA for a group of tabs or radios: roving tabindex,
    // arrows, Home and End. `items` are buttons; `onSelect(el)` runs on
    // click and on keyboard moves. `attr` is "aria-selected" (tabs) or
    // "aria-checked" (radios).
    rovingGroup: (items, attr, onSelect) => {
      const list = Array.prototype.slice.call(items);
      const sync = () => {
        const on = list.find((b) => b.getAttribute(attr) === "true") || list[0];
        list.forEach((b) => {
          b.setAttribute("tabindex", b === on ? "0" : "-1");
        });
      };
      list.forEach((b, i) => {
        b.addEventListener("click", () => {
          onSelect(b);
          sync();
        });
        b.addEventListener("keydown", (e) => {
          let n = null;
          if (e.key === "ArrowRight" || e.key === "ArrowDown")
            n = list[(i + 1) % list.length];
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
            n = list[(i - 1 + list.length) % list.length];
          else if (e.key === "Home") n = list[0];
          else if (e.key === "End") n = list[list.length - 1];
          if (!n) return;
          e.preventDefault();
          onSelect(n);
          sync();
          n.focus();
        });
      });
      sync();
      return sync;
    },

    // A short burst of sunset squares from an element (lesson done).
    celebrate: (from) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const r = from
        ? from.getBoundingClientRect()
        : { left: innerWidth / 2, top: innerHeight / 3, width: 0, height: 0 };
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const colors = ["#FFAF01", "#FF8204", "#FA500F", "#E51300", "#C4001D"];
      const layer = document.createElement("div");
      layer.className = "burst";
      layer.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 24; i++) {
        const sq = document.createElement("i");
        const a = (Math.PI * 2 * i) / 24 + Math.random() * 0.4;
        const d = 60 + Math.random() * 90;
        sq.style.left = `${cx}px`;
        sq.style.top = `${cy}px`;
        sq.style.background = colors[i % colors.length];
        sq.style.setProperty("--x", `${Math.cos(a) * d}px`);
        sq.style.setProperty("--y", `${Math.sin(a) * d - 20}px`);
        layer.appendChild(sq);
      }
      document.body.appendChild(layer);
      setTimeout(() => layer.remove(), 1000);
    },

    // A small confirmation at the bottom of the screen.
    toast: (text) => {
      let el = document.getElementById("school-toast");
      if (!el) {
        el = document.createElement("div");
        el.id = "school-toast";
        el.className = "toast";
        el.setAttribute("role", "status");
        document.body.appendChild(el);
      }
      el.textContent = text;
      requestAnimationFrame(() => el.classList.add("is-on"));
      clearTimeout(el._t);
      el._t = setTimeout(() => el.classList.remove("is-on"), 1800);
    },

    copy: (text) => {
      if (!navigator.clipboard?.writeText) {
        return Promise.reject(new Error("Clipboard not available"));
      }
      return navigator.clipboard.writeText(text);
    },

    _complete: function (body) {
      const id = this.getStudentId();
      if (!id) return Promise.resolve(null);
      body.source = "browser";
      return serial(async () => {
        try {
          const res = await fetch(`/api/progress/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          if (!res.ok) return null;
          const progress = await res.json();
          this.setCachedProgress(progress);
          return progress;
        } catch (_e) {
          return null;
        }
      });
    },
    markComplete: function (lessonSlug) {
      return this._complete({ lessonSlug: lessonSlug });
    },
    markExerciseComplete: function (exerciseSlug) {
      return this._complete({ exerciseSlug: exerciseSlug });
    },

    // The finish-and-continue button at the end of a lesson or exercise
    // (FinishButton.astro): one control, two clicks on the same spot, and
    // its look says which. Not done, an empty box sits beside "Mark
    // complete"; the first click saves, the box fills and ticks, and the
    // control turns into the link to what's next ("Next: Skills" and an
    // arrow), which the second click follows. No helper text: the state
    // speaks. Options:
    //   kind    "lesson" or "exercise"
    //   target  () => where the second click goes: { href, label }, such
    //           as { href: "/trophy", label: "Claim your certificate" }
    //   save    () => a promise, truthy once saved. Leave it out where only
    //           Vibe marks it done: then it's just the link, with no box.
    //   saved   () => runs after a save, to redraw the rest of the page
    // Call render(done) whenever progress changes.
    finishButton: function (root, opts) {
      const control = root.querySelector("[data-finish-control]");
      const box = root.querySelector("[data-finish-box]");
      const status = root.querySelector("[data-finish-status]");
      const label = root.querySelector("[data-finish-label]");
      const ghost = root.querySelector("[data-finish-ghost]");
      const arrow = root.querySelector("[data-finish-arrow]");
      const live = root.querySelector("[data-finish-live]");
      const kind = opts.kind || "lesson";
      // What the checked box says to screen readers, so the link reads
      // "Lesson complete. Next: Skills".
      const doneText = `${kind[0].toUpperCase()}${kind.slice(1)} complete.`;
      // "link" (visitors, or only Vibe marks it), "todo", "saving", "done".
      let state = null;
      // Marked done with this button, so a poll sent before the save
      // landed can't undo it here.
      let clicked = false;
      // Clicks this soon after it turns into Next are ignored, so a quick
      // double-click can't skip past the change.
      let readyAt = 0;
      let settle = 0;

      const setText = (el, text) => {
        if (el.textContent !== text) el.textContent = text;
      };
      const setAttr = (name, value) => {
        if (value === null) control.removeAttribute(name);
        else if (control.getAttribute(name) !== value)
          control.setAttribute(name, value);
      };
      const reduced = () =>
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Restarts a one-shot animation class (main.css).
      const replay = (el, name) => {
        el.classList.remove(name);
        el.getBoundingClientRect();
        el.classList.add(name);
      };

      // Step 1 is a button with an empty box (Mark complete, also while
      // saving, so the width holds), step 2 the link to what's next with
      // the box checked. data-state styles the box.
      function draw(next) {
        const t = opts.target();
        const pressing = next === "todo" || next === "saving";
        state = next;
        root.setAttribute("data-state", next);
        setAttr("href", t.href);
        setAttr("role", pressing ? "button" : null);
        setAttr("aria-disabled", next === "saving" ? "true" : null);
        setAttr("aria-busy", next === "saving" ? "true" : null);
        box.hidden = next === "link";
        setText(status, next === "done" ? doneText : "");
        arrow.hidden = pressing;
        setText(label, pressing ? "Mark complete" : t.label);
      }

      // A new state, with motion: the label crossfades, the arrow slides
      // in, and the button eases from its old width to the new one
      // (--dur-2). `ticked` means the learner's own click just finished
      // it: the check pops in and, once it settles, the arrow nudges
      // toward what's next. None of it under reduced motion.
      function change(next, ticked) {
        const from = control.getBoundingClientRect().width;
        const was = label.textContent;
        const arrowWasHidden = arrow.hidden;
        clearTimeout(settle);
        control.classList.remove("is-morphing");
        control.style.width = "";
        box.classList.remove("finish-pop");
        ghost.textContent = "";
        draw(next);
        if (reduced()) return;
        if (ticked) replay(box, "finish-pop");
        if (arrowWasHidden && !arrow.hidden) {
          arrow.classList.remove("finish-arrow-in", "finish-nudge");
          replay(arrow, ticked ? "finish-nudge" : "finish-arrow-in");
        }
        if (label.textContent === was) return;
        ghost.textContent = was;
        replay(ghost, "finish-out");
        replay(label, "finish-in");
        const to = control.getBoundingClientRect().width;
        if (Math.abs(to - from) >= 1) {
          control.style.width = `${from}px`;
          control.getBoundingClientRect();
          control.classList.add("is-morphing");
          control.style.width = `${to}px`;
        }
        settle = setTimeout(() => {
          control.classList.remove("is-morphing");
          control.style.width = "";
          ghost.textContent = "";
        }, 400);
      }

      control.addEventListener("click", async (e) => {
        if (state === "link") return;
        if (state === "done") {
          // The link does the rest, unless it only just turned into Next.
          if (performance.now() < readyAt) e.preventDefault();
          return;
        }
        e.preventDefault();
        if (state !== "todo") return;
        change("saving");
        let ok = null;
        try {
          ok = await opts.save();
        } catch (_e) {}
        if (!ok) {
          change("todo");
          setText(live, "");
          this.toast("Couldn't save. Try again.");
          return;
        }
        clicked = true;
        readyAt = performance.now() + 400;
        change("done", true);
        this.celebrate(box);
        setText(live, doneText);
        // Safari doesn't focus links on click: keep focus here, so Enter or
        // Space goes on.
        if (document.activeElement === document.body) {
          control.focus({ preventScroll: true });
        }
        if (opts.saved) opts.saved();
      });
      // Space works like a button's in both steps, and a held key doesn't
      // repeat the click.
      control.addEventListener("keydown", (e) => {
        if (state === "link") return;
        if (e.key === " " || (e.key === "Enter" && e.repeat)) {
          e.preventDefault();
        }
      });
      control.addEventListener("keyup", (e) => {
        if (state !== "link" && e.key === " ") control.click();
      });

      return {
        render: (done) => {
          // A save in flight decides the next step itself.
          if (state === "saving") return;
          let next = "link";
          if (opts.save) next = done || clicked ? "done" : "todo";
          if (state === null || next === state) {
            draw(next);
            return;
          }
          // Vibe finished it while the page was open: the same guard.
          if (next === "done") readyAt = performance.now() + 400;
          change(next);
        },
      };
    },

    // Listeners re-render when progress changes (polling, enrollment).
    _listeners: [],
    onProgress: function (fn) {
      this._listeners.push(fn);
    },

    // Shared parts (the rail, exercise ticks), then every listener. Pages
    // draw their own lesson lists from onProgress (the homepage syllabus).
    updateAllCheckmarks: function () {
      this.updateRail();
      document.querySelectorAll("[data-exercise-slug]").forEach((el) => {
        const done = this.isExerciseComplete(
          el.getAttribute("data-exercise-slug"),
        );
        const status = el.querySelector(".exercise-status");
        const check = el.querySelector(".exercise-check");
        const dot = el.querySelector(".exercise-status-dot");
        if (status) status.classList.toggle("lesson-status--complete", done);
        if (check) {
          check.classList.toggle("hidden", !done);
          check.classList.toggle("flex", done);
        }
        if (dot) dot.classList.toggle("hidden", done);
      });
      this._listeners.forEach((fn) => {
        try {
          fn(this.getCachedProgress());
        } catch (e) {
          console.error(e);
        }
      });
    },

    // The rail on lesson pages holds every lesson. Only the student's path
    // shows, numbered along it like the lesson header ("5 of 16") so hidden
    // lessons leave no gaps, with a tick for each one done. A lesson off the
    // path shows only while it's being read, marked "+" (read out as extra)
    // so its title stays in line with the rest.
    updateRail: function () {
      const items = document.querySelectorAll("[data-rail-slug]");
      if (!items.length) return;
      const path = this.getPath();
      const onPath = this.pathCourse(path);
      items.forEach((el) => {
        const slug = el.getAttribute("data-rail-slug");
        const pos = onPath.findIndex((l) => l.slug === slug);
        const done = this.isLessonComplete(slug);
        const current = !!el.querySelector('[aria-current="page"]');
        el.hidden = pos === -1 && !current;
        el.classList.toggle("is-done", done);
        el.classList.toggle("is-extra", pos === -1);
        const mark = el.querySelector(".rail-mark");
        if (mark)
          mark.textContent =
            pos === -1
              ? "+"
              : done
                ? "\u2713"
                : String(pos + 1).padStart(2, "0");
        const state = el.querySelector(".rail-state");
        if (state)
          state.textContent =
            pos === -1 ? ", extra, not on your path" : done ? ", done" : "";
      });
      const label = document.getElementById("rail-path-label");
      if (label) label.textContent = this.pathLabel(path);
    },

    updateEnrolledIndicator: function () {
      const enrolled = !!this.getStudentId();
      document.documentElement.classList.toggle("is-enrolled", enrolled);
      document.querySelectorAll("[data-enrolled-only]").forEach((el) => {
        el.classList.toggle("hidden", !enrolled);
      });
    },
  };

  // ?sid= lets a tutor hand the browser a student ID. Handled here, before
  // any page script runs.
  try {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("sid");
    if (sid && /^[a-z]{1,32}-[a-z]{1,32}-\d{4}$/.test(sid)) {
      if (read("studentId") !== sid) {
        // A different student: drop everything tied to the previous one.
        for (const key of [
          "progress",
          "visitedLessons",
          "school:role",
          "school:path",
          "school:surface",
          "school:app",
          ...SESSION_KEYS,
        ]) {
          remove(key);
        }
      }
      write("studentId", sid);
      params.delete("sid");
      const qs = params.toString();
      window.history.replaceState(
        {},
        "",
        window.location.pathname + (qs ? `?${qs}` : "") + window.location.hash,
      );
    }
  } catch (_e) {}

  window.school.ready = window.school.getStudentId()
    ? window.school.fetchProgress().then((progress) => {
        // A path picked before paths synced to the profile: send it once,
        // so the tutor follows the same path as this browser.
        const local = read("school:path");
        if (progress && isPath(local) && !progress.profile?.path) {
          window.school.saveProfile({ path: local });
        }
        return progress;
      })
    : Promise.resolve(null);

  // Mark enrolled students before first paint, so pages can hide visitor-only
  // content without a flash.
  if (window.school.getStudentId()) {
    document.documentElement.classList.add("is-enrolled");
  }

  const s = read("school:surface");
  if (s) document.documentElement.dataset.surface = s;
  const r = read("school:role");
  if (r) document.documentElement.dataset.role = r;
})();

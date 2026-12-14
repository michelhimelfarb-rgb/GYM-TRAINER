"use strict";
(() => {
  const STORAGE_KEY = "working-set-v1";
  const PLANNED_SESSIONS = 4;
  const STRENGTH_SPORTS = new Set([
    "weightlifting", "powerlifting", "strength trainer", "functional fitness",
    "crossfit", "cross training", "hiit", "f45 training", "bodybuilding"
  ]);
  const BASE_MACROS = { kcal: 2600, protein: 180, fat: 75, fiber: 35 };
  const PHASES = {
    acumulacion: "Acumulación",
    intensificacion: "Intensificación",
    descarga: "Descarga"
  };
  const MUSCLE_LABELS = {
    chest: "Pecho",
    back: "Espalda",
    shoulders: "Hombros",
    quads: "Cuádriceps",
    hamstrings: "Isquios",
    glutes: "Glúteos",
    arms: "Brazos",
    calves: "Gemelos",
    core: "Core"
  };
  const MUSCLE_ORDER = ["chest", "back", "shoulders", "quads", "hamstrings", "glutes", "arms", "calves", "core"];

  const EXERCISES = [
    { name: "Back squat", group: "quads", targets: ["quads", "glutes", "hamstrings"], pattern: "squat", anchor: "squat", factor: 1, step: 2.5, rpe: 7.5 },
    { name: "Front squat", group: "quads", targets: ["quads", "glutes"], pattern: "squat", anchor: "squat", factor: 0.78, step: 2.5, rpe: 8 },
    { name: "Hack squat", group: "quads", targets: ["quads", "glutes"], pattern: "squat", anchor: "squat", factor: 0.95, step: 2.5, rpe: 8 },
    { name: "Leg press", group: "quads", targets: ["quads", "glutes", "hamstrings"], pattern: "squat", anchor: "squat", factor: 1.7, step: 2.5, rpe: 8 },
    { name: "Goblet squat", group: "quads", targets: ["quads", "glutes"], pattern: "squat", anchor: "squat", factor: 0.28, step: 1, rpe: 7.5 },
    { name: "Split squat", group: "quads", targets: ["quads", "glutes"], pattern: "single-leg", anchor: "squat", factor: 0.24, step: 1, rpe: 8 },
    { name: "Bulgarian split squat", group: "quads", targets: ["quads", "glutes"], pattern: "single-leg", anchor: "squat", factor: 0.2, step: 1, rpe: 8 },
    { name: "Walking lunge", group: "quads", targets: ["quads", "glutes"], pattern: "single-leg", anchor: "squat", factor: 0.2, step: 1, rpe: 8 },
    { name: "Deadlift", group: "hamstrings", targets: ["hamstrings", "glutes", "back"], pattern: "hinge", anchor: "deadlift", factor: 1, step: 2.5, rpe: 7.5 },
    { name: "Romanian deadlift", group: "hamstrings", targets: ["hamstrings", "glutes"], pattern: "hinge", anchor: "deadlift", factor: 0.65, step: 2.5, rpe: 7.5 },
    { name: "Sumo deadlift", group: "hamstrings", targets: ["hamstrings", "glutes", "quads"], pattern: "hinge", anchor: "deadlift", factor: 0.85, step: 2.5, rpe: 8 },
    { name: "Hip thrust", group: "glutes", targets: ["glutes", "hamstrings"], pattern: "hinge", anchor: "deadlift", factor: 0.9, step: 2.5, rpe: 8 },
    { name: "Good morning", group: "hamstrings", targets: ["hamstrings", "glutes", "back"], pattern: "hinge", anchor: "squat", factor: 0.3, step: 2.5, rpe: 8 },
    { name: "Leg curl", group: "hamstrings", targets: ["hamstrings"], pattern: "hinge", anchor: "squat", factor: 0.35, step: 1, rpe: 8 },
    { name: "Leg extension", group: "quads", targets: ["quads"], pattern: "squat", anchor: "squat", factor: 0.35, step: 1, rpe: 8 },
    { name: "Standing calf raise", group: "calves", targets: ["calves"], pattern: "calves", anchor: "squat", factor: 0.6, step: 2.5, rpe: 8 },
    { name: "Seated calf raise", group: "calves", targets: ["calves"], pattern: "calves", anchor: "squat", factor: 0.35, step: 2.5, rpe: 8 },
    { name: "Back extension", group: "glutes", targets: ["glutes", "hamstrings", "back"], pattern: "hinge", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Bench press", group: "chest", targets: ["chest", "shoulders", "arms"], pattern: "push", anchor: "bench", factor: 1, step: 1, rpe: 7.5 },
    { name: "Incline dumbbell press", group: "chest", targets: ["chest", "shoulders", "arms"], pattern: "push", anchor: "bench", factor: 0.35, step: 1, rpe: 8 },
    { name: "Dumbbell bench press", group: "chest", targets: ["chest", "shoulders", "arms"], pattern: "push", anchor: "bench", factor: 0.4, step: 1, rpe: 8 },
    { name: "Machine chest press", group: "chest", targets: ["chest", "shoulders", "arms"], pattern: "push", anchor: "bench", factor: 0.8, step: 1, rpe: 8 },
    { name: "Cable fly", group: "chest", targets: ["chest"], pattern: "push", anchor: "bench", factor: 0.2, step: 1, rpe: 8 },
    { name: "Dip", group: "chest", targets: ["chest", "arms", "shoulders"], pattern: "push", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Push-up", group: "chest", targets: ["chest", "arms", "shoulders"], pattern: "push", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Overhead press", group: "shoulders", targets: ["shoulders", "arms"], pattern: "push", anchor: "ohp", factor: 1, step: 1, rpe: 7.5 },
    { name: "Dumbbell shoulder press", group: "shoulders", targets: ["shoulders", "arms"], pattern: "push", anchor: "ohp", factor: 0.3, step: 1, rpe: 8 },
    { name: "Machine shoulder press", group: "shoulders", targets: ["shoulders", "arms"], pattern: "push", anchor: "ohp", factor: 0.75, step: 1, rpe: 8 },
    { name: "Arnold press", group: "shoulders", targets: ["shoulders", "arms"], pattern: "push", anchor: "ohp", factor: 0.28, step: 1, rpe: 8 },
    { name: "Lateral raise", group: "shoulders", targets: ["shoulders"], pattern: "push", anchor: "ohp", factor: 0.14, step: 1, rpe: 8 },
    { name: "Reverse fly", group: "shoulders", targets: ["shoulders", "back"], pattern: "pull", anchor: "ohp", factor: 0.12, step: 1, rpe: 8 },
    { name: "Face pull", group: "shoulders", targets: ["shoulders", "back"], pattern: "pull", anchor: "row", factor: 0.3, step: 1, rpe: 8 },
    { name: "Barbell row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 1, step: 1, rpe: 8 },
    { name: "Pendlay row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.95, step: 1, rpe: 8 },
    { name: "Chest-supported row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.75, step: 1, rpe: 8 },
    { name: "Cable row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.8, step: 1, rpe: 8 },
    { name: "Dumbbell row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.4, step: 1, rpe: 8 },
    { name: "T-bar row", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.85, step: 1, rpe: 8 },
    { name: "Lat pulldown", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: "row", factor: 0.95, step: 1, rpe: 8 },
    { name: "Pull-up", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Chin-up", group: "back", targets: ["back", "arms"], pattern: "pull", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Straight-arm pulldown", group: "back", targets: ["back"], pattern: "pull", anchor: "row", factor: 0.4, step: 1, rpe: 8 },
    { name: "Barbell curl", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "row", factor: 0.35, step: 1, rpe: 8 },
    { name: "Dumbbell curl", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "row", factor: 0.18, step: 1, rpe: 8 },
    { name: "Hammer curl", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "row", factor: 0.18, step: 1, rpe: 8 },
    { name: "Cable curl", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "row", factor: 0.3, step: 1, rpe: 8 },
    { name: "Triceps pushdown", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "bench", factor: 0.45, step: 1, rpe: 8 },
    { name: "Skull crusher", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "bench", factor: 0.35, step: 1, rpe: 8 },
    { name: "Overhead triceps extension", group: "arms", targets: ["arms"], pattern: "accessory", anchor: "bench", factor: 0.3, step: 1, rpe: 8 },
    { name: "Close-grip bench", group: "arms", targets: ["arms", "chest", "shoulders"], pattern: "push", anchor: "bench", factor: 0.7, step: 1, rpe: 8 },
    { name: "Hanging leg raise", group: "core", targets: ["core"], pattern: "core", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Cable crunch", group: "core", targets: ["core"], pattern: "core", anchor: "row", factor: 0.3, step: 1, rpe: 8 },
    { name: "Ab wheel", group: "core", targets: ["core"], pattern: "core", anchor: null, factor: 0, step: 1, rpe: 8 },
    { name: "Plank", group: "core", targets: ["core"], pattern: "core", anchor: null, factor: 0, step: 1, rpe: 8 }
  ];
  const EXERCISE_BY_NAME = new Map(EXERCISES.map((exercise) => [exercise.name.toLowerCase(), exercise]));
  const LIFT_DEFAULTS = EXERCISES.reduce((map, exercise) => {
    map[exercise.name.toLowerCase()] = {
      step: exercise.step,
      rpe: exercise.rpe,
      pattern: exercise.pattern,
      group: exercise.group
    };
    return map;
  }, {});

  const DURATION_EXERCISES = { 30: 5, 45: 6, 60: 7, 75: 8, 90: 9 };
  const GOAL_LABELS = {
    strength: "Fuerza",
    hypertrophy: "Hipertrofia",
    recomp: "Recomposición",
    health: "Salud",
    sport: "Deporte"
  };
  const SPLIT_LABELS = {
    full: "Cuerpo completo",
    upperlower: "Torso y pierna",
    ppl: "Push, pull y piernas"
  };
  const EXPERIENCE_LABELS = {
    beginner: "Principiante",
    intermediate: "Intermedio",
    advanced: "Avanzado"
  };
  const DURATION_WORDS = {
    30: "media hora",
    45: "tres cuartos de hora",
    60: "una hora",
    75: "hora y cuarto",
    90: "hora y media"
  };
  const DEFAULT_PROFILE = {
    duration: 60,
    goal: "hypertrophy",
    days: 4,
    split: "auto",
    experience: "intermediate",
    weights: {}
  };

  const MAIN_PICKS = {
    squatMain: {
      strength: ["Back squat", "Front squat", "Hack squat", "Leg press"],
      hypertrophy: ["Back squat", "Hack squat", "Leg press", "Front squat"],
      recomp: ["Back squat", "Leg press", "Hack squat", "Goblet squat"],
      health: ["Leg press", "Goblet squat", "Hack squat", "Back squat"],
      sport: ["Back squat", "Front squat", "Split squat", "Leg press"]
    },
    hingeMain: {
      strength: ["Deadlift", "Romanian deadlift", "Sumo deadlift", "Hip thrust"],
      hypertrophy: ["Romanian deadlift", "Deadlift", "Hip thrust", "Sumo deadlift"],
      recomp: ["Romanian deadlift", "Hip thrust", "Deadlift", "Sumo deadlift"],
      health: ["Hip thrust", "Romanian deadlift", "Leg curl", "Deadlift"],
      sport: ["Romanian deadlift", "Deadlift", "Hip thrust", "Sumo deadlift"]
    },
    pushH: {
      strength: ["Bench press", "Incline dumbbell press", "Dumbbell bench press", "Machine chest press"],
      hypertrophy: ["Bench press", "Incline dumbbell press", "Machine chest press", "Dumbbell bench press"],
      recomp: ["Bench press", "Incline dumbbell press", "Machine chest press", "Push-up"],
      health: ["Machine chest press", "Push-up", "Dumbbell bench press", "Incline dumbbell press"],
      sport: ["Bench press", "Dumbbell bench press", "Incline dumbbell press", "Push-up"]
    },
    pushV: {
      strength: ["Overhead press", "Dumbbell shoulder press", "Machine shoulder press", "Arnold press"],
      hypertrophy: ["Overhead press", "Dumbbell shoulder press", "Machine shoulder press", "Arnold press"],
      recomp: ["Overhead press", "Dumbbell shoulder press", "Machine shoulder press", "Arnold press"],
      health: ["Machine shoulder press", "Dumbbell shoulder press", "Arnold press", "Overhead press"],
      sport: ["Overhead press", "Dumbbell shoulder press", "Arnold press", "Machine shoulder press"]
    },
    pullH: {
      strength: ["Barbell row", "Pendlay row", "Chest-supported row", "Cable row"],
      hypertrophy: ["Barbell row", "Chest-supported row", "Cable row", "T-bar row"],
      recomp: ["Chest-supported row", "Cable row", "Barbell row", "Dumbbell row"],
      health: ["Chest-supported row", "Cable row", "Dumbbell row", "T-bar row"],
      sport: ["Barbell row", "Chest-supported row", "Dumbbell row", "Cable row"]
    },
    pullV: {
      strength: ["Lat pulldown", "Pull-up", "Chin-up"],
      hypertrophy: ["Lat pulldown", "Pull-up", "Chin-up"],
      recomp: ["Lat pulldown", "Pull-up", "Chin-up"],
      health: ["Lat pulldown", "Chin-up", "Pull-up"],
      sport: ["Pull-up", "Chin-up", "Lat pulldown"]
    }
  };

  const SLOT_CHOICES = {
    squatVariation: ["Front squat", "Hack squat", "Leg press", "Goblet squat"],
    squatUnilateral: ["Split squat", "Bulgarian split squat", "Walking lunge"],
    hingeVariation: ["Romanian deadlift", "Hip thrust", "Good morning", "Leg curl"],
    pushHVariation: ["Incline dumbbell press", "Machine chest press", "Dumbbell bench press", "Cable fly"],
    pullHVariation: ["Chest-supported row", "Cable row", "T-bar row", "Dumbbell row"],
    pullVVVariation: ["Pull-up", "Chin-up", "Lat pulldown"],
    latIsolation: ["Straight-arm pulldown", "Lat pulldown", "Pull-up"],
    lateral: ["Lateral raise", "Face pull", "Reverse fly"],
    rearDelt: ["Face pull", "Reverse fly", "Lateral raise"],
    chestIso: ["Cable fly", "Machine chest press", "Incline dumbbell press"],
    biceps: ["Dumbbell curl", "Barbell curl", "Hammer curl", "Cable curl"],
    triceps: ["Triceps pushdown", "Skull crusher", "Overhead triceps extension", "Close-grip bench"],
    legCurl: ["Leg curl"],
    legExtension: ["Leg extension"],
    glute: ["Hip thrust", "Back extension"],
    backExtension: ["Back extension"],
    calves: ["Standing calf raise", "Seated calf raise"],
    core: ["Hanging leg raise", "Cable crunch", "Ab wheel"]
  };

  const SESSION_TEMPLATES = {
    fullA: {
      name: "Full A",
      slots: [
        { role: "main", kind: "squatMain" },
        { role: "main", kind: "hingeMain" },
        { role: "main", kind: "pushH" },
        { role: "main", kind: "pullH" },
        { role: "accessory", kind: "calves" },
        { role: "core", kind: "core" },
        { role: "secondary", kind: "squatUnilateral" },
        { role: "secondary", kind: "pushV" },
        { role: "arms", kind: "biceps" }
      ]
    },
    fullB: {
      name: "Full B",
      slots: [
        { role: "main", kind: "hingeMain", variant: 1 },
        { role: "main", kind: "squatMain", variant: 1 },
        { role: "main", kind: "pushV" },
        { role: "main", kind: "pullV" },
        { role: "accessory", kind: "calves", variant: 1 },
        { role: "core", kind: "core", variant: 1 },
        { role: "secondary", kind: "pushHVariation" },
        { role: "secondary", kind: "pullHVariation" },
        { role: "arms", kind: "triceps" }
      ]
    },
    fullC: {
      name: "Full C",
      slots: [
        { role: "main", kind: "squatUnilateral" },
        { role: "main", kind: "hingeMain" },
        { role: "main", kind: "pushH" },
        { role: "main", kind: "pullH" },
        { role: "core", kind: "core" },
        { role: "accessory", kind: "calves" },
        { role: "secondary", kind: "pushV" },
        { role: "arms", kind: "biceps", variant: 1 },
        { role: "secondary", kind: "pullVVVariation" }
      ]
    },
    upperA: {
      name: "Upper A",
      slots: [
        { role: "main", kind: "pushH" },
        { role: "main", kind: "pullH" },
        { role: "main", kind: "pushV" },
        { role: "main", kind: "pullV" },
        { role: "secondary", kind: "pushHVariation" },
        { role: "accessory", kind: "chestIso" },
        { role: "secondary", kind: "rearDelt" },
        { role: "arms", kind: "biceps" },
        { role: "arms", kind: "triceps" }
      ]
    },
    upperB: {
      name: "Upper B",
      slots: [
        { role: "main", kind: "pushV" },
        { role: "main", kind: "pullV", variant: 1 },
        { role: "main", kind: "pushH", variant: 1 },
        { role: "main", kind: "pullH", variant: 1 },
        { role: "accessory", kind: "lateral" },
        { role: "arms", kind: "biceps", variant: 1 },
        { role: "arms", kind: "triceps", variant: 1 },
        { role: "secondary", kind: "rearDelt", variant: 1 },
        { role: "core", kind: "core", variant: 1 }
      ]
    },
    lowerA: {
      name: "Lower A",
      slots: [
        { role: "main", kind: "squatMain" },
        { role: "main", kind: "hingeVariation" },
        { role: "secondary", kind: "squatUnilateral" },
        { role: "accessory", kind: "legCurl" },
        { role: "accessory", kind: "calves" },
        { role: "core", kind: "core" },
        { role: "accessory", kind: "legExtension" },
        { role: "secondary", kind: "glute" },
        { role: "accessory", kind: "calves", variant: 1 }
      ]
    },
    lowerB: {
      name: "Lower B",
      slots: [
        { role: "main", kind: "hingeMain" },
        { role: "main", kind: "squatVariation" },
        { role: "secondary", kind: "glute" },
        { role: "accessory", kind: "legCurl" },
        { role: "accessory", kind: "calves", variant: 1 },
        { role: "core", kind: "core", variant: 1 },
        { role: "secondary", kind: "squatUnilateral", variant: 1 },
        { role: "accessory", kind: "legExtension" },
        { role: "core", kind: "core", variant: 2 }
      ]
    },
    pushA: {
      name: "Push A",
      slots: [
        { role: "main", kind: "pushH" },
        { role: "main", kind: "pushV" },
        { role: "secondary", kind: "pushHVariation" },
        { role: "accessory", kind: "lateral" },
        { role: "arms", kind: "triceps" },
        { role: "accessory", kind: "chestIso" },
        { role: "core", kind: "core" },
        { role: "arms", kind: "triceps", variant: 1 },
        { role: "secondary", kind: "pushV", variant: 1 }
      ]
    },
    pullA: {
      name: "Pull A",
      slots: [
        { role: "main", kind: "pullH" },
        { role: "main", kind: "pullV" },
        { role: "secondary", kind: "pullHVariation" },
        { role: "accessory", kind: "rearDelt" },
        { role: "arms", kind: "biceps" },
        { role: "arms", kind: "biceps", variant: 1 },
        { role: "core", kind: "core" },
        { role: "secondary", kind: "latIsolation" },
        { role: "accessory", kind: "rearDelt", variant: 1 }
      ]
    },
    legsA: {
      name: "Legs A",
      slots: [
        { role: "main", kind: "squatMain" },
        { role: "main", kind: "hingeMain" },
        { role: "secondary", kind: "squatVariation" },
        { role: "accessory", kind: "legCurl" },
        { role: "accessory", kind: "legExtension" },
        { role: "accessory", kind: "calves" },
        { role: "core", kind: "core" },
        { role: "secondary", kind: "glute" },
        { role: "accessory", kind: "calves", variant: 1 }
      ]
    }
  };
  const REP_SCHEMES = {
    strength: { main: 5, secondary: 6, accessory: 8, arms: 8, calves: 10, core: 10 },
    hypertrophy: { main: 6, secondary: 8, accessory: 10, arms: 12, calves: 12, core: 12 },
    recomp: { main: 6, secondary: 10, accessory: 12, arms: 12, calves: 12, core: 12 },
    health: { main: 8, secondary: 10, accessory: 12, arms: 12, calves: 12, core: 12 },
    sport: { main: 5, secondary: 8, accessory: 10, arms: 10, calves: 12, core: 10 }
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const parseDate = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  };
  const todayISO = isoOf(new Date());
  const addDays = (iso, n) => {
    const d = parseDate(iso);
    d.setDate(d.getDate() + n);
    return isoOf(d);
  };
  const mondayOf = (iso) => {
    const d = parseDate(iso);
    const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    return isoOf(d);
  };
  const dayIndex = (iso) => {
    const day = parseDate(iso).getDay();
    return day === 0 ? 7 : day;
  };
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const round = (n, dp = 0) => {
    const f = 10 ** dp;
    return Math.round(n * f) / f;
  };
  const roundTo = (n, step) => Math.round(n / step) * step;
  const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const unique = (xs) => Array.from(new Set(xs));
  const inRange = (iso, from, to) => iso >= from && iso <= to;
  const pct = (n, dp = 0) => `${round(n, dp)}%`;
  const signed = (n, dp = 0) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${round(Math.abs(n), dp)}`;
  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtInt = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
  const fmt1 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
  const fmtDateShort = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  const fmtDateLong = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const fmtWeekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
  const fmtDateEs = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
  const fmtLongEs = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" });
  const shortDate = (iso) => fmtDateShort.format(parseDate(iso));
  const longDate = (iso) => fmtDateLong.format(parseDate(iso));
  const shortDateEs = (iso) => fmtDateEs.format(parseDate(iso));
  const longDateEs = (iso) => fmtLongEs.format(parseDate(iso));
  const diffDays = (from, to) => Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86400000);
  const fmtLoad = (n) => fmt1.format(round(Number(n) || 0, 1));
  const fmtRpe = (n) => fmt1.format(round(Number(n) || 0, 1));
  const phaseKey = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const normalizePhase = (value, fallback = "acumulacion") => {
    const key = phaseKey(value);
    if (key === "acumulacion" || key === "accumulation") return "acumulacion";
    if (key === "intensificacion" || key === "intensification") return "intensificacion";
    if (key === "descarga" || key === "deload") return "descarga";
    return fallback;
  };
  const phaseLabel = (value) => PHASES[normalizePhase(value)] || PHASES.acumulacion;
  function exerciseMeta(lift) {
    return EXERCISE_BY_NAME.get(String(lift || "").toLowerCase()) || null;
  }
  function liftDefaults(lift) {
    return LIFT_DEFAULTS[String(lift || "").toLowerCase()] || { step: 1, rpe: 8, pattern: "accessory", group: "other" };
  }
  function itemPrescription(item) {
    const meta = liftDefaults(item.lift);
    const rawRpe = item.rpe;
    const rawStep = item.step;
    const rpe = rawRpe === null || rawRpe === undefined || rawRpe === "" ? NaN : Number(rawRpe);
    const step = rawStep === null || rawStep === undefined || rawStep === "" ? NaN : Number(rawStep);
    return {
      rpe: Number.isFinite(rpe) && rpe >= 5 && rpe <= 10 ? round(rpe, 1) : meta.rpe,
      step: Number.isFinite(step) && step > 0 ? step : meta.step,
      pattern: item.pattern || meta.pattern,
      group: item.group || meta.group || "other"
    };
  }
  const COACH_FOCUS_BASE = "Programa provisional. Responde el cuestionario para ajustar split, duración y cargas.";

  function normalizeProfile(raw) {
    if (!raw || typeof raw !== "object") return null;
    const duration = [30, 45, 60, 75, 90].includes(Number(raw.duration)) ? Number(raw.duration) : 60;
    const goal = ["strength", "hypertrophy", "recomp", "health", "sport"].includes(raw.goal) ? raw.goal : "hypertrophy";
    const days = clamp(Math.round(Number(raw.days) || 4), 2, 6);
    const split = ["auto", "full", "upperlower", "ppl"].includes(raw.split) ? raw.split : "auto";
    const experience = ["beginner", "intermediate", "advanced"].includes(raw.experience) ? raw.experience : "intermediate";
    const weights = {};
    for (const key of ["squat", "bench", "deadlift", "ohp", "row"]) {
      const value = Number(raw.weights && raw.weights[key]);
      if (Number.isFinite(value) && value > 0 && value <= 400) weights[key] = value;
    }
    return { duration, goal, days, split, experience, weights, updatedAt: String(raw.updatedAt || "") };
  }

  function resolveSplit(profile) {
    const days = profile.days;
    const choice = profile.split;
    if (choice === "full") {
      const types = ["fullA", "fullB", "fullC"];
      return { key: "full", types: Array.from({ length: days }, (_, i) => types[i % types.length]) };
    }
    if (choice === "ppl") {
      if (days <= 2) return { key: "full", types: ["fullA", "fullB"] };
      if (days === 3) return { key: "ppl", types: ["pushA", "pullA", "legsA"] };
      if (days === 4) return { key: "ppl", types: ["pushA", "pullA", "legsA", "fullA"] };
      if (days === 5) return { key: "ppl", types: ["pushA", "pullA", "legsA", "upperA", "lowerA"] };
      return { key: "ppl", types: ["pushA", "pullA", "legsA", "pushA", "pullA", "legsA"] };
    }
    if (choice === "upperlower") {
      if (days <= 2) return { key: "upperlower", types: ["upperA", "lowerA"] };
      if (days === 3) return { key: "upperlower", types: ["upperA", "lowerA", "fullA"] };
      if (days === 4) return { key: "upperlower", types: ["upperA", "lowerA", "upperB", "lowerB"] };
      if (days === 5) return { key: "upperlower", types: ["upperA", "lowerA", "upperB", "lowerB", "fullA"] };
      return { key: "upperlower", types: ["upperA", "lowerA", "upperB", "lowerB", "upperA", "lowerA"] };
    }
    if (days <= 2) return { key: "full", types: ["fullA", "fullB"] };
    if (days === 3) return { key: "full", types: ["fullA", "fullB", "fullC"] };
    if (days === 4) return { key: "upperlower", types: ["upperA", "lowerA", "upperB", "lowerB"] };
    if (days === 5) return { key: "upperlower", types: ["upperA", "lowerA", "upperB", "lowerB", "fullA"] };
    return { key: "ppl", types: ["pushA", "pullA", "legsA", "pushA", "pullA", "legsA"] };
  }

  function programDays(days) {
    const maps = {
      2: ["Mon", "Thu"],
      3: ["Mon", "Wed", "Fri"],
      4: ["Mon", "Tue", "Thu", "Sat"],
      5: ["Mon", "Tue", "Wed", "Fri", "Sat"],
      6: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    };
    return maps[days] || maps[4];
  }

  function anchorLoads(profile) {
    const weights = profile.weights || {};
    const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0;
    const bench = positive(weights.bench) ? Number(weights.bench) : 75;
    return {
      squat: positive(weights.squat) ? Number(weights.squat) : 100,
      bench,
      deadlift: positive(weights.deadlift) ? Number(weights.deadlift) : 140,
      ohp: positive(weights.ohp) ? Number(weights.ohp) : 42.5,
      row: positive(weights.row) ? Number(weights.row) : bench * 0.9
    };
  }

  function pickLift(kind, profile, variant, used) {
    const mainList = MAIN_PICKS[kind] && MAIN_PICKS[kind][profile.goal];
    const list = mainList || SLOT_CHOICES[kind] || [];
    if (!list.length) return null;
    const start = ((Number(variant) || 0) % list.length + list.length) % list.length;
    for (let i = 0; i < list.length; i += 1) {
      const name = list[(start + i) % list.length];
      if (exerciseMeta(name) && !used.has(name)) return name;
    }
    return null;
  }

  function loadForExercise(meta, anchors) {
    if (!meta || !meta.anchor || !meta.factor) return 0;
    const base = anchors[meta.anchor] || 0;
    const raw = base * meta.factor;
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.max(meta.step, roundTo(raw, meta.step));
  }

  function setsForRole(role, profile, mainIndex) {
    if (profile.days >= 5) return role === "main" ? 3 : 2;
    if (role === "main" && mainIndex < 2 && profile.duration >= 60 && profile.experience !== "beginner") return 4;
    return 3;
  }

  function repsFor(lift, role, profile) {
    const name = String(lift).toLowerCase();
    if (profile.goal === "strength") {
      if (name === "deadlift") return 3;
      if (["back squat", "front squat", "bench press", "overhead press"].includes(name)) return 5;
    }
    const scheme = REP_SCHEMES[profile.goal] || REP_SCHEMES.hypertrophy;
    return scheme[role] || scheme.accessory;
  }

  function rpeFor(lift, role, profile) {
    const meta = exerciseMeta(lift);
    let rpe = meta && meta.rpe ? meta.rpe : role === "main" ? 7.5 : 8;
    if (profile.goal === "health" || profile.experience === "beginner") rpe = Math.min(rpe, 7.5);
    return rpe;
  }

  function buildSession(type, profile, round, anchors) {
    const template = SESSION_TEMPLATES[type];
    const count = DURATION_EXERCISES[profile.duration] || 7;
    const used = new Set();
    let mainIndex = 0;
    const items = [];
    for (const slot of template.slots.slice(0, count)) {
      const lift = pickLift(slot.kind, profile, (slot.variant || 0) + round, used);
      if (!lift) continue;
      used.add(lift);
      const meta = exerciseMeta(lift);
      const role = slot.role;
      const sets = setsForRole(role, profile, role === "main" ? mainIndex : 0);
      if (role === "main") mainIndex += 1;
      items.push({
        lift,
        sets,
        reps: repsFor(lift, role, profile),
        load: loadForExercise(meta, anchors),
        rpe: rpeFor(lift, role, profile),
        step: meta.step,
        pattern: meta.pattern,
        group: meta.group
      });
    }
    return items;
  }

  function buildProgram(profile) {
    const resolved = resolveSplit(profile);
    const days = programDays(profile.days);
    const anchors = anchorLoads(profile);
    const seen = new Map();
    return resolved.types.map((type, index) => {
      const template = SESSION_TEMPLATES[type];
      const round = seen.get(type) || 0;
      seen.set(type, round + 1);
      return {
        day: days[index] || "Mon",
        session: round ? `${template.name} ${round + 1}` : template.name,
        items: buildSession(type, profile, round, anchors)
      };
    });
  }

  function profileFocus(profile, splitKey) {
    const goal = (GOAL_LABELS[profile.goal] || "entrenamiento").toLowerCase();
    const split = (SPLIT_LABELS[splitKey] || "cuerpo completo").toLowerCase();
    const duration = DURATION_WORDS[profile.duration] || "una hora";
    return `Programa de ${split} para ${goal}, ${duration} por sesión. Cobertura completa y doble progresión.`;
  }

  function profileSummary(profile) {
    const resolved = resolveSplit(profile);
    return `${profile.duration} min · ${GOAL_LABELS[profile.goal] || "Entrenamiento"} · ${profile.days} días · ${SPLIT_LABELS[resolved.key] || "Cuerpo completo"} · ${EXPERIENCE_LABELS[profile.experience] || "Intermedio"}`;
  }

  function weeklyCoverage(plan) {
    const out = Object.fromEntries(MUSCLE_ORDER.map((key) => [key, 0]));
    for (const session of plan) {
      for (const item of session.items) {
        const meta = exerciseMeta(item.lift);
        if (!meta || !Array.isArray(meta.targets)) continue;
        const sets = Number(item.sets) || 0;
        meta.targets.forEach((group, index) => {
          if (!(group in out)) return;
          out[group] += sets * (index === 0 ? 1 : 0.5);
        });
      }
    }
    for (const key of MUSCLE_ORDER) out[key] = Math.round(out[key]);
    return out;
  }

  function openQuiz() {
    const form = $("#quiz-form");
    if (!form) return;
    const profile = state.profile || DEFAULT_PROFILE;
    const duration = String(profile.duration);
    $$('input[name="duration"]', form).forEach((input) => {
      input.checked = input.value === duration;
    });
    form.elements.goal.value = profile.goal;
    form.elements.days.value = String(profile.days);
    form.elements.split.value = profile.split;
    form.elements.experience.value = profile.experience;
    for (const key of ["squat", "bench", "deadlift", "ohp", "row"]) {
      form.elements[key].value = profile.weights && profile.weights[key] ? String(profile.weights[key]) : "";
    }
    setStatus($("#quiz-status"), "");
    const dialog = $("#quiz-dialog");
    if (!dialog.open) dialog.showModal();
    setTimeout(() => form.elements.goal.focus({ preventScroll: true }), 30);
  }

  function applyProfile(raw) {
    const profile = normalizeProfile(raw);
    if (!profile) return;
    const previous = JSON.parse(JSON.stringify(state.coach.block));
    const resolved = resolveSplit(profile);
    const sessions = buildProgram(profile);
    if (state.profile) {
      state.coach.history.unshift(previous);
      state.coach.history = state.coach.history.slice(0, 5);
    }
    state.profile = profile;
    state.quizSeen = true;
    state.coach.block = {
      id: uid(),
      start: todayISO,
      end: addDays(todayISO, 9),
      focus: profileFocus(profile, resolved.key),
      phase: "acumulacion",
      sessions: sessions.map(numericItems),
      source: "profile",
      model: null,
      createdAt: new Date().toISOString(),
      approvedAt: null
    };
    state.coach.proposal = null;
    state.coach.autoAsked = null;
    saveStore();
    renderAll();
    const dialog = $("#quiz-dialog");
    if (dialog.open) dialog.close();
    announce("Programa creado. Revisa el plan, la cobertura y las sesiones.");
  }

  function bindQuiz() {
    const form = $("#quiz-form");
    if (!form) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      clearInvalid(form);
      const status = $("#quiz-status");
      const durationInput = form.querySelector('input[name="duration"]:checked');
      const duration = Number(durationInput && durationInput.value) || 60;
      const weights = {};
      for (const key of ["squat", "bench", "deadlift", "ohp", "row"]) {
        const input = form.elements[key];
        const raw = input.value.trim();
        if (!raw) continue;
        const value = Number(raw);
        if (!Number.isFinite(value) || value <= 0 || value > 400) {
          invalid(form, input, "Usa un peso entre 0 y 400 kg, o deja el campo vacío.", status);
          return;
        }
        weights[key] = value;
      }
      applyProfile({
        duration,
        goal: form.elements.goal.value,
        days: Number(form.elements.days.value),
        split: form.elements.split.value,
        experience: form.elements.experience.value,
        weights,
        updatedAt: new Date().toISOString()
      });
    });
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1) return null;
      if (!Array.isArray(parsed.sessions) || !Array.isArray(parsed.meals) || !Array.isArray(parsed.weighins)) return null;
      if (!parsed.whoop || !Array.isArray(parsed.whoop.days)) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      announce("The browser refused to save. Export your log before closing this tab.");
    }
  }

  function buildDemo(today) {
    const sessions = [];
    const meals = [];
    const weighins = [];
    const days = [];
    const workouts = [];

    const recoveryNow = [57, 55, 58, 54, 59, 57, 56];
    const recoveryPrev = [64, 66, 62, 65, 63, 67, 64];
    const hrvNow = [46, 44, 47, 45, 48, 46, 45];
    const hrvPrev = [54, 56, 53, 55, 54, 56, 55];
    const rhrNow = [55, 54, 56, 57, 55, 56, 55];
    const rhrPrev = [51, 52, 50, 53, 52, 51, 52];
    const sleepNow = [6.2, 6.8, 7.1, 6.5, 7.4, 6.9, 7.0];
    const sleepPrev = [7.1, 7.4, 7.0, 7.6, 7.2, 7.5, 7.3];

    for (let i = 41; i >= 0; i -= 1) {
      const date = addDays(today, -i);
      let recovery;
      let hrv;
      let rhr;
      let sleep;
      let strain;
      if (i < 7) {
        recovery = recoveryNow[i];
        hrv = hrvNow[i];
        rhr = rhrNow[i];
        sleep = sleepNow[i];
        strain = [14.1, 12.8, 15.2, 13.4, 16.0, 14.7, 12.2][i];
      } else if (i < 14) {
        const k = i - 7;
        recovery = recoveryPrev[k];
        hrv = hrvPrev[k];
        rhr = rhrPrev[k];
        sleep = sleepPrev[k];
        strain = [13.2, 14.8, 12.6, 15.1, 13.9, 12.4, 14.2][k];
      } else {
        recovery = clamp(68 + ((i * 5) % 7) - 3 - Math.floor((i - 14) / 21) * 2, 56, 82);
        hrv = 54 + (i % 6) - 1;
        rhr = 50 + (i % 4);
        sleep = 7.0 + (i % 3) * 0.2;
        strain = 11.5 + (i % 5) * 0.8;
      }
      days.push({
        date,
        recovery: round(recovery, 0),
        hrv: round(hrv, 0),
        rhr: round(rhr, 0),
        sleep: round(sleep, 1),
        strain: round(strain, 1)
      });
    }

    for (let i = 41; i >= 0; i -= 1) {
      const date = addDays(today, -i);
      if (i % 2 === 0) {
        const noise = [0, 0.08, -0.05, 0.03, -0.02, 0.06][i % 6];
        weighins.push({ id: uid(), date, weight: round(79.4 + i * 0.042 + noise, 1), demo: true });
      }
    }

    const lunch = ["Chicken rice bowl", "Beef and potato hash", "Turkey pasta"];
    const dinner = ["Salmon and potatoes", "Steak and greens", "Cod and rice"];
    for (let i = 41; i >= 0; i -= 1) {
      const date = addDays(today, -i);
      const miss = i % 7 === 2 || i % 7 === 5;
      meals.push({ id: uid(), date, meal: "Oats, whey and berries", kcal: 560, protein: 40, demo: true });
      meals.push({ id: uid(), date, meal: lunch[i % 3], kcal: 760, protein: 55, demo: true });
      meals.push({ id: uid(), date, meal: dinner[i % 3], kcal: miss ? 650 : 860, protein: miss ? 35 : 58, demo: true });
      if (!miss) meals.push({ id: uid(), date, meal: "Yoghurt and fruit", kcal: 340, protein: 34, demo: true });
    }

    const templates = [
      {
        offset: 0, name: "Lower A", items: [
          { lift: "Back squat", base: 100, step: 2.5, sets: 4, reps: 5 },
          { lift: "Romanian deadlift", base: 80, step: 2.5, sets: 3, reps: 8 },
          { lift: "Split squat", base: 22, step: 1, sets: 3, reps: 10 }
        ]
      },
      {
        offset: 1, name: "Upper A", items: [
          { lift: "Bench press", base: 72.5, step: 1.25, sets: 4, reps: 5 },
          { lift: "Barbell row", base: 65, step: 1.25, sets: 4, reps: 6 },
          { lift: "Overhead press", base: 41, step: 1.25, sets: 3, reps: 8 }
        ]
      },
      {
        offset: 3, name: "Lower B", items: [
          { lift: "Deadlift", base: 140, step: 2.5, sets: 3, reps: 3 },
          { lift: "Front squat", base: 77.5, step: 2.5, sets: 3, reps: 6 },
          { lift: "Leg curl", base: 35, step: 1, sets: 3, reps: 10 }
        ]
      },
      {
        offset: 5, name: "Upper B", items: [
          { lift: "Overhead press", base: 42.5, step: 1.25, sets: 4, reps: 5 },
          { lift: "Lat pulldown", base: 62.5, step: 1.25, sets: 4, reps: 6 },
          { lift: "Incline dumbbell press", base: 24, step: 1, sets: 3, reps: 10 }
        ]
      }
    ];

    for (let w = 5; w >= 0; w -= 1) {
      const weekStart = addDays(mondayOf(today), -7 * w);
      for (const t of templates) {
        const date = addDays(weekStart, t.offset);
        if (date > today) continue;
        for (const item of t.items) {
          const progressed = item.base + (5 - w) * item.step;
          const load = w === 0 ? roundTo(progressed * 0.9, 2.5) : round(progressed, 1);
          sessions.push({
            id: uid(), date, name: t.name, exercise: item.lift,
            sets: item.sets, reps: item.reps, weight: load, rpe: w === 0 ? 7.5 : 8, demo: true
          });
        }
      }
    }

    const demoWorkouts = [
      { day: 2, sport: "running", minutes: 32, strain: 9.1, avgHr: 148, maxHr: 171 },
      { day: 4, sport: "cycling", minutes: 46, strain: 8.4, avgHr: 131, maxHr: 158 },
      { day: 6, sport: "rowing", minutes: 22, strain: 6.2, avgHr: 138, maxHr: 162 }
    ];
    for (const item of demoWorkouts) {
      workouts.push({
        id: uid(), date: addDays(today, -item.day), sport: item.sport,
        minutes: item.minutes, strain: item.strain, avgHr: item.avgHr, maxHr: item.maxHr,
        source: "demo", demo: true
      });
    }

    return { sessions, meals, weighins, days, workouts };
  }

  function seedState() {
    const demo = buildDemo(todayISO);
    return {
      version: 1,
      demo: true,
      autoAdjust: true,
      sessions: demo.sessions,
      meals: demo.meals,
      weighins: demo.weighins,
      whoop: { days: demo.days.map((d) => ({ ...d, source: "demo" })), workouts: demo.workouts, source: "demo", lastSync: null },
      coach: seedCoach(),
      profile: null,
      quizSeen: false
    };
  }

  function numericItems(session) {
    return {
      day: String(session.day),
      session: String(session.session),
      items: session.items.map((item) => {
        const prescription = itemPrescription(item);
        return {
          lift: String(item.lift),
          sets: Number(item.sets) || 0,
          reps: Number(item.reps) || 0,
          load: Number.parseFloat(String(item.load)) || 0,
          rpe: prescription.rpe,
          step: prescription.step,
          pattern: prescription.pattern,
          group: prescription.group
        };
      })
    };
  }

  function seedCoach() {
    const start = mondayOf(todayISO);
    const resolved = resolveSplit(DEFAULT_PROFILE);
    return {
      block: {
        id: uid(),
        start,
        end: addDays(start, 9),
        focus: profileFocus(DEFAULT_PROFILE, resolved.key),
        phase: "acumulacion",
        sessions: buildProgram(DEFAULT_PROFILE).map(numericItems),
        source: "base",
        model: null,
        createdAt: new Date().toISOString(),
        approvedAt: null
      },
      proposal: null,
      history: [],
      summaries: {},
      autoAsked: null
    };
  }

  function normalizeCoach() {
    const coach = state.coach && typeof state.coach === "object" ? state.coach : seedCoach();
    state.coach = coach;
    if (!Array.isArray(coach.history)) coach.history = [];
    if (!coach.summaries || typeof coach.summaries !== "object") coach.summaries = {};
    if (!coach.proposal || typeof coach.proposal !== "object") coach.proposal = null;
    if (typeof coach.autoAsked !== "string") coach.autoAsked = null;

    const block = coach.block;
    const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const validBlock = block && typeof block === "object" &&
      isDate(block.start) && isDate(block.end) &&
      Array.isArray(block.sessions) && block.sessions.length > 0;
    if (!validBlock) {
      coach.block = seedCoach().block;
      coach.proposal = null;
      return;
    }
    block.id = String(block.id || uid());
    block.focus = typeof block.focus === "string" && block.focus.trim() ? block.focus.trim() : COACH_FOCUS_BASE;
    block.source = block.source === "ai" ? "ai" : block.source === "local" ? "local" : block.source === "profile" ? "profile" : "base";
    block.phase = normalizePhase(block.phase, "acumulacion");
    block.sessions = block.sessions.map(numericItems).filter((session) => session.items.length > 0);
    if (!block.sessions.length) {
      coach.block = seedCoach().block;
      coach.proposal = null;
    }
    coach.history = coach.history
      .filter((item) => item && isDate(item.start) && isDate(item.end) && Array.isArray(item.sessions) && item.sessions.length)
      .slice(0, 5)
      .map((item) => ({
        ...item,
        phase: normalizePhase(item.phase, "acumulacion"),
        sessions: item.sessions.map(numericItems),
        focus: String(item.focus || "")
      }));
    if (coach.proposal && (!Array.isArray(coach.proposal.sessions) || typeof coach.proposal.createdAt !== "string" || typeof coach.proposal.focus !== "string")) {
      coach.proposal = null;
    } else if (coach.proposal) {
      coach.proposal.phase = normalizePhase(coach.proposal.phase, block.phase);
      coach.proposal.sessions = coach.proposal.sessions.map(numericItems);
    }
    for (const [key, value] of Object.entries(coach.summaries)) {
      if (!value || typeof value.note !== "string" || !value.note.trim() || typeof value.createdAt !== "string") {
        delete coach.summaries[key];
      }
    }
  }

  let state = readStore() || seedState();
  if (!Array.isArray(state.whoop.workouts)) state.whoop.workouts = [];
  state.profile = normalizeProfile(state.profile);
  if (typeof state.quizSeen !== "boolean") state.quizSeen = false;
  normalizeCoach();
  saveStore();
  let whoopServer = { checked: false, available: false, configured: false, connected: false, redirect: "", workoutScope: false };
  let whoopBusy = false;
  let whoopError = "";
  let coachServer = { checked: false, configured: false, provider: "OpenRouter", model: "", base: "" };
  let coachBusy = false;
  let coachError = "";
  let lastDeleted = null;
  let importMode = "auto";

  function announce(message) {
    const el = $("#app-status");
    if (el) el.textContent = message;
  }

  function whoopDays() {
    return state.whoop.days
      .filter((d) => d && typeof d.date === "string" && d.date <= todayISO)
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  function daysBetween(from, to) {
    return whoopDays().filter((d) => inRange(d.date, from, to));
  }

  function latestDay() {
    const withRecovery = whoopDays().filter((d) => Number.isFinite(d.recovery));
    return withRecovery.length ? withRecovery[withRecovery.length - 1] : null;
  }

  function weightSlope() {
    const from = addDays(todayISO, -13);
    const points = state.weighins
      .filter((w) => w.date >= from && w.date <= todayISO && Number.isFinite(w.weight))
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    if (points.length < 3) return null;
    const base = parseDate(points[0].date).getTime();
    const xs = points.map((p) => (parseDate(p.date).getTime() - base) / 86400000);
    const ys = points.map((p) => p.weight);
    const mx = mean(xs);
    const my = mean(ys);
    let num = 0;
    let den = 0;
    xs.forEach((x, i) => {
      num += (x - mx) * (ys[i] - my);
      den += (x - mx) ** 2;
    });
    if (!den) return null;
    const perDay = num / den;
    const last = points[points.length - 1].weight;
    return { perDay, perWeekPct: (perDay * 7 * 100) / last, last, points: points.length };
  }

  function proteinSummary() {
    const from = addDays(todayISO, -6);
    const byDate = new Map();
    for (const meal of state.meals) {
      if (meal.date < from || meal.date > todayISO) continue;
      const prev = byDate.get(meal.date) || { protein: 0, kcal: 0, count: 0 };
      byDate.set(meal.date, {
        protein: prev.protein + (Number(meal.protein) || 0),
        kcal: prev.kcal + (Number(meal.kcal) || 0),
        count: prev.count + 1
      });
    }
    const daysLogged = byDate.size;
    let hits = 0;
    for (let i = 6; i >= 0; i -= 1) {
      const d = byDate.get(addDays(todayISO, -i));
      if (d && d.protein >= BASE_MACROS.protein * 0.9) hits += 1;
    }
    const measured = Math.max(1, Math.min(7, daysLogged));
    return { hits, logged: daysLogged, measured, adherence: hits / measured, byDate };
  }

  function sessionCount() {
    const from = addDays(todayISO, -6);
    const recent = state.sessions.filter((s) => s.date >= from && s.date <= todayISO);
    const keys = new Set(recent.map((s) => `${s.date}|${s.name}`));
    const manualDates = new Set(recent.map((s) => s.date));
    state.whoop.workouts
      .filter((w) => w.date >= from && w.date <= todayISO && isStrengthWorkout(w))
      .forEach((w) => {
        if (!manualDates.has(w.date)) keys.add(`whoop|${w.date}`);
      });
    return keys.size;
  }

  function e1rm(weight, reps) {
    const w = Number(weight);
    const r = Number(reps);
    if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0) return 0;
    return w * (1 + r / 30);
  }

  function strengthTrend() {
    const recentFrom = addDays(todayISO, -6);
    const priorFrom = addDays(todayISO, -13);
    const priorTo = addDays(todayISO, -7);
    const recent = new Map();
    const prior = new Map();
    for (const s of state.sessions) {
      const value = e1rm(s.weight, s.reps);
      if (!value) continue;
      if (s.date >= recentFrom && s.date <= todayISO) {
        recent.set(s.exercise, Math.max(recent.get(s.exercise) || 0, value));
      } else if (s.date >= priorFrom && s.date <= priorTo) {
        prior.set(s.exercise, Math.max(prior.get(s.exercise) || 0, value));
      }
    }
    const deltas = [];
    for (const [lift, value] of recent) {
      if (prior.has(lift) && prior.get(lift) > 0) deltas.push(((value - prior.get(lift)) / prior.get(lift)) * 100);
    }
    return deltas.length >= 2 ? mean(deltas) : null;
  }

  function analyse() {
    const nowDays = daysBetween(addDays(todayISO, -6), todayISO).filter((d) => Number.isFinite(d.recovery));
    const prevDays = daysBetween(addDays(todayISO, -13), addDays(todayISO, -7)).filter((d) => Number.isFinite(d.recovery));
    const nowHrv = nowDays.filter((d) => Number.isFinite(d.hrv));
    const prevHrv = prevDays.filter((d) => Number.isFinite(d.hrv));
    const recoveryNow = nowDays.length >= 4 ? mean(nowDays.map((d) => d.recovery)) : null;
    const recoveryPrev = prevDays.length >= 4 ? mean(prevDays.map((d) => d.recovery)) : null;
    const hrvNow = nowHrv.length >= 4 ? mean(nowHrv.map((d) => d.hrv)) : null;
    const hrvPrev = prevHrv.length >= 4 ? mean(prevHrv.map((d) => d.hrv)) : null;
    const hrvDelta = hrvNow !== null && hrvPrev ? ((hrvNow - hrvPrev) / hrvPrev) * 100 : null;
    const weight = weightSlope();
    const protein = proteinSummary();
    const sessions = sessionCount();
    const strength = strengthTrend();
    const latest = latestDay();
    const enough = recoveryNow !== null || (weight !== null && protein.logged >= 2);
    return {
      recoveryNow, recoveryPrev, hrvNow, hrvPrev, hrvDelta,
      weight, protein, sessions, strength, latest, enough
    };
  }

  function macrosFor(kcal, protein = BASE_MACROS.protein) {
    const carbs = Math.max(0, Math.round((kcal - protein * 4 - BASE_MACROS.fat * 9) / 4));
    return { kcal, protein, carbs, fat: BASE_MACROS.fat, fiber: BASE_MACROS.fiber };
  }

  function totalSets(plan) {
    return plan.reduce((n, s) => n + s.items.reduce((m, i) => m + i.sets, 0), 0);
  }

  function adjustSets(plan, factor) {
    const copy = plan.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i })) }));
    if (factor === 1) return copy;
    const total = totalSets(copy);
    const target = Math.max(8, Math.round(total * factor));
    let diff = total - target;
    const flat = copy.flatMap((s) => s.items);
    if (diff > 0) {
      const order = flat.slice().sort((a, b) => b.sets - a.sets);
      let guard = 0;
      while (diff > 0 && guard < 80) {
        let changed = false;
        for (const item of order) {
          if (diff <= 0) break;
          if (item.sets > 1) {
            item.sets -= 1;
            diff -= 1;
            changed = true;
          }
        }
        if (!changed) break;
        guard += 1;
      }
    } else if (diff < 0) {
      const order = flat.slice().sort((a, b) => a.sets - b.sets);
      let add = -diff;
      let guard = 0;
      while (add > 0 && guard < 80) {
        let changed = false;
        for (const item of order) {
          if (add <= 0) break;
          if (item.sets < 5) {
            item.sets += 1;
            add -= 1;
            changed = true;
          }
        }
        if (!changed) break;
        guard += 1;
      }
    }
    return copy;
  }

  function plannedSessionCount() {
    if (state.profile) return clamp(Number(state.profile.days) || 4, 2, 6);
    return state.coach.block.sessions.length || PLANNED_SESSIONS;
  }

  function buildCall(m) {
    const planned = plannedSessionCount();
    const evidence = [
      {
        value: m.recoveryNow !== null ? pct(m.recoveryNow) : "No data",
        label: "Recovery, 7 day mean"
      },
      {
        value: m.hrvDelta !== null ? `${m.hrvDelta < 0 ? "down" : "up"} ${round(Math.abs(m.hrvDelta))}%` : "No data",
        label: "HRV against prior week"
      },
      {
        value: m.protein.logged ? `${m.protein.hits} of ${m.protein.measured}` : "No data",
        label: "Days at protein target"
      },
      {
        value: m.sessions ? (m.sessions > planned ? `${m.sessions} logged` : `${m.sessions} of ${planned}`) : "No data",
        label: "Sessions, last 7 days"
      }
    ];

    if (!m.enough) {
      return {
        available: false,
        verdict: "Not enough signal.",
        line: "Link Whoop or import at least four recovery days, or log meals and weigh-ins for a weight trend. The weekly call starts as soon as there is a trend.",
        volume: 1,
        kcal: BASE_MACROS.kcal,
        kcalDelta: 0,
        latest: m.latest,
        notes: [],
        reasons: ["<b>No call yet.</b> A call needs recovery days, or a weight trend with meal totals."],
        evidence
      };
    }

    const reasons = [];
    let verdict = "Hold the line.";
    let line = "Recovery, bodyweight and protein are inside their bands. Repeat the week.";
    let volume = 1;
    let kcal = BASE_MACROS.kcal;
    let kcalDelta = 0;
    const notes = [];

    const recoveryLow = m.recoveryNow !== null && m.recoveryNow < 60;
    const hrvLow = m.hrvDelta !== null && m.hrvDelta < -8;

    if (recoveryLow || hrvLow) {
      volume = 0.75;
      kcalDelta = 200;
      kcal = BASE_MACROS.kcal + kcalDelta;
      verdict = "Deload the volume. Add 200 kcal.";
      line = "Recovery signals are under the line. Take the hard sets down and give the week 200 kcal while sleep catches up.";
      const bits = [];
      if (recoveryLow) bits.push(`the 7 day mean is ${pct(m.recoveryNow)}, under the 60% line`);
      if (hrvLow) bits.push(`HRV is down ${round(Math.abs(m.hrvDelta))}% against the 8% line`);
      const detail = bits.join(", and ");
      reasons.push(`<b>Recovery rule.</b> ${detail.charAt(0).toUpperCase()}${detail.slice(1)}. Hard sets fall by a quarter.`);
      notes.push("Keep the top-set loads. The cut is sets, not load.");
    } else if (m.recoveryNow !== null) {
      reasons.push(`<b>Recovery rule.</b> The 7 day mean is ${pct(m.recoveryNow)}, above the 60% line${m.hrvDelta !== null ? `, and HRV moved ${signed(m.hrvDelta)}%` : ""}. No deload.`);
    }

    if (m.weight) {
      const rate = m.weight.perWeekPct;
      if (rate < -0.6 && !(recoveryLow || hrvLow)) {
        kcalDelta = 250;
        kcal = BASE_MACROS.kcal + kcalDelta;
        verdict = "Ease the deficit. Add 250 kcal.";
        line = "Bodyweight is falling faster than 0.6% a week. Add 250 kcal and keep the sets.";
        reasons.push(`<b>Weight rule.</b> Bodyweight is down ${round(Math.abs(rate), 2)}% a week at ${fmt1.format(m.weight.last)} kg. Past the 0.6% line, so calories rise 250.`);
      } else if (rate > 0.5) {
        kcalDelta = -250;
        kcal = BASE_MACROS.kcal + kcalDelta;
        const deloading = recoveryLow || hrvLow;
        verdict = deloading ? "Deload the volume. Trim 250 kcal." : "Trim the surplus. Cut 250 kcal.";
        line = deloading
          ? "Recovery signals are under the line and bodyweight is climbing. Take hard sets down and cut 250 kcal."
          : "Bodyweight is climbing faster than 0.5% a week. Take 250 kcal out and keep the work.";
        reasons.push(`<b>Weight rule.</b> Bodyweight is up ${round(rate, 2)}% a week at ${fmt1.format(m.weight.last)} kg. Past the 0.5% line, so calories fall 250.`);
      } else {
        reasons.push(`<b>Weight rule.</b> Bodyweight is ${rate < 0 ? "down" : "up"} ${round(Math.abs(rate), 2)}% a week at ${fmt1.format(m.weight.last)} kg. Inside the 0.6% loss and 0.5% gain lines.`);
      }
    }

    if (m.protein.logged >= 3) {
      if (m.protein.adherence < 0.8) {
        reasons.push(`<b>Protein rule.</b> ${m.protein.hits} of ${m.protein.measured} logged days reached 90% of the 180 g target. Under the 80% line, so the target holds and breakfast carries 40 g.`);
        notes.push("Put 40 g of protein at breakfast until the week closes.");
        if (!recoveryLow && !hrvLow && kcalDelta === 0) {
          verdict = "Hold the target. Fix the protein.";
          line = `${m.protein.hits} of ${m.protein.measured} logged days hit the protein target. Keep 180 g and anchor breakfast with 40 g.`;
        }
      } else {
        reasons.push(`<b>Protein rule.</b> ${m.protein.hits} of ${m.protein.measured} logged days reached the protein target. Above the 80% line, so 180 g holds.`);
      }
    }

    if (m.strength !== null) {
      if (m.strength > 2 && m.recoveryNow !== null && m.recoveryNow >= 67 && volume === 1) {
        volume = 1.1;
        const change = Math.abs(kcalDelta);
        if (kcalDelta > 0) {
          verdict = `Add a set. Add ${fmtInt.format(change)} kcal.`;
          line = `The main lifts are up ${round(m.strength)}% and recovery is above 67%. Add a few hard sets and take the ${fmtInt.format(change)} kcal with it.`;
        } else if (kcalDelta < 0) {
          verdict = `Add a set. Trim ${fmtInt.format(change)} kcal.`;
          line = `The main lifts are up ${round(m.strength)}% and recovery is above 67%. Add a few hard sets and take the ${fmtInt.format(change)} kcal cut.`;
        } else {
          verdict = "Add a set. Keep the calories.";
          line = `The main lifts are up ${round(m.strength)}% and recovery is above 67%. Add a few hard sets and hold the targets.`;
        }
        reasons.push(`<b>Strength rule.</b> Best estimated max is up ${round(m.strength)}% on the main lifts with recovery at ${pct(m.recoveryNow)}. Add 10% to weekly hard sets.`);
      } else {
        reasons.push(`<b>Strength rule.</b> Best estimated max moved ${signed(m.strength)}% on the main lifts. ${round(m.strength) > 2 ? "Recovery is not high enough to add sets." : "Under the 2% line for added volume."}`);
      }
    }

    reasons.push(m.sessions > planned
      ? `<b>Sessions.</b> ${m.sessions} logged against ${planned} planned in the last 7 days.`
      : `<b>Sessions.</b> ${m.sessions} of ${planned} planned sessions logged in the last 7 days.`);

    return {
      available: true,
      verdict,
      line,
      volume,
      kcal,
      kcalDelta,
      latest: m.latest,
      notes,
      reasons,
      evidence
    };
  }

  function planWithLoads(plan, options = {}) {
    const block = state.coach.block;
    const holdLoad = Boolean(options.hold) || block.phase === "descarga";
    const approvedAt = block.source !== "base" && block.approvedAt ? new Date(block.approvedAt).getTime() : 0;
    const latest = new Map();
    for (const s of state.sessions) {
      if (s.date > todayISO) continue;
      const key = String(s.exercise || "").toLowerCase();
      const prev = latest.get(key);
      if (!prev || s.date > prev.date || (s.date === prev.date && (s.createdAt || 0) >= (prev.createdAt || 0))) {
        latest.set(key, s);
      }
    }
    return plan.map((session) => ({
      ...session,
      items: session.items.map((item) => {
        const hit = latest.get(String(item.lift).toLowerCase());
        const prescribed = Number.parseFloat(String(item.load)) || 0;
        const usable = hit && (!approvedAt || (hit.createdAt || 0) > approvedAt) &&
          (!prescribed || (Number(hit.weight) || 0) >= prescribed * 0.85);
        if (!usable) return item;
        const targetReps = Number(item.reps) || 0;
        const targetSets = Number(item.sets) || 0;
        const targetRpe = Number(item.rpe) || 8;
        const step = Number(item.step) || liftDefaults(item.lift).step;
        const completed = (Number(hit.reps) || 0) >= targetReps && (Number(hit.sets) || 0) >= targetSets;
        const hitRpe = Number(hit.rpe);
        const ready = completed && (!Number.isFinite(hitRpe) || hitRpe <= targetRpe);
        const next = ready && !holdLoad ? roundTo((Number(hit.weight) || 0) + step, 0.5) : Number(hit.weight) || 0;
        return { ...item, load: next > 0 ? `${fmtLoad(next)} kg` : "Bodyweight" };
      })
    }));
  }

  function blockPlan() {
    return state.coach.block.sessions.map((session) => ({
      day: session.day,
      session: session.session,
      items: session.items.map((item) => ({
        lift: item.lift,
        sets: item.sets,
        reps: String(item.reps),
        load: item.load > 0 ? `${fmtLoad(item.load)} kg` : "Bodyweight",
        rpe: item.rpe,
        step: item.step,
        pattern: item.pattern
      }))
    }));
  }

  function planForCall(call) {
    const base = blockPlan();
    if (!call.available || call.volume === 1) return adjustSets(base, 1);
    return adjustSets(base, call.volume);
  }

  function currentPlan(call) {
    const plan = state.autoAdjust && call.available ? planForCall(call) : adjustSets(blockPlan(), 1);
    const hold = state.autoAdjust && call.available && call.volume < 1;
    return planWithLoads(plan, { hold });
  }

  function currentMacros(call) {
    return state.autoAdjust && call.available ? macrosFor(call.kcal) : macrosFor(BASE_MACROS.kcal);
  }

  function hasDemoLog() {
    return (
      state.sessions.some((x) => x.demo) ||
      state.meals.some((x) => x.demo) ||
      state.weighins.some((x) => x.demo) ||
      state.whoop.workouts.some((x) => x.demo) ||
      state.whoop.source === "demo"
    );
  }

  function sourceCopy() {
    const source = state.whoop.source;
    const demoEntries = state.sessions.some((x) => x.demo) || state.meals.some((x) => x.demo) || state.weighins.some((x) => x.demo);
    if (source === "demo") {
      return {
        text: demoEntries ? "Demo Whoop days and demo entries are here. Clear them before trusting the call." : "Demo Whoop days. Your log is saved in this browser.",
        action: "Use my data"
      };
    }
    if (source === "whoop") {
      return {
        text: demoEntries ? "Whoop recovery live. Demo entries remain in the log." : "Whoop recovery live. Log saved in this browser.",
        action: "Manage Whoop"
      };
    }
    if (source === "csv") {
      return {
        text: demoEntries ? "Whoop days imported from a file. Demo entries remain in the log." : "Whoop days imported from a file. Log saved in this browser.",
        action: "Manage Whoop"
      };
    }
    if (demoEntries) return { text: "Demo log. Whoop is not linked.", action: "Use my data" };
    return { text: "Your log. Whoop is not linked.", action: "Link Whoop" };
  }

  function renderRead(call) {
    const source = sourceCopy();
    $("#read-source").innerHTML = `${esc(source.text)} <button class="link-btn" type="button" data-action="open-whoop">${esc(source.action)}</button>`;

    const applied = state.autoAdjust && call.available;
    const base = blockPlan();
    const plan = applied ? planForCall(call) : adjustSets(base, 1);
    const macros = applied ? macrosFor(call.kcal) : macrosFor(BASE_MACROS.kcal);
    const setNow = totalSets(base);
    const setNext = totalSets(plan);
    const paused = !state.autoAdjust;

    const diffRows = [
      { label: "Hard sets a week", now: setNow, next: setNext, change: setNext - setNow, unit: "" },
      { label: "Calories", now: BASE_MACROS.kcal, next: macros.kcal, change: macros.kcal - BASE_MACROS.kcal, unit: " kcal" },
      { label: "Carbs", now: macrosFor(BASE_MACROS.kcal).carbs, next: macros.carbs, change: macros.carbs - macrosFor(BASE_MACROS.kcal).carbs, unit: " g" },
      { label: "Protein", now: BASE_MACROS.protein, next: macros.protein, change: macros.protein - BASE_MACROS.protein, unit: " g" }
    ];

    const diff = diffRows.map((row) => {
      const held = row.change === 0;
      const changeText = held ? "held" : `${signed(row.change)}${row.unit}`;
      return `<tr><th scope="row">${esc(row.label)}</th><td class="num">${fmtInt.format(row.now)}${esc(row.unit)}</td><td class="num">${fmtInt.format(row.next)}${esc(row.unit)}</td><td class="num ${held ? "held" : ""}">${esc(changeText)}</td></tr>`;
    }).join("");

    const evidence = call.evidence.map((item) => (
      `<div class="evidence__item"><span class="evidence__value">${esc(item.value)}</span><span class="evidence__label">${esc(item.label)}</span></div>`
    )).join("");

    const reasons = call.reasons.map((reason) => `<li>${reason}</li>`).join("");
    const noteParts = call.notes.slice();
    if (paused) noteParts.unshift("Adjustments are paused, so the plan is not applying this call.");
    if (!call.available) noteParts.push("The plan below is the baseline until the log has enough days.");

    $("#read-body").innerHTML = `
      <div class="read__grid">
        <div class="read__call">
          <p class="verdict">${esc(call.verdict)}</p>
          <p class="read__line">${esc(call.line)}</p>
          <div class="evidence" aria-label="Evidence for the call">${evidence}</div>
          <details class="read__why">
            <summary>Why this call</summary>
            <ul>${reasons}</ul>
          </details>
        </div>
        <div class="read__diff">
          <h3>Plan change</h3>
          <table class="diff-table">
            <caption class="visually-hidden">Baseline plan against the plan for next week</caption>
            <thead><tr><th scope="col"></th><th scope="col">Base</th><th scope="col">Next</th><th scope="col">Change</th></tr></thead>
            <tbody>${diff}</tbody>
          </table>
          ${noteParts.length ? `<p class="read__note">${esc(noteParts.join(" "))}</p>` : ""}
          <div class="read__actions">
            <button class="btn btn--outline" type="button" data-action="goto-log">Log a session</button>
            ${paused && call.available ? `<button class="btn btn--outline" type="button" data-action="resume-adjust">Resume adjustments</button>` : ""}
          </div>
        </div>
      </div>`;
  }

  function readinessCopy(recovery) {
    if (recovery < 50) return "Red. Protect sleep and keep the volume light.";
    if (recovery < 60) return "Below the 60% line. Keep the volume honest today.";
    if (recovery < 67) return "Amber. Hold the volume and watch sleep.";
    return "Green light. Recovery is above the 67% line.";
  }

  function renderReadiness(call) {
    const host = $("#readiness");
    const source = $("#readiness-source");
    const latest = call.latest;
    const whoopSource = state.whoop.source;
    source.textContent = whoopSource === "demo" ? "Demo" : whoopSource === "whoop" ? "Whoop" : whoopSource === "csv" ? "Imported" : "No link";

    if (!latest) {
      host.innerHTML = `
        <div class="empty-note">
          <p>No recovery yet. Link Whoop or import at least four recovery days to read sleep, HRV and resting heart rate.</p>
          <button class="btn btn--outline btn--small" type="button" data-action="open-whoop">Open Whoop sync</button>
        </div>`;
      return;
    }

    const recovery = round(latest.recovery);
    host.innerHTML = `
      <span class="stat-figure">${recovery}%</span>
      <p class="stat-qualifier">${esc(readinessCopy(recovery))}</p>
      <dl class="stat-list">
        <div><dt>HRV</dt><dd>${Number.isFinite(latest.hrv) ? `${round(latest.hrv)} ms` : "No data"}</dd></div>
        <div><dt>Resting heart rate</dt><dd>${Number.isFinite(latest.rhr) ? `${round(latest.rhr)} bpm` : "No data"}</dd></div>
        <div><dt>Sleep</dt><dd>${Number.isFinite(latest.sleep) ? `${fmt1.format(latest.sleep)} h` : "No data"}</dd></div>
        <div><dt>Strain</dt><dd>${Number.isFinite(latest.strain) ? fmt1.format(latest.strain) : "No data"}</dd></div>
      </dl>
      <p class="helper">${latest.date === todayISO ? "Today" : `Last sync ${longDate(latest.date)}`}. ${whoopSource === "demo" ? "Demo values." : ""}</p>`;
  }

  function nextSession(plan) {
    for (let i = 0; i < 8; i += 1) {
      const date = addDays(todayISO, i);
      const day = fmtWeekday.format(parseDate(date));
      const session = plan.find((s) => s.day === day);
      if (!session) continue;
      const done = state.sessions.some((s) => s.date === date && s.name === session.session) ||
        state.whoop.workouts.some((w) => w.date === date && isStrengthWorkout(w));
      if (!done) return { date, session };
    }
    return null;
  }

  function renderNextSession(plan) {
    const host = $("#next-session");
    const next = nextSession(plan);
    if (!next) {
      host.innerHTML = '<p class="empty-note">The plan has no session in the next week. Add one when the next block is set.</p>';
      return;
    }
    const items = next.session.items.map((item) => (
      `<li><span>${esc(item.lift)}</span><span class="num">${esc(planItemText(item))}</span></li>`
    )).join("");
    const isToday = next.date === todayISO;
    host.innerHTML = `
      <p class="next__when">${longDate(next.date)}</p>
      <p class="next__name">${esc(next.session.session)}</p>
      <ul class="next-list">${items}</ul>
      <button class="btn btn--outline btn--small" type="button" data-action="start-session" data-name="${esc(next.session.session)}" data-date="${esc(next.date)}">${isToday ? "Log this session" : "Set up this session"}</button>`;
  }

  function renderIntake(call) {
    const host = $("#intake");
    const macros = currentMacros(call);
    const todays = state.meals.filter((m) => m.date === todayISO);
    const kcal = sum(todays.map((m) => Number(m.kcal) || 0));
    const protein = sum(todays.map((m) => Number(m.protein) || 0));
    const kcalPct = macros.kcal ? clamp(kcal / macros.kcal, 0, 1.2) : 0;
    const proteinPct = macros.protein ? clamp(protein / macros.protein, 0, 1.2) : 0;

    if (!todays.length) {
      host.innerHTML = `
        <div class="empty-note">
          <p>Nothing logged today. Calories and protein feed the weekly call.</p>
          <button class="btn btn--outline btn--small" type="button" data-action="goto-meals">Log a meal</button>
        </div>`;
      return;
    }

    host.innerHTML = `
      <div class="intake__figures">
        <span class="intake__kcal">${fmtInt.format(kcal)}</span>
        <span class="intake__of">of ${fmtInt.format(macros.kcal)} kcal</span>
      </div>
      <div class="meter" role="img" aria-label="${fmtInt.format(kcal)} of ${fmtInt.format(macros.kcal)} calories"><span class="meter__fill" style="--pct:${round(kcalPct, 3)}"></span></div>
      <div class="intake__row">
        <div class="intake__row-head"><span>Protein</span><span class="num">${fmtInt.format(protein)} / ${fmtInt.format(macros.protein)} g</span></div>
        <div class="meter meter--protein" role="img" aria-label="${fmtInt.format(protein)} of ${fmtInt.format(macros.protein)} grams of protein"><span class="meter__fill" style="--pct:${round(proteinPct, 3)}"></span></div>
      </div>
      <p class="intake__last">${todays.length} ${todays.length === 1 ? "meal" : "meals"} logged today.</p>`;
  }

  function renderPlan(call) {
    const plan = currentPlan(call);
    const macros = currentMacros(call);
    const week = addDays(mondayOf(todayISO), 7);
    const sectionNote = $("#plan-week");
    if (sectionNote) sectionNote.textContent = `Week of ${shortDate(week)}`;

    const rows = [];
    for (const session of plan) {
      session.items.forEach((item, index) => {
        const cells = [];
        if (index === 0) {
          cells.push(`<td rowspan="${session.items.length}" class="plan-day">${esc(session.day)}</td>`);
          cells.push(`<td rowspan="${session.items.length}" class="strong plan-session">${esc(session.session)}</td>`);
        }
        cells.push(`<td>${esc(item.lift)}</td>`);
        cells.push(`<td class="num">${item.sets} x ${esc(item.reps)}${item.rpe ? `<span class="plan-rpe">RPE ${fmtRpe(item.rpe)}</span>` : ""}</td>`);
        cells.push(`<td class="num">${esc(item.load)}</td>`);
        rows.push(`<tr>${cells.join("")}</tr>`);
      });
    }

    $("#plan-wrap").innerHTML = `
      <table class="data-table plan-table">
        <caption class="visually-hidden">Training plan for the week of ${shortDate(week)}</caption>
        <thead><tr><th scope="col">Day</th><th scope="col">Session</th><th scope="col">Lift</th><th scope="col" class="num">Sets x reps</th><th scope="col" class="num">Load</th></tr></thead>
        <tbody>${rows.join("")}</tbody>
      </table>`;

    const latestWeight = state.weighins.slice().sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    const perKg = latestWeight ? macros.protein / latestWeight.weight : null;
    const proteinLine = perKg ? `${fmt1.format(perKg)} g protein per kg at ${fmt1.format(latestWeight.weight)} kg.` : "Protein target in grams per day.";

    let note;
    if (!state.autoAdjust) note = "Adjustments are paused. Targets stay at baseline.";
    else if (!call.available) note = "Baseline targets. The weekly call sets these once the log has enough days.";
    else if (call.kcalDelta === 0 && call.volume === 1) note = "From today's call. No change this week.";
    else note = "From today's call. Carbs move with calories.";
    if (call.available && call.notes.length) note = `${note} ${call.notes[0]}`;

    $("#macro-wrap").innerHTML = `
      <p class="macro-kcal"><span class="stat-figure">${fmtInt.format(macros.kcal)}</span> <span class="intake__of">kcal a day</span></p>
      <dl class="stat-list">
        <div><dt>Protein</dt><dd>${fmtInt.format(macros.protein)} g</dd></div>
        <div><dt>Carbs</dt><dd>${fmtInt.format(macros.carbs)} g</dd></div>
        <div><dt>Fat</dt><dd>${fmtInt.format(macros.fat)} g</dd></div>
        <div><dt>Fibre</dt><dd>${fmtInt.format(macros.fiber)} g</dd></div>
      </dl>
      <p class="helper">${esc(proteinLine)}</p>`;
    $("#plan-note").innerHTML = `${esc(note)}${!state.autoAdjust && call.available ? ' <button class="link-btn" type="button" data-action="resume-adjust">Resume</button>' : ""}`;
    $("#auto-adjust").checked = state.autoAdjust;
  }

  function coachRemaining() {
    const block = state.coach.block;
    const total = diffDays(block.start, block.end) + 1;
    const dayNumber = clamp(diffDays(block.start, todayISO) + 1, 1, total);
    return { total, dayNumber, due: todayISO >= block.end };
  }

  function coachStats() {
    const from = addDays(todayISO, -6);
    const plan = blockPlan();
    const protein = proteinSummary();
    const macros = currentMacros(buildCall(analyse()));
    const mealsByDay = new Map();
    for (const meal of state.meals) {
      if (meal.date < from || meal.date > todayISO) continue;
      mealsByDay.set(meal.date, (mealsByDay.get(meal.date) || 0) + (Number(meal.kcal) || 0));
    }
    const kcalAvg = mealsByDay.size ? round(mean(Array.from(mealsByDay.values()))) : null;
    const loggedSets = sum(
      state.sessions
        .filter((session) => session.date >= from && session.date <= todayISO)
        .map((session) => Number(session.sets) || 0)
    );
    const recoveryDays = daysBetween(from, todayISO).filter((day) => Number.isFinite(day.recovery));
    const plannedSessions = plan.length;
    const loggedSessions = sessionCount();
    return {
      ventana_dias: 7,
      sesiones_planificadas: plannedSessions,
      sesiones_registradas: loggedSessions,
      cumplimiento_sesiones_pct: plannedSessions ? Math.min(100, round((loggedSessions / plannedSessions) * 100)) : null,
      series_planificadas: totalSets(plan),
      series_registradas: loggedSets,
      dias_proteina_objetivo: protein.hits,
      dias_con_comida: protein.logged,
      proteina_pct: round(protein.adherence * 100),
      pesajes: state.weighins.filter((weighin) => weighin.date >= from && weighin.date <= todayISO).length,
      calorias_promedio: kcalAvg,
      calorias_objetivo: macros.kcal,
      recuperacion_promedio: recoveryDays.length ? round(mean(recoveryDays.map((day) => day.recovery))) : null,
      dias_recuperacion: recoveryDays.length,
      entrenos_whoop: state.whoop.workouts.filter((workout) => workout.date >= from && workout.date <= todayISO).length
    };
  }

  function coachMetrics(call) {
    const m = analyse();
    const stats = coachStats();
    const chain = [state.coach.block, ...state.coach.history].map((item) =>
      normalizePhase(item.phase, "acumulacion")
    );
    let withoutDeload = 0;
    for (const value of chain) {
      if (value === "descarga") break;
      withoutDeload += 1;
    }
    return {
      fase_actual: normalizePhase(state.coach.block.phase, "acumulacion"),
      fases_recientes: state.coach.history
        .slice(0, 3)
        .map((item) => normalizePhase(item.phase, "acumulacion")),
      bloques_sin_descarga: withoutDeload,
      recuperacion_7d: m.recoveryNow === null ? null : round(m.recoveryNow),
      recuperacion_7d_previa: m.recoveryPrev === null ? null : round(m.recoveryPrev),
      hrv_cambio_pct: m.hrvDelta === null ? null : round(m.hrvDelta, 1),
      peso_cambio_pct_semana: m.weight ? round(m.weight.perWeekPct, 2) : null,
      peso_kg: m.weight ? round(m.weight.last, 1) : null,
      fuerza_cambio_pct: m.strength === null ? null : round(m.strength, 1),
      series_totales_bloque: totalSets(blockPlan()),
      sesiones_7d: stats.sesiones_registradas,
      sesiones_planificadas_7d: stats.sesiones_planificadas,
      series_7d: stats.series_registradas,
      proteina_pct: stats.proteina_pct,
      dias_proteina: stats.dias_proteina_objetivo,
      dias_con_comida: stats.dias_con_comida,
      calorias_promedio: stats.calorias_promedio,
      calorias_objetivo: stats.calorias_objetivo,
      recuperacion_media: stats.recuperacion_promedio,
      dias_recuperacion: stats.dias_recuperacion,
      sueno_ultimo: m.latest && Number.isFinite(m.latest.sleep) ? m.latest.sleep : null,
      strain_ultimo: m.latest && Number.isFinite(m.latest.strain) ? m.latest.strain : null,
      llamada_semanal: {
        veredicto: call.verdict,
        linea: call.line,
        factor_volumen: call.volume,
        calorias: call.kcal
      }
    };
  }

  async function coachPost(path, payload) {
    let response;
    try {
      response = await fetch(path, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch (err) {
      throw new Error("No se pudo hablar con el servidor local. Revisa que serve.py siga en marcha.");
    }
    let data = null;
    try {
      data = await response.json();
    } catch (err) {
      data = null;
    }
    if (!response.ok) {
      const message = data && data.error ? data.error : `El servidor respondió HTTP ${response.status}.`;
      throw new Error(message);
    }
    return data || {};
  }

  async function checkCoach() {
    try {
      const response = await fetch("/api/ai/status", { headers: { Accept: "application/json" } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `El servidor respondió HTTP ${response.status}.`);
      coachServer = {
        checked: true,
        reachable: true,
        configured: Boolean(data.configured),
        provider: data.provider || "OpenRouter",
        model: data.model || "",
        base: data.base || ""
      };
    } catch (err) {
      coachServer = {
        checked: true,
        reachable: false,
        configured: false,
        provider: "OpenRouter",
        model: "",
        base: "",
        error: err.message
      };
    }
    renderCoach(buildCall(analyse()));
    maybeAutoProposal();
  }

  function itemText(item) {
    const load = item.load > 0 ? `${fmtLoad(item.load)} kg` : "peso corporal";
    const rpe = item.rpe ? ` · RPE ${fmtRpe(item.rpe)}` : "";
    return `${item.sets} x ${item.reps} · ${load}${rpe}`;
  }

  function planItemText(item) {
    const load = item.load && item.load !== "Bodyweight" ? item.load : "peso corporal";
    const rpe = item.rpe ? ` · RPE ${fmtRpe(item.rpe)}` : "";
    return `${item.sets} x ${item.reps} · ${load}${rpe}`;
  }

  function proposalChange(before, after) {
    const bits = [];
    const setDiff = after.sets - before.sets;
    const repDiff = after.reps - before.reps;
    const loadDiff = after.load - before.load;
    const rpeDiff = (after.rpe || 0) - (before.rpe || 0);
    if (setDiff) bits.push(`${setDiff > 0 ? "+" : "-"}${Math.abs(setDiff)} ${Math.abs(setDiff) === 1 ? "serie" : "series"}`);
    if (repDiff) bits.push(`reps ${before.reps} a ${after.reps}`);
    if (loadDiff) bits.push(`${fmtLoad(before.load)} a ${fmtLoad(after.load)} kg`);
    if (Math.abs(rpeDiff) >= 0.25) bits.push(`RPE ${fmtRpe(before.rpe)} a ${fmtRpe(after.rpe)}`);
    return bits.join(" · ");
  }

  function normalizeProposal(raw) {
    const sessions = Array.isArray(raw.plan) ? raw.plan : Array.isArray(raw.sessions) ? raw.sessions : null;
    if (!sessions) throw new Error("La IA no devolvió sesiones.");
    const base = state.coach.block.sessions;
    const byDay = new Map();
    for (const session of sessions) {
      if (!session || typeof session !== "object") continue;
      byDay.set(String(session.day || ""), session);
    }
    if (byDay.size !== base.length) throw new Error("La IA cambió el número de sesiones.");
    const cleaned = base.map((baseSession) => {
      const candidate = byDay.get(baseSession.day);
      if (!candidate || !Array.isArray(candidate.items)) throw new Error(`La IA no devolvió la sesión ${baseSession.day}.`);
      const byLift = new Map();
      for (const item of candidate.items) {
        if (item && item.lift) byLift.set(String(item.lift).toLowerCase(), item);
      }
      const items = baseSession.items.map((baseItem) => {
        const item = byLift.get(baseItem.lift.toLowerCase());
        if (!item) throw new Error(`La IA quitó ${baseItem.lift} de ${baseSession.day}.`);
        const sets = Number(item.sets);
        const reps = Number(item.reps);
        const load = Number(item.load);
        if (!Number.isInteger(sets) || sets < 1 || sets > 8) throw new Error(`Las series de ${baseItem.lift} quedaron fuera de rango.`);
        if (!Number.isInteger(reps) || reps < 1 || reps > 30) throw new Error(`Las repeticiones de ${baseItem.lift} quedaron fuera de rango.`);
        if (!Number.isFinite(load) || load < 0 || load > 400) throw new Error(`La carga de ${baseItem.lift} no es válida.`);
        const baseRpe = Number(baseItem.rpe) || liftDefaults(baseItem.lift).rpe;
        const rawRpe = item.rpe === undefined || item.rpe === null || item.rpe === "" ? baseRpe : Number(item.rpe);
        if (!Number.isFinite(rawRpe) || rawRpe < 5.5 || rawRpe > 9.5) throw new Error(`El RPE de ${baseItem.lift} quedó fuera de rango.`);
        if (Math.abs(rawRpe - baseRpe) > 1.0 + 1e-9) throw new Error(`El RPE de ${baseItem.lift} se movió más de un punto.`);
        const prescription = itemPrescription({ ...baseItem, rpe: rawRpe });
        return {
          lift: baseItem.lift,
          sets,
          reps,
          load: round(load * 2) / 2,
          rpe: prescription.rpe,
          step: baseItem.step || prescription.step,
          pattern: baseItem.pattern || prescription.pattern,
          group: baseItem.group || prescription.group
        };
      });
      return { day: baseSession.day, session: baseSession.session, items };
    });
    const focus = String(raw.focus || "").trim();
    return {
      focus: focus || "Bloque revisado por la IA.",
      phase: normalizePhase(raw.phase, state.coach.block.phase || "acumulacion"),
      sessions: cleaned,
      model: String(raw.model || coachServer.model || ""),
      local: Boolean(raw.local),
      reason: String(raw.reason || ""),
      createdAt: new Date().toISOString(),
      baseId: state.coach.block.id
    };
  }

  function maybeAutoProposal() {
    if (!coachServer.checked || !coachServer.configured || coachBusy) return;
    if (state.coach.proposal || !coachRemaining().due) return;
    if (hasDemoLog()) return;
    if (state.coach.autoAsked === state.coach.block.id) return;
    state.coach.autoAsked = state.coach.block.id;
    saveStore();
    requestCoachProposal();
  }

  async function requestCoachProposal() {
    if (coachBusy) return;
    if (!coachServer.configured) {
      coachError = "Falta OPENROUTER_API_KEY en .env. Añádela, reinicia serve.py y recarga la página.";
      renderCoach(buildCall(analyse()));
      announce(coachError);
      return;
    }
    coachBusy = true;
    coachError = "";
    renderCoach(buildCall(analyse()));
    announce("La IA está revisando el bloque.");
    try {
      const call = buildCall(analyse());
      const data = await coachPost("/api/ai/block", {
        plan: state.coach.block.sessions,
        metrics: coachMetrics(call),
        call: { verdict: call.verdict, line: call.line, volume: call.volume, kcal: call.kcal }
      });
      state.coach.proposal = normalizeProposal(data);
      saveStore();
      announce("Propuesta lista. Revísala antes de aplicarla.");
    } catch (err) {
      coachError = err.message;
      announce(`La revisión falló. ${err.message}`);
    } finally {
      coachBusy = false;
      renderCoach(buildCall(analyse()));
    }
  }

  function applyCoachProposal() {
    const proposal = state.coach.proposal;
    if (!proposal) return;
    if (proposal.baseId && proposal.baseId !== state.coach.block.id) {
      coachError = "El bloque cambió desde que se generó la propuesta. Pide una revisión nueva.";
      state.coach.proposal = null;
      saveStore();
      renderAll();
      return;
    }
    const previous = JSON.parse(JSON.stringify(state.coach.block));
    state.coach.history.unshift(previous);
    state.coach.history = state.coach.history.slice(0, 5);
    state.coach.block = {
      id: uid(),
      start: todayISO,
      end: addDays(todayISO, 9),
      focus: proposal.focus,
      phase: normalizePhase(proposal.phase, state.coach.block.phase || "acumulacion"),
      sessions: proposal.sessions,
      source: proposal.local ? "local" : "ai",
      model: proposal.model,
      createdAt: new Date().toISOString(),
      approvedAt: new Date().toISOString()
    };
    state.coach.proposal = null;
    state.coach.autoAsked = null;
    coachError = "";
    saveStore();
    renderAll();
    announce("Bloque aplicado. Las sesiones y el plan ya usan la propuesta aprobada.");
  }

  function discardCoachProposal() {
    if (!state.coach.proposal) return;
    state.coach.proposal = null;
    state.coach.autoAsked = state.coach.block.id;
    saveStore();
    renderAll();
    announce("Propuesta descartada. El bloque actual sigue igual.");
  }

  function restoreCoachBlock(index) {
    const snapshot = state.coach.history[index];
    if (!snapshot) return;
    const current = JSON.parse(JSON.stringify(state.coach.block));
    state.coach.history.splice(index, 1);
    state.coach.history.unshift(current);
    state.coach.history = state.coach.history.slice(0, 5);
    state.coach.block = {
      ...snapshot,
      phase: normalizePhase(snapshot.phase, "acumulacion"),
      sessions: snapshot.sessions.map(numericItems)
    };
    state.coach.proposal = null;
    state.coach.autoAsked = snapshot.id;
    coachError = "";
    saveStore();
    renderAll();
    announce("Bloque anterior restaurado. La propuesta pendiente se descartó.");
  }

  async function requestCoachSummary() {
    if (coachBusy) return;
    if (!coachServer.configured) {
      coachError = "Falta OPENROUTER_API_KEY en .env. Añádela, reinicia serve.py y recarga la página.";
      renderCoach(buildCall(analyse()));
      announce(coachError);
      return;
    }
    coachBusy = true;
    coachError = "";
    renderCoach(buildCall(analyse()));
    announce("La IA está escribiendo la nota de la semana.");
    try {
      const stats = coachStats();
      const data = await coachPost("/api/ai/summary", { stats });
      const note = String(data.note || "").trim();
      if (note.length < 30) throw new Error("La nota de la IA fue demasiado corta.");
      state.coach.summaries[todayISO] = {
        note,
        model: String(data.model || coachServer.model || ""),
        local: Boolean(data.local),
        createdAt: new Date().toISOString(),
        stats
      };
      saveStore();
      announce("Nota semanal guardada.");
    } catch (err) {
      coachError = err.message;
      announce(`La nota falló. ${err.message}`);
    } finally {
      coachBusy = false;
      renderCoach(buildCall(analyse()));
    }
  }

  function icsEscape(value) {
    return String(value)
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,");
  }

  function icsDate(iso) {
    return iso.replace(/-/g, "");
  }

  function nextOccurrence(dayCode) {
    for (let i = 0; i < 8; i += 1) {
      const date = addDays(todayISO, i);
      if (fmtWeekday.format(parseDate(date)) === dayCode) return date;
    }
    return null;
  }

  function buildIcs(plan) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Working Set//Coach//ES",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH"
    ];
    for (const session of plan) {
      const date = nextOccurrence(session.day);
      if (!date) continue;
      const description = session.items
        .map((item) => `${item.lift}: ${item.sets} x ${item.reps}, ${item.load}${item.rpe ? `, RPE ${fmtRpe(item.rpe)}` : ""}`)
        .join("\n");
      lines.push(
        "BEGIN:VEVENT",
        `UID:${state.coach.block.id}-${session.day}-${icsDate(date)}@working-set.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${icsDate(date)}`,
        `DTEND;VALUE=DATE:${icsDate(addDays(date, 1))}`,
        `SUMMARY:${icsEscape(`Working Set: ${session.session}`)}`,
        `DESCRIPTION:${icsEscape(description)}`,
        "TRANSP:OPAQUE",
        "END:VEVENT"
      );
    }
    lines.push("END:VCALENDAR");
    return `${lines.join("\r\n")}\r\n`;
  }

  function downloadText(text, filename, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCoachCalendar(index) {
    const call = buildCall(analyse());
    const plan = planWithLoads(blockPlan(), { hold: state.autoAdjust && call.available && call.volume < 1 });
    if (index === undefined || index === null || index === "") {
      downloadText(buildIcs(plan), `working-set-bloque-${todayISO}.ics`, "text/calendar;charset=utf-8");
      announce("Calendario del bloque descargado. Son eventos de día completo.");
      return;
    }
    const session = plan[Number(index)];
    if (!session) return;
    downloadText(buildIcs([session]), `working-set-${session.day}-${todayISO}.ics`, "text/calendar;charset=utf-8");
    announce(`Sesión ${session.session} descargada como evento de calendario.`);
  }

  function renderCoach(call) {
    const host = $("#coach-body");
    if (!host) return;
    const label = $("#coach-model");
    if (label) {
      if (!coachServer.checked) label.textContent = "Comprobando IA";
      else if (!coachServer.reachable) label.textContent = "Servidor local sin respuesta";
      else if (!coachServer.configured) label.textContent = "IA sin configurar";
      else label.textContent = `${coachServer.provider} · ${coachServer.model}`;
    }

    const block = state.coach.block;
    const timing = coachRemaining();
    const sourceLabel = block.source === "ai" ? "Revisado por IA" : block.source === "local" ? "Respaldo local" : block.source === "profile" ? "Tu programa" : "Bloque base";
    const metaDate = `${shortDateEs(block.start)} a ${shortDateEs(block.end)}`;
    const timingCopy = timing.due ? "Revisión disponible" : `Día ${timing.dayNumber} de ${timing.total}`;
    const phaseCopy = phaseLabel(block.phase);
    const disabled = coachBusy || !coachServer.configured ? " disabled" : "";
    const busyCopy = coachBusy ? '<p class="status" role="status">La IA está trabajando. Puede tardar hasta un minuto.</p>' : "";
    const errorCopy = coachError ? `<p class="status status--error" role="alert">${esc(coachError)}</p>` : "";

    let setup = "";
    if (coachServer.checked && !coachServer.reachable) {
      setup = `<p class="coach-warning">No se pudo leer el estado del entrenador. Recarga la página o revisa que <code>serve.py</code> siga en marcha.</p>`;
    } else if (coachServer.checked && !coachServer.configured) {
      setup = `<p class="coach-warning">Falta <code>OPENROUTER_API_KEY</code> en <code>.env</code>. Crea una clave gratuita en OpenRouter, pégala en el archivo y reinicia <code>serve.py</code>.</p>`;
    }

    const demoCopy = hasDemoLog()
      ? `<p class="coach-warning">El registro todavía tiene datos de demostración. La revisión sería sobre ejemplos, no sobre tu semana. <button class="link-btn" type="button" data-action="start-fresh">Empezar de cero</button></p>`
      : "";

    const profileCopy = state.profile
      ? `<p class="coach-profile">${esc(profileSummary(state.profile))} <button class="link-btn" type="button" data-action="open-quiz">Cambiar programa</button></p>`
      : `<p class="coach-profile">Programa provisional. El cuestionario define la duración, el objetivo, el split y las cargas. <button class="link-btn" type="button" data-action="open-quiz">Configurar programa</button></p>`;

    let proposal = "";
    if (state.coach.proposal) {
      const rows = [];
      for (const session of state.coach.proposal.sessions) {
        const baseSession = block.sessions.find((item) => item.day === session.day);
        for (const item of session.items) {
          const before = baseSession ? baseSession.items.find((lift) => lift.lift === item.lift) : null;
          if (!before) continue;
          const change = proposalChange(before, item);
          rows.push(`<tr class="${change ? "is-changed" : ""}">
            <td class="coach-day">${esc(session.day)}</td>
            <td>${esc(item.lift)}</td>
            <td class="num">${esc(itemText(before))}</td>
            <td class="num">${esc(itemText(item))}</td>
            <td class="coach-change">${esc(change || "sin cambio")}</td>
          </tr>`);
        }
      }
      proposal = `
        <section class="coach-proposal" aria-labelledby="coach-proposal-title">
          <div class="coach-proposal__head">
            <h3 id="coach-proposal-title">Propuesta de bloque</h3>
            <p class="helper">${esc(state.coach.proposal.model || coachServer.model || "OpenRouter")} · ${esc(shortDateEs(state.coach.proposal.createdAt.slice(0, 10)))} · ${esc(phaseLabel(state.coach.proposal.phase))}</p>
          </div>
          <p class="coach-focus coach-focus--proposal">${esc(state.coach.proposal.focus)}</p>
          ${state.coach.proposal.local ? `<p class="coach-warning">La IA no estaba disponible. Este ajuste sale de las reglas locales y usa el volumen de la llamada semanal. Revísalo antes de aplicarlo.</p>` : ""}
          <div class="table-wrap">
            <table class="data-table coach-diff">
              <caption class="visually-hidden">Bloque actual contra la propuesta</caption>
              <thead><tr><th scope="col">Día</th><th scope="col">Ejercicio</th><th scope="col" class="num">Ahora</th><th scope="col" class="num">Propuesto</th><th scope="col">Cambio</th></tr></thead>
              <tbody>${rows.join("")}</tbody>
            </table>
          </div>
          <p class="helper">Aplicar reemplaza el bloque actual. El bloque anterior queda en el historial para restaurarlo.</p>
          <div class="coach-actions">
            <button class="btn btn--outline" type="button" data-action="coach-apply">Aplicar bloque</button>
            <button class="link-btn" type="button" data-action="coach-discard">Descartar propuesta</button>
          </div>
        </section>`;
    }

    let due = "";
    if (timing.due && !state.coach.proposal && !coachBusy) {
      due = `<p class="coach-due">El bloque llegó a su última fecha. Pide una revisión para el siguiente bloque de 10 días.</p>`;
    }

    const plan = planWithLoads(blockPlan(), { hold: state.autoAdjust && call.available && call.volume < 1 });
    const sheetRows = plan.map((session, index) => {
      const date = nextOccurrence(session.day);
      const items = session.items.map((item) => (
        `<li><span>${esc(item.lift)}</span><span class="num">${esc(planItemText(item))}</span></li>`
      )).join("");
      return `<li class="coach-session">
        <div class="coach-session__head">
          <span class="coach-session__date">${date ? esc(longDateEs(date)) : esc(session.day)}</span>
          <span class="coach-session__name">${esc(session.session)}</span>
          <button class="link-btn" type="button" data-action="coach-ics" data-index="${index}">Calendario</button>
        </div>
        <ul class="coach-session__items">${items}</ul>
      </li>`;
    }).join("");

    const stats = coachStats();
    const coverage = weeklyCoverage(plan);
    const coverageMax = Math.max(12, ...MUSCLE_ORDER.map((key) => coverage[key] || 0));
    const coverageRows = MUSCLE_ORDER.map((key) => {
      const value = coverage[key] || 0;
      return `<li><span class="coverage-label">${esc(MUSCLE_LABELS[key])}</span><span class="coverage-bar" aria-hidden="true"><span style="--pct:${round(clamp(value / coverageMax, 0, 1), 3)}"></span></span><span class="num">${value}</span></li>`;
    }).join("");
    const note = state.coach.summaries[todayISO];
    const statRows = [
      ["Sesiones", `${stats.sesiones_registradas} de ${stats.sesiones_planificadas}`],
      ["Series registradas", `${stats.series_registradas} de ${stats.series_planificadas}`],
      ["Proteína", stats.dias_con_comida ? `${stats.dias_proteina_objetivo} de ${stats.dias_con_comida} días` : "Sin comidas"],
      ["Calorías", stats.calorias_promedio === null ? "Sin comidas" : `${fmtInt.format(stats.calorias_promedio)} de ${fmtInt.format(stats.calorias_objetivo)} kcal`],
      ["Pesajes", `${stats.pesajes}`],
      ["Recuperación", stats.recuperacion_promedio === null ? "Sin datos" : `${stats.recuperacion_promedio}%`],
      ["Entrenos Whoop", `${stats.entrenos_whoop}`]
    ].map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join("");
    const noteCopy = note
      ? `${note.local ? '<p class="coach-warning">La IA no respondió. Esta nota se armó solo con tus cifras locales.</p>' : ""}<p class="coach-note">${esc(note.note)}</p><p class="helper">${esc(note.model || "")} · guardada el ${esc(shortDateEs(note.createdAt.slice(0, 10)))}</p>`
      : `<p class="coach-note coach-note--empty">Pide una nota a la IA para convertir estas cifras en una lectura de la semana.</p>`;

    const history = state.coach.history.map((item, index) => (
      `<li class="coach-history__item">
        <div>
          <p class="coach-history__dates">${esc(shortDateEs(item.start))} a ${esc(shortDateEs(item.end))} · ${esc(item.source === "ai" ? "IA" : item.source === "local" ? "Local" : "Base")} · ${esc(phaseLabel(item.phase))}</p>
          <p class="coach-history__focus">${esc(item.focus || "")}</p>
        </div>
        <button class="link-btn" type="button" data-action="coach-restore" data-index="${index}">Restaurar</button>
      </li>`
    )).join("");

    host.innerHTML = `
      <div class="coach-block">
        <div class="coach-block__body">
          <p class="coach-kicker">Bloque actual <span>${esc(sourceLabel)}</span></p>
          <p class="coach-focus">${esc(block.focus)}</p>
          <p class="coach-meta">${esc(metaDate)} · ${esc(timingCopy)} · Fase: ${esc(phaseCopy)}</p>
        </div>
        <div class="coach-actions">
          <button class="btn btn--outline" type="button" data-action="coach-propose"${disabled} aria-busy="${coachBusy ? "true" : "false"}">${coachBusy ? "Revisando" : timing.due ? "Pedir revisión a la IA" : "Adelantar revisión"}</button>
          <button class="btn btn--outline" type="button" data-action="coach-calendar">Descargar sesiones (.ics)</button>
        </div>
      </div>
      ${profileCopy}
      ${setup}${demoCopy}${busyCopy}${errorCopy}${due}${proposal}
      <div class="coach-lower">
        <section class="coach-sheets" aria-labelledby="coach-sheets-title">
          <div class="coach-section-head">
            <h3 id="coach-sheets-title">Sesiones del bloque</h3>
            <p class="helper">Próxima fecha de cada sesión, con la carga sugerida. En una descarga semanal la carga se mantiene y el plan recorta series. Los eventos son de día completo.</p>
          </div>
          <ul class="coach-session-list">${sheetRows}</ul>
          <p class="helper coach-sheet-note">La carga sugerida aplica doble progresión sobre tu última sesión: sube un paso si completaste series y repeticiones a RPE objetivo. RPE objetivo, no registrado. En una semana de descarga, la carga no sube. Descanso de 2 a 3 min en básicos y de 60 a 90 s en accesorios.</p>
        </section>
        <section class="coach-summary" aria-labelledby="coach-summary-title">
          <div class="coach-section-head">
            <h3 id="coach-summary-title">Adherencia, últimos 7 días</h3>
            <button class="link-btn" type="button" data-action="coach-summary"${disabled} aria-busy="${coachBusy ? "true" : "false"}">${note ? "Regenerar nota" : "Pedir nota a la IA"}</button>
          </div>
          <dl class="coach-stats">${statRows}</dl>
          ${noteCopy}
          <p class="helper">Una sesión cuenta cuando hay al menos una serie registrada. La proteína se mide sobre los días con comidas.</p>
        </section>
      </div>
      <section class="coach-coverage" aria-labelledby="coach-coverage-title">
        <div class="coach-section-head">
          <h3 id="coach-coverage-title">Cobertura semanal</h3>
          <p class="helper">Series que tocan cada grupo. Los ejercicios secundarios cuentan medio.</p>
        </div>
        <ul class="coverage-list">${coverageRows}</ul>
      </section>
      <section class="coach-method" aria-labelledby="coach-method-title">
        <div class="coach-section-head">
          <h3 id="coach-method-title">Criterio del programa</h3>
          <p class="helper">Principios aplicados al bloque y a la revisión de la IA.</p>
        </div>
        <dl class="coach-method__list">
          <div><dt>Sobrecarga progresiva</dt><dd>Doble progresión: la carga sube un paso cuando completas las series y repeticiones a RPE objetivo. Si no, repites la carga y consolidas.</dd></div>
          <div><dt>Volumen</dt><dd>El bloque actual reparte ${totalSets(blockPlan())} series duras en ${block.sessions.length} sesiones, con dos exposiciones por patrón y cobertura de todos los grupos principales. La revisión ajusta el total entre 70% y 130%.</dd></div>
          <div><dt>Autorregulación</dt><dd>RPE objetivo de 7 a 8 en básicos y 8 en accesorios, con 2 o 3 repeticiones en reserva. La llamada semanal recorta series cuando la recuperación baja.</dd></div>
          <div><dt>Fuerza e hipertrofia</dt><dd>Los básicos van de 3 a 8 repeticiones y los accesorios de 8 a 15, según el objetivo del cuestionario. En la descarga se mantiene la carga y baja el volumen.</dd></div>
          <div><dt>Descarga</dt><dd>Si la recuperación media cae bajo 60% o se acumulan tres bloques sin descarga, el bloque baja cerca de un cuarto del volumen y mantiene las cargas.</dd></div>
        </dl>
      </section>
      ${history ? `<section class="coach-history" aria-labelledby="coach-history-title"><h3 id="coach-history-title">Bloques anteriores</h3><ul class="coach-history__list">${history}</ul></section>` : ""}`;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs = {}, text) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function chartEmpty(host, copy, action, label) {
    host.innerHTML = `<div class="chart-empty"><p>${esc(copy)}</p><button class="btn btn--outline btn--small" type="button" data-action="${esc(action)}">${esc(label)}</button></div>`;
  }

  function lineChart(host, points, opts) {
    if (!points.length) {
      chartEmpty(host, opts.emptyCopy, opts.emptyAction, opts.emptyLabel);
      return;
    }
    const width = 640;
    const height = 260;
    const m = { l: 50, r: 22, t: 20, b: 32 };
    const innerW = width - m.l - m.r;
    const innerH = height - m.t - m.b;
    const values = points.map((p) => p.value);
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (lo === hi) {
      lo -= Math.abs(lo) * 0.02 || 1;
      hi += Math.abs(hi) * 0.02 || 1;
    }
    const pad = (hi - lo) * 0.18;
    lo -= pad;
    hi += pad;
    if (opts.zeroFloor) lo = Math.min(0, lo);
    const x = (i) => m.l + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
    const y = (v) => m.t + innerH - ((v - lo) / (hi - lo)) * innerH;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": opts.ariaLabel,
      preserveAspectRatio: "xMidYMid meet"
    });
    svg.appendChild(svgEl("title", {}, opts.ariaLabel));

    const ticks = 3;
    for (let i = 0; i < ticks; i += 1) {
      const value = lo + ((hi - lo) * i) / (ticks - 1);
      const yy = y(value);
      svg.appendChild(svgEl("line", { x1: m.l, x2: width - m.r, y1: yy, y2: yy, class: "grid-line" }));
      svg.appendChild(svgEl("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end" }, `${fmt1.format(value)}`));
    }
    svg.appendChild(svgEl("text", { x: 6, y: 12, class: "axis-label" }, opts.unit));

    const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${round(x(i), 1)},${round(y(p.value), 1)}`).join(" ");
    const areaPath = `${linePath} L${round(x(points.length - 1), 1)},${round(y(lo), 1)} L${round(x(0), 1)},${round(y(lo), 1)} Z`;
    svg.appendChild(svgEl("path", { d: areaPath, class: "series-area" }));
    svg.appendChild(svgEl("path", { d: linePath, class: "series-line" }));

    const labelEvery = points.length > 10 ? Math.ceil(points.length / 3) : 1;
    points.forEach((p, i) => {
      const isLast = i === points.length - 1;
      const circle = svgEl("circle", { cx: round(x(i), 1), cy: round(y(p.value), 1), r: isLast ? 4.5 : 2.5, class: isLast ? "point-last" : "point" });
      circle.appendChild(svgEl("title", {}, `${shortDate(p.date)}: ${fmt1.format(p.value)} ${opts.unit}`));
      svg.appendChild(circle);
      if (i === 0 || isLast || i % labelEvery === 0) {
        if (!isLast && i !== 0 && points.length > 8) return;
        const anchor = i === 0 ? "start" : "end";
        svg.appendChild(svgEl("text", { x: round(x(i), 1), y: height - 10, "text-anchor": anchor }, shortDate(p.date)));
      }
    });

    const last = points[points.length - 1];
    const lastX = x(points.length - 1);
    const lastY = y(last.value);
    svg.appendChild(svgEl("text", {
      x: clamp(lastX - 6, m.l, width - m.r), y: clamp(lastY - 12, 16, height - 40),
      "text-anchor": "end", class: "today-label"
    }, `${fmt1.format(last.value)} ${opts.unit}`));

    host.innerHTML = "";
    host.appendChild(svg);
  }

  function barChart(host, bars, opts) {
    if (!bars.length) {
      chartEmpty(host, opts.emptyCopy, opts.emptyAction, opts.emptyLabel);
      return;
    }
    const width = 640;
    const height = 260;
    const m = { l: 50, r: 22, t: 20, b: 32 };
    const innerW = width - m.l - m.r;
    const innerH = height - m.t - m.b;
    const maxValue = Math.max(opts.target || 0, ...bars.map((b) => b.value)) * 1.15 || 1;
    const slot = innerW / bars.length;
    const barW = Math.max(6, slot * 0.52);
    const y = (v) => m.t + innerH - (v / maxValue) * innerH;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": opts.ariaLabel,
      preserveAspectRatio: "xMidYMid meet"
    });
    svg.appendChild(svgEl("title", {}, opts.ariaLabel));

    for (let i = 0; i < 3; i += 1) {
      const value = (maxValue * (i + 1)) / 3;
      const yy = y(value);
      svg.appendChild(svgEl("line", { x1: m.l, x2: width - m.r, y1: yy, y2: yy, class: "grid-line" }));
      svg.appendChild(svgEl("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end" }, fmt1.format(value)));
    }
    svg.appendChild(svgEl("text", { x: 6, y: 12, class: "axis-label" }, opts.unit));

    bars.forEach((bar, i) => {
      const cx = m.l + slot * i + slot / 2;
      const barY = y(bar.value);
      const rect = svgEl("rect", {
        x: round(cx - barW / 2, 1), y: round(barY, 1), width: round(barW, 1), height: round(Math.max(0, y(0) - barY), 1),
        class: bar.kind === "miss" ? "bar-miss" : bar.kind === "last" ? "bar-last" : "bar"
      });
      rect.appendChild(svgEl("title", {}, `${bar.label}: ${fmt1.format(bar.value)} ${opts.unit}`));
      svg.appendChild(rect);
      if (bars.length <= 6 || i === 0 || i === bars.length - 1) {
        const anchor = i === 0 && bars.length > 1 ? "start" : i === bars.length - 1 ? "end" : "middle";
        svg.appendChild(svgEl("text", { x: round(cx, 1), y: height - 10, "text-anchor": anchor }, bar.label));
      }
    });

    if (opts.target) {
      const ty = y(opts.target);
      svg.appendChild(svgEl("line", { x1: m.l, x2: width - m.r, y1: ty, y2: ty, class: "target-line" }));
      svg.appendChild(svgEl("text", { x: width - m.r, y: ty - 6, "text-anchor": "end", class: "today-label" }, `${fmtInt.format(opts.target)} ${opts.unit} target`));
    }

    host.innerHTML = "";
    host.appendChild(svg);
  }

  function weightSeries() {
    const from = addDays(todayISO, -41);
    return state.weighins
      .filter((w) => w.date >= from && w.date <= todayISO && Number.isFinite(w.weight))
      .slice()
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((w) => ({ date: w.date, value: w.weight }));
  }

  function tonnageSeries() {
    const currentMonday = mondayOf(todayISO);
    const weeks = [];
    for (let i = 5; i >= 0; i -= 1) {
      const start = addDays(currentMonday, -7 * i);
      weeks.push({ start, end: addDays(start, 6), value: 0 });
    }
    for (const s of state.sessions) {
      if (s.date > todayISO) continue;
      const monday = mondayOf(s.date);
      const week = weeks.find((w) => w.start === monday);
      if (week) week.value += (Number(s.sets) || 0) * (Number(s.reps) || 0) * (Number(s.weight) || 0);
    }
    return weeks.filter((w) => w.value > 0).map((w, i, arr) => ({
      date: w.start,
      label: shortDate(w.start),
      value: w.value / 1000,
      kind: i === arr.length - 1 ? "last" : "bar"
    }));
  }

  function proteinSeries() {
    const target = BASE_MACROS.protein;
    const bars = [];
    for (let i = 13; i >= 0; i -= 1) {
      const date = addDays(todayISO, -i);
      const value = sum(state.meals.filter((m) => m.date === date).map((m) => Number(m.protein) || 0));
      if (!value) continue;
      bars.push({ date, label: shortDate(date), value, kind: value >= target * 0.9 ? "hit" : "miss" });
    }
    return bars;
  }

  function renderCharts() {
    const weights = weightSeries();
    lineChart($("#weight-chart"), weights, {
      unit: "kg",
      ariaLabel: "Bodyweight over the last six weeks",
      emptyCopy: "No weigh-ins yet. Two a week give the weekly call a clean slope.",
      emptyAction: "goto-weighins",
      emptyLabel: "Log a weigh-in"
    });
    const weightCaption = $("#weight-caption");
    if (weights.length) {
      const first = weights[0];
      const last = weights[weights.length - 1];
      const change = last.value - first.value;
      weightCaption.textContent = `${shortDate(first.date)} to ${shortDate(last.date)}. ${fmt1.format(last.value)} kg now, ${signed(change, 1)} kg across the window. The axis is zoomed to the range, not zero.${state.weighins.some((w) => w.demo) ? " Demo values." : ""}`;
    } else {
      weightCaption.textContent = "Bodyweight from the log. Two mornings a week are enough.";
    }

    const tonnage = tonnageSeries();
    barChart($("#tonnage-chart"), tonnage, {
      unit: "t",
      ariaLabel: "Working tonnage by week",
      emptyCopy: "No lifts yet. Tonnage is sets times reps times load.",
      emptyAction: "goto-log",
      emptyLabel: "Log a session"
    });
    $("#tonnage-caption").textContent = tonnage.length
      ? `Sets x reps x load, in tonnes. The last bar is the current week, still running.${state.sessions.some((s) => s.demo) ? " Demo values." : ""}`
      : "Working tonnage from logged lifts. The current week fills in as you log.";

    const protein = proteinSeries();
    barChart($("#protein-chart"), protein, {
      unit: "g",
      target: BASE_MACROS.protein,
      ariaLabel: "Daily protein over the last two weeks against the target",
      emptyCopy: "No meals yet. Protein totals drive the diet side of the call.",
      emptyAction: "goto-meals",
      emptyLabel: "Log a meal"
    });
    $("#protein-caption").textContent = protein.length
      ? `Last 14 days. Dark bars reached 90% of the ${BASE_MACROS.protein} g target. Outlined bars fell short.${state.meals.some((m) => m.demo) ? " Demo values." : ""}`
      : `Daily protein against the ${BASE_MACROS.protein} g target.`;

    renderLifts();
  }

  function renderLifts() {
    const host = $("#lifts-wrap");
    const recentFrom = addDays(todayISO, -13);
    const priorTo = addDays(todayISO, -14);
    const priorFrom = addDays(todayISO, -27);
    const recent = new Map();
    const prior = new Map();
    for (const s of state.sessions) {
      const value = e1rm(s.weight, s.reps);
      if (!value) continue;
      if (s.date >= recentFrom && s.date <= todayISO) {
        recent.set(s.exercise, Math.max(recent.get(s.exercise) || 0, value));
      } else if (s.date >= priorFrom && s.date <= priorTo) {
        prior.set(s.exercise, Math.max(prior.get(s.exercise) || 0, value));
      }
    }
    if (!recent.size) {
      host.innerHTML = `<div class="empty-note"><p>No sets in the last two weeks. Best lifts appear here once you log them.</p><button class="btn btn--outline btn--small" type="button" data-action="goto-log">Log a session</button></div>`;
      return;
    }
    const rows = Array.from(recent.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([lift, value]) => {
        const before = prior.get(lift);
        const change = before ? ((value - before) / before) * 100 : null;
        return `<tr><td class="strong">${esc(lift)}</td><td class="num">${fmt1.format(value)} kg</td><td class="num ${change !== null && change < 0 ? "muted" : ""}">${change === null ? "new" : `${signed(change, 1)}%`}</td></tr>`;
      }).join("");
    host.innerHTML = `
      <table class="data-table">
        <caption class="visually-hidden">Best estimated one rep max by lift</caption>
        <thead><tr><th scope="col">Lift</th><th scope="col" class="num">Best e1RM</th><th scope="col" class="num">Change</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="caption">Best set in the last 14 days, against the 14 before it. Epley estimate.</p>`;
  }

  function renderWhoopWorkouts() {
    const wrap = $("#whoop-workouts-wrap");
    const host = $("#whoop-workouts");
    if (!wrap || !host) return;
    const workouts = state.whoop.workouts
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!workouts.length) {
      wrap.hidden = true;
      host.innerHTML = "";
      return;
    }
    wrap.hidden = false;
    const label = (sport) => {
      const text = String(sport || "Workout").trim() || "Workout";
      return text.charAt(0).toUpperCase() + text.slice(1);
    };
    const rows = workouts.slice(0, 6).map((w) => `
      <tr>
        <td>${shortDate(w.date)}</td>
        <td class="strong">${esc(label(w.sport))}</td>
        <td class="num">${Number.isFinite(w.minutes) ? `${fmtInt.format(w.minutes)} min` : "No data"}</td>
        <td class="num">${Number.isFinite(w.strain) ? fmt1.format(w.strain) : "No data"}</td>
        <td class="num">${Number.isFinite(w.avgHr) ? `${fmtInt.format(w.avgHr)} bpm` : "No data"}</td>
      </tr>`).join("");
    host.innerHTML = `
      <table class="data-table">
        <caption class="visually-hidden">Whoop workouts, ${workouts.length} synced</caption>
        <thead><tr><th scope="col">Date</th><th scope="col">Workout</th><th scope="col" class="num">Time</th><th scope="col" class="num">Strain</th><th scope="col" class="num">Avg HR</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="caption">Latest ${Math.min(workouts.length, 6)} of ${workouts.length} synced from Whoop. Strength workouts count toward the weekly session total. Sets and loads come from the log.${state.whoop.workouts.some((w) => w.demo) ? " Demo values." : ""}</p>`;
  }

  function renderTables() {
    const sessionsHost = $("#sessions-wrap");
    const sessions = state.sessions.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const demoCaption = (list) => (list.some((x) => x.demo) ? " Demo rows are sample data." : "");
    if (!sessions.length) {
      sessionsHost.innerHTML = '<div class="empty-note"><p>No lifts yet. Add the first set on the left.</p></div>';
    } else {
      const rows = sessions.slice(0, 10).map((s) => `
        <tr>
          <td>${shortDate(s.date)}</td>
          <td>${esc(s.name)}</td>
          <td class="strong">${esc(s.exercise)}</td>
          <td class="num">${s.sets} x ${s.reps}</td>
          <td class="num">${fmt1.format(s.weight)} kg</td>
          <td><button class="link-btn" type="button" data-action="delete-session" data-id="${esc(s.id)}" aria-label="Remove ${esc(s.exercise)} on ${esc(shortDate(s.date))}">Remove</button></td>
        </tr>`).join("");
      sessionsHost.innerHTML = `
        <table class="data-table">
          <caption class="visually-hidden">Recent lifts, ${sessions.length} in the log</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Session</th><th scope="col">Lift</th><th scope="col" class="num">Work</th><th scope="col" class="num">Load</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="caption">Showing 10 of ${sessions.length}. ${sessions.length === 1 ? "One lift" : `${sessions.length} lifts`} in the log.${demoCaption(sessions)}</p>`;
    }

    const mealsHost = $("#meals-wrap");
    const meals = state.meals.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!meals.length) {
      mealsHost.innerHTML = '<div class="empty-note"><p>No meals yet. Add the first one on the left.</p></div>';
    } else {
      const rows = meals.slice(0, 10).map((m) => `
        <tr>
          <td>${shortDate(m.date)}</td>
          <td class="strong">${esc(m.meal)}</td>
          <td class="num">${fmtInt.format(m.kcal)}</td>
          <td class="num">${fmtInt.format(m.protein)} g</td>
          <td><button class="link-btn" type="button" data-action="delete-meal" data-id="${esc(m.id)}" aria-label="Remove ${esc(m.meal)} on ${esc(shortDate(m.date))}">Remove</button></td>
        </tr>`).join("");
      mealsHost.innerHTML = `
        <table class="data-table">
          <caption class="visually-hidden">Recent meals, ${meals.length} in the log</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Meal</th><th scope="col" class="num">kcal</th><th scope="col" class="num">Protein</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="caption">Showing 10 of ${meals.length}. ${meals.length === 1 ? "One meal" : `${meals.length} meals`} in the log.${demoCaption(meals)}</p>`;
    }

    const weighHost = $("#weighins-wrap");
    const weighins = state.weighins.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!weighins.length) {
      weighHost.innerHTML = '<div class="empty-note"><p>No weigh-ins yet. Add the first one on the left.</p></div>';
    } else {
      const ordered = weighins.slice().reverse();
      const rows = weighins.slice(0, 10).map((w) => {
        const idx = ordered.findIndex((x) => x.id === w.id);
        const prev = idx > 0 ? ordered[idx - 1] : null;
        const change = prev ? w.weight - prev.weight : null;
        return `<tr>
          <td>${shortDate(w.date)}</td>
          <td class="num strong">${fmt1.format(w.weight)} kg</td>
          <td class="num">${change === null ? "first" : `${signed(change, 1)} kg`}</td>
          <td><button class="link-btn" type="button" data-action="delete-weighin" data-id="${esc(w.id)}" aria-label="Remove weigh-in on ${esc(shortDate(w.date))}">Remove</button></td>
        </tr>`;
      }).join("");
      weighHost.innerHTML = `
        <table class="data-table">
          <caption class="visually-hidden">Recent weigh-ins, ${weighins.length} in the log</caption>
          <thead><tr><th scope="col">Date</th><th scope="col" class="num">Weight</th><th scope="col" class="num">Change</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <p class="caption">Showing 10 of ${weighins.length}. Same morning conditions give the cleanest trend.${demoCaption(weighins)}</p>`;
    }
  }

  function renderSessionOptions() {
    const select = $("#s-name");
    if (!select) return;
    const current = select.value;
    const names = unique([
      ...state.coach.block.sessions.map((session) => session.session),
      ...state.sessions.map((session) => session.name).filter(Boolean),
      "Other"
    ]);
    select.innerHTML = names.map((name) => `<option>${esc(name)}</option>`).join("");
    if (names.includes(current)) select.value = current;
  }

  function renderExerciseOptions() {
    const list = $("#exercise-options");
    if (!list) return;
    list.innerHTML = EXERCISES.map((exercise) => `<option value="${esc(exercise.name)}"></option>`).join("");
  }

  function renderAll() {
    const call = buildCall(analyse());
    renderRead(call);
    renderReadiness(call);
    renderNextSession(currentPlan(call));
    renderIntake(call);
    renderPlan(call);
    renderCoach(call);
    renderCharts();
    renderTables();
    renderWhoopWorkouts();
    renderWhoopChip();
    renderSessionOptions();
    $("#today-date").textContent = longDate(todayISO);
    maybeAutoProposal();
  }

  function setStatus(el, html) {
    if (el) el.innerHTML = html;
  }

  function clearInvalid(form) {
    $$("[aria-invalid='true']", form).forEach((el) => el.removeAttribute("aria-invalid"));
  }

  function invalid(form, input, message, statusEl) {
    clearInvalid(form);
    input.setAttribute("aria-invalid", "true");
    setStatus(statusEl, esc(message));
    input.focus();
  }

  function activateTab(id, focus = false) {
    const tabs = $$(".tab");
    const panels = $$(".tabpanel");
    tabs.forEach((tab) => {
      const selected = tab.id === id;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    panels.forEach((panel) => {
      const selected = panel.id === `panel-${id.replace("tab-", "")}`;
      panel.hidden = !selected;
    });
  }

  function scrollTo(el) {
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function goToLog(tabId, focusSel) {
    activateTab(tabId, false);
    const panel = $(`#${tabId.replace("tab-", "panel-")}`);
    if (panel) panel.hidden = false;
    setTimeout(() => {
      if (focusSel) {
        const target = $(focusSel);
        if (target) {
          scrollTo(target);
          target.focus({ preventScroll: true });
        }
      } else {
        scrollTo($("#log"));
      }
    }, 30);
  }

  function bindTabs() {
    $$(".tab").forEach((tab) => {
      tab.addEventListener("click", () => activateTab(tab.id));
      tab.addEventListener("keydown", (event) => {
        const tabs = $$(".tab");
        const index = tabs.indexOf(tab);
        let next = null;
        if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
        if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (event.key === "Home") next = tabs[0];
        if (event.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          event.preventDefault();
          activateTab(next.id, true);
        }
      });
    });
  }

  function bindForms() {
    const dateInputs = ["#s-date", "#m-date", "#w-date"];
    dateInputs.forEach((sel) => {
      const input = $(sel);
      input.max = todayISO;
      input.value = todayISO;
    });

    const sessionForm = $("#session-form");
    sessionForm.addEventListener("submit", (event) => {
      event.preventDefault();
      clearInvalid(sessionForm);
      const statusEl = $("#sessions-status");
      const f = sessionForm.elements;
      const date = f.date.value;
      const exercise = f.exercise.value.trim();
      const sets = Number(f.sets.value);
      const reps = Number(f.reps.value);
      const weightRaw = f.weight.value.trim();
      const weight = Number(weightRaw);
      const rpeRaw = f.rpe.value.trim();
      if (!date) return invalid(sessionForm, f.date, "Add a date. Today is fine.", statusEl);
      if (date > todayISO) return invalid(sessionForm, f.date, "A session cannot be in the future. Pick today or earlier.", statusEl);
      if (!exercise) return invalid(sessionForm, f.exercise, "Name the lift. Back squat, bench press, row, anything clear.", statusEl);
      if (!Number.isInteger(sets) || sets < 1 || sets > 12) return invalid(sessionForm, f.sets, "Sets take a whole number from 1 to 12.", statusEl);
      if (!Number.isInteger(reps) || reps < 1 || reps > 50) return invalid(sessionForm, f.reps, "Reps take a whole number from 1 to 50.", statusEl);
      if (!weightRaw) return invalid(sessionForm, f.weight, "Add a load. Use 0 for bodyweight.", statusEl);
      if (!Number.isFinite(weight) || weight < 0 || weight > 600) return invalid(sessionForm, f.weight, "Load takes 0 to 600 kg.", statusEl);
      if (rpeRaw && (!Number.isFinite(Number(rpeRaw)) || Number(rpeRaw) < 1 || Number(rpeRaw) > 10)) return invalid(sessionForm, f.rpe, "RPE is 1 to 10, or leave it empty.", statusEl);
      const entry = {
        id: uid(), date, name: f.session.value, exercise, sets, reps, weight,
        rpe: rpeRaw ? Number(rpeRaw) : null, createdAt: Date.now()
      };
      state.sessions.unshift(entry);
      state.demo = hasDemoLog();
      saveStore();
      renderAll();
      setStatus(statusEl, `Saved ${esc(exercise)}. ${state.sessions.length} ${state.sessions.length === 1 ? "lift" : "lifts"} in the log.`);
      f.exercise.value = "";
      f.exercise.focus();
    });

    const mealForm = $("#meal-form");
    mealForm.addEventListener("submit", (event) => {
      event.preventDefault();
      clearInvalid(mealForm);
      const statusEl = $("#meals-status");
      const f = mealForm.elements;
      const date = f.date.value;
      const meal = f.meal.value.trim();
      const kcal = Number(f.kcal.value);
      const proteinRaw = f.protein.value.trim();
      const protein = Number(proteinRaw);
      if (!date) return invalid(mealForm, f.date, "Add a date. Today is fine.", statusEl);
      if (date > todayISO) return invalid(mealForm, f.date, "A meal cannot be in the future. Pick today or earlier.", statusEl);
      if (!meal) return invalid(mealForm, f.meal, "Name the meal. A short label is enough.", statusEl);
      if (!Number.isFinite(kcal) || kcal <= 0 || kcal > 4000) return invalid(mealForm, f.kcal, "Calories take 1 to 4000.", statusEl);
      if (!proteinRaw) return invalid(mealForm, f.protein, "Add protein, even 0 g.", statusEl);
      if (!Number.isFinite(protein) || protein < 0 || protein > 400) return invalid(mealForm, f.protein, "Protein takes 0 to 400 g.", statusEl);
      state.meals.unshift({ id: uid(), date, meal, kcal, protein, createdAt: Date.now() });
      state.demo = hasDemoLog();
      saveStore();
      renderAll();
      setStatus(statusEl, `Saved ${esc(meal)}, ${fmtInt.format(protein)} g protein. ${state.meals.length} ${state.meals.length === 1 ? "meal" : "meals"} in the log.`);
      f.meal.value = "";
      f.meal.focus();
    });

    const weighForm = $("#weighin-form");
    weighForm.addEventListener("submit", (event) => {
      event.preventDefault();
      clearInvalid(weighForm);
      const statusEl = $("#weighins-status");
      const f = weighForm.elements;
      const date = f.date.value;
      const weight = Number(f.weight.value);
      if (!date) return invalid(weighForm, f.date, "Add a date. Today is fine.", statusEl);
      if (date > todayISO) return invalid(weighForm, f.date, "A weigh-in cannot be in the future. Pick today or earlier.", statusEl);
      if (!Number.isFinite(weight) || weight < 30 || weight > 250) return invalid(weighForm, f.weight, "Weight takes 30 to 250 kg.", statusEl);
      state.weighins.unshift({ id: uid(), date, weight, createdAt: Date.now() });
      state.demo = hasDemoLog();
      saveStore();
      renderAll();
      setStatus(statusEl, `Saved ${fmt1.format(weight)} kg. ${state.weighins.length} ${state.weighins.length === 1 ? "weigh-in" : "weigh-ins"} in the log.`);
      f.weight.value = "";
      f.weight.focus();
    });

    [sessionForm, mealForm, weighForm].forEach((form) => {
      form.addEventListener("input", (event) => {
        if (event.target.matches("[aria-invalid='true']")) event.target.removeAttribute("aria-invalid");
      });
    });
  }

  function deleteEntry(type, id) {
    const map = {
      session: { list: state.sessions, label: "session", status: "#sessions-status", name: (x) => x.exercise },
      meal: { list: state.meals, label: "meal", status: "#meals-status", name: (x) => x.meal },
      weighin: { list: state.weighins, label: "weigh-in", status: "#weighins-status", name: (x) => `${fmt1.format(x.weight)} kg` }
    };
    const spec = map[type];
    const index = spec.list.findIndex((x) => x.id === id);
    if (index < 0) return;
    const [entry] = spec.list.splice(index, 1);
    lastDeleted = { type, entry, index };
    state.demo = hasDemoLog();
    saveStore();
    renderAll();
    const statusEl = $(spec.status);
    setStatus(statusEl, `Removed ${esc(spec.name(entry))}. <button class="link-btn" type="button" data-action="undo">Undo</button>`);
    const undo = statusEl.querySelector('[data-action="undo"]');
    if (undo) undo.focus();
  }

  function undoDelete() {
    if (!lastDeleted) return;
    const map = { session: state.sessions, meal: state.meals, weighin: state.weighins };
    const statusMap = { session: "#sessions-status", meal: "#meals-status", weighin: "#weighins-status" };
    const tabMap = { session: "#tab-sessions", meal: "#tab-meals", weighin: "#tab-weighins" };
    const type = lastDeleted.type;
    const list = map[type];
    const statusEl = $(statusMap[type]);
    list.splice(Math.min(lastDeleted.index, list.length), 0, lastDeleted.entry);
    const label = type === "session" ? "lift" : type === "meal" ? "meal" : "weigh-in";
    lastDeleted = null;
    state.demo = hasDemoLog();
    saveStore();
    renderAll();
    setStatus(statusEl, `Restored the ${label}.`);
    $(tabMap[type]).focus();
  }

  function toNumber(value, min, max) {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(String(value).replace(/%/g, "").trim());
    if (!Number.isFinite(n)) return null;
    if (min !== undefined && n < min) return null;
    if (max !== undefined && n > max) return null;
    return n;
  }

  function toDate(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return isoOf(parsed);
    return null;
  }

  function normalizeDay(raw) {
    if (!raw || typeof raw !== "object") return null;
    const date = toDate(raw.date || raw.day || raw.created_at || raw.start || raw.createdAt || raw.Date);
    if (!date) return null;
    const recovery = toNumber(
      raw.recovery ?? raw.recoveryScore ?? raw.recovery_score ?? raw["recovery score %"] ?? raw["Recovery score %"],
      1, 100
    );
    const hrv = toNumber(raw.hrv ?? raw.hrvRmssd ?? raw.hrv_rmssd_milli ?? raw["hrv rmssd (ms)"], 1, 300);
    const rhr = toNumber(raw.rhr ?? raw.restingHeartRate ?? raw.resting_heart_rate ?? raw["resting heart rate (bpm)"], 20, 150);
    const sleep = toNumber(raw.sleep ?? raw.sleepHours ?? raw.sleep_hours ?? raw["sleep duration (h)"] ?? raw["hours of sleep"], 0, 16);
    const strain = toNumber(raw.strain ?? raw.dayStrain ?? raw.strain_score ?? raw["day strain"], 0, 30);
    if ([recovery, hrv, rhr, sleep, strain].every((v) => v === null)) return null;
    return { date, recovery, hrv, rhr, sleep, strain };
  }

  function normalizeWorkout(raw) {
    if (!raw || typeof raw !== "object") return null;
    const date = toDate(raw.date || raw.start || raw.created_at);
    if (!date) return null;
    const sport = String(raw.sport || raw.sport_name || raw.activity || "Workout").trim() || "Workout";
    const minutes = toNumber(raw.minutes ?? raw.durationMinutes ?? raw.duration, 0, 1440);
    const strain = toNumber(raw.strain ?? raw.score?.strain, 0, 30);
    const avgHr = toNumber(raw.avgHr ?? raw.average_heart_rate ?? raw.averageHeartRate, 20, 240);
    const maxHr = toNumber(raw.maxHr ?? raw.max_heart_rate ?? raw.maxHeartRate, 20, 240);
    const id = String(raw.id || `${date}-${sport}-${raw.start || ""}`).slice(0, 80);
    const workout = {
      id, date, sport,
      minutes: minutes === null ? null : Math.round(minutes),
      strain, avgHr, maxHr,
      source: raw.source === "demo" ? "demo" : "whoop"
    };
    if (raw.demo || raw.source === "demo") workout.demo = true;
    return workout;
  }

  function isStrengthWorkout(workout) {
    return Boolean(workout && STRENGTH_SPORTS.has(String(workout.sport || "").trim().toLowerCase()));
  }

  function mergeWhoopDays(list, source, replace = false) {
    const byDate = new Map();
    for (const day of list.map(normalizeDay).filter(Boolean)) byDate.set(day.date, day);
    const valid = Array.from(byDate.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!valid.length) return 0;
    const replaceAll = replace || state.whoop.source !== source || state.whoop.source === "demo";
    if (replaceAll) {
      state.whoop.days = valid.map((d) => ({ ...d, source }));
    } else {
      const merged = new Map(state.whoop.days.map((d) => [d.date, d]));
      valid.forEach((d) => merged.set(d.date, { ...d, source }));
      state.whoop.days = Array.from(merged.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
    }
    state.whoop.source = source;
    state.whoop.lastSync = new Date().toISOString();
    saveStore();
    return valid.length;
  }

  function csvRows(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    const clean = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < clean.length; i += 1) {
      const ch = clean[i];
      if (quoted) {
        if (ch === '"' && clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else if (ch === '"') {
          quoted = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field.replace(/\r$/, ""));
        if (row.some((cell) => cell.trim() !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    row.push(field.replace(/\r$/, ""));
    if (row.some((cell) => cell.trim() !== "")) rows.push(row);
    return rows;
  }

  function importCsv(text) {
    const rows = csvRows(text);
    if (rows.length < 2) throw new Error("The CSV needs a header row and at least one day.");
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const hasHeader = header.some((h) => /date|recovery|hrv|sleep|strain|resting/.test(h));
    const find = (...parts) => header.findIndex((h) => parts.every((p) => h.includes(p)));
    let indices;
    if (hasHeader) {
      indices = {
        date: find("date") >= 0 ? find("date") : find("start") >= 0 ? find("start") : 0,
        recovery: find("recovery", "%") >= 0 ? find("recovery", "%") : find("recovery"),
        hrv: find("hrv"),
        rhr: find("resting") >= 0 ? find("resting") : find("rhr"),
        sleep: find("sleep", "duration") >= 0 ? find("sleep", "duration") : find("sleep", "hour") >= 0 ? find("sleep", "hour") : find("sleep"),
        strain: find("strain")
      };
    } else {
      indices = { date: 0, recovery: 1, hrv: 2, rhr: 3, sleep: 4, strain: 5 };
    }
    const dataRows = hasHeader ? rows.slice(1) : rows;
    const days = dataRows.map((row) => ({
      date: row[indices.date],
      recovery: indices.recovery >= 0 ? row[indices.recovery] : null,
      hrv: indices.hrv >= 0 ? row[indices.hrv] : null,
      rhr: indices.rhr >= 0 ? row[indices.rhr] : null,
      sleep: indices.sleep >= 0 ? row[indices.sleep] : null,
      strain: indices.strain >= 0 ? row[indices.strain] : null
    })).filter((d) => normalizeDay(d));
    if (!days.length) throw new Error("No dated recovery rows were found. Check the column names.");
    const count = mergeWhoopDays(days, "csv");
    state.demo = hasDemoLog();
    saveStore();
    renderAll();
    announce(`Imported ${count} Whoop days from CSV.`);
  }

  function importAppData(data) {
    if (!data || typeof data !== "object") throw new Error("The export has no data.");
    let added = 0;
    const mergeList = (key) => {
      const incoming = Array.isArray(data[key]) ? data[key] : [];
      const ids = new Set(state[key].map((x) => x.id));
      for (const item of incoming) {
        if (!item || !item.id || ids.has(item.id)) continue;
        state[key].push(item);
        ids.add(item.id);
        added += 1;
      }
    };
    mergeList("sessions");
    mergeList("meals");
    mergeList("weighins");
    let days = 0;
    if (data.whoop && Array.isArray(data.whoop.days)) {
      const source = data.whoop.source || "csv";
      days = mergeWhoopDays(data.whoop.days, source);
    }
    let workouts = 0;
    if (data.whoop && Array.isArray(data.whoop.workouts)) {
      const merged = new Map(state.whoop.workouts.map((w) => [w.id, w]));
      data.whoop.workouts.map(normalizeWorkout).filter(Boolean).forEach((w) => merged.set(w.id, w));
      state.whoop.workouts = Array.from(merged.values()).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
      workouts = data.whoop.workouts.length;
    }
    if (typeof data.autoAdjust === "boolean") state.autoAdjust = data.autoAdjust;
    if (data.coach && data.coach.block && Array.isArray(data.coach.block.sessions) && data.coach.block.sessions.length) {
      const currentIsBase = state.coach.block.source === "base" && !state.coach.history.length;
      if (currentIsBase) {
        state.coach = data.coach;
        normalizeCoach();
      }
    }
    state.demo = hasDemoLog();
    saveStore();
    renderAll();
    announce(`Imported ${added} log ${added === 1 ? "entry" : "entries"}${days ? `, ${days} Whoop days` : ""}${workouts ? ` and ${workouts} workouts` : ""}.`);
  }

  function importFileText(text, name) {
    const trimmed = text.trim();
    if (!trimmed) throw new Error("That file is empty.");
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch (err) {
        throw new Error("The JSON did not parse. Check the file and try again.");
      }
      if (parsed && parsed.app === "working-set" && parsed.data) {
        importAppData(parsed.data);
        return;
      }
      const days = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.days) ? parsed.days : null;
      if (days) {
        const count = mergeWhoopDays(days, "csv");
        if (!count) throw new Error("No dated recovery rows were found in that JSON.");
        state.demo = hasDemoLog();
        saveStore();
        renderAll();
        announce(`Imported ${count} Whoop days from JSON.`);
        return;
      }
      throw new Error("That JSON is not a Working Set export or a list of Whoop days.");
    }
    importCsv(trimmed);
  }

  function exportData() {
    const payload = {
      app: "working-set",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `working-set-${todayISO}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce("Export downloaded. Keep it somewhere you trust.");
  }

  function importFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importFileText(String(reader.result || ""), file.name);
        const dialog = $("#whoop-dialog");
        if (dialog.open) renderWhoopDialog();
        setStatus($("#sessions-status"), "");
      } catch (err) {
        whoopError = err.message;
        announce(err.message);
        renderWhoopDialog();
        if (!$("#whoop-dialog").open) $("#whoop-dialog").showModal();
      }
    };
    reader.onerror = () => announce("The browser could not read that file.");
    reader.readAsText(file);
  }

  function formatSync(iso) {
    if (!iso) return "Not yet";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Not yet";
    return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function importBlock() {
    return `
      <div class="whoop-block">
        <h3>Import a file</h3>
        <p>Bring daily Whoop values from a CSV or JSON. Use columns named date, recovery, hrv, rhr, sleep and strain. Extra columns are ignored.</p>
        <button class="btn btn--outline" type="button" data-action="import-whoop">Choose a file</button>
      </div>`;
  }

  function demoNote() {
    return hasDemoLog()
      ? `<p class="note">Demo entries are still in the log. <button class="link-btn" type="button" data-action="clear-demo">Start a fresh log</button> when you have your own week.</p>`
      : "";
  }

  function renderWhoopDialog() {
    const body = $("#whoop-body");
    if (!body) return;
    const error = whoopError ? `<p class="status status--error" role="alert">${esc(whoopError)}</p>` : "";

    if (whoopBusy) {
      body.innerHTML = `<p class="dialog__lead">Working.</p><p class="note">Talking to the local relay. The first sync can take a few seconds.</p>${error}`;
      return;
    }

    const server = whoopServer;
    if (!server.available) {
      body.innerHTML = `
        <p class="dialog__lead">No local relay.</p>
        <p>Whoop login runs through a small local server in this folder. In a terminal:</p>
        <p class="whoop-code"><code>cd gym-tracker</code><br><code>python3 serve.py</code></p>
        <p>Then open <a href="http://localhost:8787/">http://localhost:8787</a>. Nothing leaves this machine except the Whoop API calls.</p>
        ${error}
        ${demoNote()}
        ${importBlock()}`;
      return;
    }

    if (!server.configured) {
      body.innerHTML = `
        <p class="dialog__lead">Relay running. No Whoop app keys.</p>
        <p>Add your Whoop developer keys, then restart the relay and reload this page.</p>
        <p class="whoop-code"><code>WHOOP_CLIENT_ID=...</code><br><code>WHOOP_CLIENT_SECRET=...</code></p>
        <p class="note">Set the redirect URI in the Whoop dashboard to <code>${esc(server.redirect || "https://localhost:8788/api/whoop/callback")}</code>.</p>
        ${error}
        ${demoNote()}
        ${importBlock()}`;
      return;
    }

    if (!server.connected) {
      body.innerHTML = `
        <p class="dialog__lead">Whoop is one click away.</p>
        <p>The relay asks for recovery, sleep, cycle strain, workouts and your basic profile. Tokens stay in <code>.whoop</code> on this machine.</p>
        <ul class="whoop-list">
          <li>Recovery score, HRV and resting heart rate</li>
          <li>Sleep duration</li>
          <li>Daily strain from cycles</li>
          <li>Workouts: sport, time, strain and heart rate</li>
        </ul>
        ${server.redirect ? `<p class="note">The Whoop dashboard must list <code>${esc(server.redirect)}</code> as a redirect URI.</p>` : ""}
        <div class="dialog__actions">
          <a class="btn btn--primary" href="/api/whoop/login">Connect Whoop</a>
          <button class="btn btn--outline" type="button" data-action="close-dialog">Not now</button>
        </div>
        ${error}
        ${importBlock()}`;
      return;
    }

    const profileName = server.profile
      ? [server.profile.first_name, server.profile.last_name].filter(Boolean).join(" ")
      : "";
    const disconnect = whoopConfirmDisconnect
      ? `<div class="whoop-warning">
          <p>Disconnect Whoop? The relay forgets its tokens and the cached Whoop days and workouts. Your logged lifts stay.</p>
          <div class="dialog__actions">
            <button class="btn btn--danger" type="button" data-action="confirm-disconnect">Disconnect and forget</button>
            <button class="btn btn--outline" type="button" data-action="cancel-disconnect">Keep connected</button>
          </div>
        </div>`
      : `<button class="btn btn--outline btn--small" type="button" data-action="disconnect-whoop">Disconnect</button>`;

    body.innerHTML = `
      <p class="dialog__lead">Whoop is linked.</p>
      <dl class="stat-list">
        <div><dt>Last sync</dt><dd>${esc(formatSync(server.lastSync || state.whoop.lastSync))}</dd></div>
        <div><dt>Days in this browser</dt><dd>${state.whoop.days.length}</dd></div>
        <div><dt>Workouts in this browser</dt><dd>${state.whoop.workouts.length}</dd></div>
        ${profileName ? `<div><dt>Account</dt><dd>${esc(profileName)}</dd></div>` : ""}
        <div><dt>Tokens</dt><dd><code>.whoop</code></dd></div>
      </dl>
      <p class="helper">Reads recovery, sleep, cycle strain, workouts and profile. Tokens never touch this page.</p>
      ${server.workoutScope ? "" : `<p class="note">Workouts are not enabled for this connection. <a href="/api/whoop/login">Reconnect Whoop</a> to grant <code>read:workout</code>. Recovery days already synced stay in the log.</p>`}
      <div class="dialog__actions">
        <button class="btn btn--primary" type="button" data-action="sync-whoop">Sync now</button>
        ${disconnect}
      </div>
      ${demoNote()}
      ${error}
      ${importBlock()}`;
  }

  async function loadWhoopData(refresh = false, silent = false) {
    const res = await fetch(`/api/whoop/data${refresh ? "?refresh=1" : ""}`, { cache: "no-store" });
    let payload = {};
    try {
      payload = await res.json();
    } catch (err) {
      payload = {};
    }
    if (!res.ok) throw new Error(payload.error || "The relay could not read Whoop. Try Sync now.");
    const days = Array.isArray(payload.days) ? payload.days.map(normalizeDay).filter(Boolean) : [];
    const workouts = Array.isArray(payload.workouts) ? payload.workouts.map(normalizeWorkout).filter(Boolean) : [];
    state.whoop.days = days;
    state.whoop.workouts = workouts;
    state.whoop.source = "whoop";
    state.whoop.lastSync = payload.lastSync || new Date().toISOString();
    state.demo = hasDemoLog();
    saveStore();
    whoopServer.connected = true;
    whoopServer.lastSync = state.whoop.lastSync;
    if (!silent) {
      const workoutText = workouts.length ? ` ${workouts.length} ${workouts.length === 1 ? "workout" : "workouts"} too.` : "";
      announce(days.length ? `Whoop synced. ${days.length} days in the browser.${workoutText}` : "Whoop synced, but no recovery days came back. Wear the band overnight and sync again.");
    }
    renderAll();
  }

  async function checkWhoop() {
    whoopBusy = true;
    renderWhoopChip();
    try {
      const res = await fetch("/api/whoop/status", { cache: "no-store" });
      if (!res.ok) throw new Error("No relay");
      const payload = await res.json();
      whoopServer = {
        available: true,
        configured: Boolean(payload.configured),
        connected: Boolean(payload.connected),
        lastSync: payload.lastSync || null,
        profile: payload.profile || null,
        redirect: payload.redirect || "",
        workoutScope: Boolean(payload.workoutScope)
      };
      if (payload.connected) {
        try {
          await loadWhoopData(false, true);
        } catch (err) {
          whoopError = err.message;
        }
      }
    } catch (err) {
      whoopServer = { available: false, configured: false, connected: false, lastSync: null, profile: null, redirect: "", workoutScope: false };
    }
    whoopBusy = false;
    renderWhoopChip();
    renderWhoopDialog();
  }

  async function syncWhoop() {
    whoopBusy = true;
    whoopError = "";
    renderWhoopChip();
    renderWhoopDialog();
    try {
      await loadWhoopData(true, false);
    } catch (err) {
      whoopError = err.message;
    } finally {
      whoopBusy = false;
      renderWhoopChip();
      renderWhoopDialog();
    }
  }

  async function disconnectWhoop() {
    whoopBusy = true;
    whoopError = "";
    renderWhoopChip();
    renderWhoopDialog();
    try {
      const res = await fetch("/api/whoop/disconnect", { method: "POST" });
      if (!res.ok) {
        let payload = {};
        try { payload = await res.json(); } catch (err) { payload = {}; }
        throw new Error(payload.error || "The relay could not disconnect.");
      }
      state.whoop.days = [];
      state.whoop.workouts = [];
      state.whoop.source = null;
      state.whoop.lastSync = null;
      state.demo = hasDemoLog();
      saveStore();
      whoopServer.connected = false;
      whoopServer.lastSync = null;
      whoopConfirmDisconnect = false;
      announce("Whoop disconnected. Cached Whoop days and workouts cleared from this browser.");
      renderAll();
    } catch (err) {
      whoopError = err.message;
    } finally {
      whoopBusy = false;
      renderWhoopChip();
      renderWhoopDialog();
    }
  }

  let whoopConfirmDisconnect = false;

  function renderWhoopChip() {
    const chip = $("#whoop-chip");
    const label = $("#whoop-chip-state");
    if (!chip || !label) return;
    let text;
    let title;
    if (whoopBusy) {
      text = "checking";
      title = "Checking the local relay.";
    } else if (state.whoop.source === "csv") {
      text = "file";
      title = "Whoop days imported from a file. Manage or replace them in Whoop sync.";
    } else if (whoopServer.connected) {
      text = "live";
      title = `Whoop connected. Last sync ${formatSync(whoopServer.lastSync || state.whoop.lastSync)}.${hasDemoLog() ? " Demo entries remain in the log." : ""}`;
    } else if (state.demo) {
      text = "demo";
      title = "Demo data. Replace it with your own log and Whoop days.";
    } else if (whoopServer.available && whoopServer.configured) {
      text = "link";
      title = "The local relay is ready. Connect Whoop.";
    } else if (whoopServer.available) {
      text = "local";
      title = "Local log. The relay is running without Whoop app keys.";
    } else {
      text = "local";
      title = "Local log. Whoop is not linked.";
    }
    label.textContent = text;
    chip.title = title;
    chip.setAttribute("aria-label", `Whoop sync, ${text}`);
  }

  function resumeAdjustments() {
    state.autoAdjust = true;
    saveStore();
    renderAll();
    announce("Adjustments resumed. The plan follows today's call.");
  }

  function startSession(name, date) {
    activateTab("tab-sessions");
    const select = $("#s-name");
    if (name && Array.from(select.options).some((o) => o.value === name)) select.value = name;
    const dateInput = $("#s-date");
    if (date && date <= todayISO) dateInput.value = date;
    setTimeout(() => {
      const exercise = $("#s-exercise");
      scrollTo($("#log"));
      exercise.focus({ preventScroll: true });
      if (date && date > todayISO) {
        setStatus($("#sessions-status"), `Planned for ${longDate(date)}. Log the first lift when you train it.`);
      }
    }, 30);
  }

  function applyFresh() {
    state.sessions = [];
    state.meals = [];
    state.weighins = [];
    if (state.whoop.source === "demo") {
      state.whoop.days = [];
      state.whoop.workouts = [];
      state.whoop.source = null;
      state.whoop.lastSync = null;
    }
    state.coach.proposal = null;
    state.coach.summaries = {};
    state.coach.autoAsked = null;
    state.demo = hasDemoLog();
    saveStore();
    renderAll();
    const dialog = $("#fresh-dialog");
    if (dialog.open) dialog.close();
    announce("Fresh log. The session, meal and weigh-in log is empty.");
  }

  function bindActions() {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const action = button.dataset.action;
      if (action === "open-whoop") {
        whoopError = "";
        renderWhoopDialog();
        const dialog = $("#whoop-dialog");
        if (!dialog.open) dialog.showModal();
      } else if (action === "close-dialog") {
        const dialog = button.closest("dialog");
        if (dialog) dialog.close();
      } else if (action === "goto-log") {
        goToLog("tab-sessions");
      } else if (action === "goto-meals") {
        goToLog("tab-meals", "#m-name");
      } else if (action === "goto-weighins") {
        goToLog("tab-weighins", "#w-weight");
      } else if (action === "log-set") {
        goToLog("tab-sessions", "#s-exercise");
      } else if (action === "start-session") {
        startSession(button.dataset.name, button.dataset.date);
      } else if (action === "resume-adjust") {
        resumeAdjustments();
      } else if (action === "delete-session") {
        deleteEntry("session", button.dataset.id);
      } else if (action === "delete-meal") {
        deleteEntry("meal", button.dataset.id);
      } else if (action === "delete-weighin") {
        deleteEntry("weighin", button.dataset.id);
      } else if (action === "undo") {
        undoDelete();
      } else if (action === "export") {
        exportData();
      } else if (action === "import") {
        importMode = "auto";
        const input = $("#import-file");
        input.value = "";
        input.click();
      } else if (action === "import-whoop") {
        importMode = "whoop";
        const input = $("#import-file");
        input.value = "";
        input.click();
      } else if (action === "start-fresh") {
        const dialog = $("#fresh-dialog");
        if (!dialog.open) dialog.showModal();
      } else if (action === "confirm-fresh") {
        applyFresh();
      } else if (action === "sync-whoop") {
        syncWhoop();
      } else if (action === "disconnect-whoop") {
        whoopConfirmDisconnect = true;
        renderWhoopDialog();
      } else if (action === "cancel-disconnect") {
        whoopConfirmDisconnect = false;
        renderWhoopDialog();
      } else if (action === "confirm-disconnect") {
        disconnectWhoop();
      } else if (action === "clear-demo") {
        const dialog = $("#whoop-dialog");
        if (dialog.open) dialog.close();
        const fresh = $("#fresh-dialog");
        if (!fresh.open) fresh.showModal();
      } else if (action === "coach-propose") {
        requestCoachProposal();
      } else if (action === "open-quiz") {
        openQuiz();
      } else if (action === "coach-apply") {
        applyCoachProposal();
      } else if (action === "coach-discard") {
        discardCoachProposal();
      } else if (action === "coach-restore") {
        restoreCoachBlock(Number(button.dataset.index));
      } else if (action === "coach-summary") {
        requestCoachSummary();
      } else if (action === "coach-ics") {
        downloadCoachCalendar(button.dataset.index);
      } else if (action === "coach-calendar") {
        downloadCoachCalendar();
      }
    });

    $("#auto-adjust").addEventListener("change", (event) => {
      state.autoAdjust = event.target.checked;
      saveStore();
      renderAll();
      announce(state.autoAdjust ? "Adjustments on. The plan follows the weekly call." : "Adjustments paused. The plan holds at baseline.");
    });

    $("#import-file").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (file) importFile(file);
    });

    $$("dialog").forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
  }

  function handleQuery() {
    const params = new URLSearchParams(window.location.search);
    const whoop = params.get("whoop");
    if (!whoop) return;
    const message = params.get("message") || "";
    try {
      history.replaceState(null, "", window.location.pathname + window.location.hash);
    } catch (err) {
      /* file protocol can refuse history changes */
    }
    if (whoop === "connected") {
      announce("Whoop connected. Pulling recovery and workouts now.");
    } else {
      whoopError = message || "Whoop did not finish the handshake. Try Connect again.";
      announce(whoopError);
      renderWhoopDialog();
      const dialog = $("#whoop-dialog");
      if (!dialog.open) dialog.showModal();
    }
  }

  function startAutoSync() {
    const SYNC_EVERY = 10 * 60 * 1000;
    const syncQuietly = () => {
      if (!whoopServer.connected || whoopBusy || document.hidden) return;
      loadWhoopData(false, true).catch(() => {});
    };
    setInterval(syncQuietly, SYNC_EVERY);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || !whoopServer.connected || whoopBusy) return;
      const last = state.whoop.lastSync ? new Date(state.whoop.lastSync).getTime() : 0;
      if (!last || Date.now() - last > 5 * 60 * 1000) syncQuietly();
    });
  }

  function init() {
    bindTabs();
    bindForms();
    bindQuiz();
    bindActions();
    renderExerciseOptions();
    handleQuery();
    renderAll();
    startAutoSync();
    checkWhoop();
    checkCoach();
    if (!state.profile && !state.quizSeen) {
      state.quizSeen = true;
      saveStore();
      setTimeout(openQuiz, 450);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

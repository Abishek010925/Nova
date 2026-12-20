import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import type { Course, ExplainLevel } from "./course-types";
import { DEFAULT_LEVEL, countLessons } from "./course-types";
import { seedCourses } from "./seed-courses";

export type Role = "student" | "admin";

export type QuizAttempt = {
  questionId: string;
  correct: boolean;
  at: number;
  /** Selected option index; optional for attempts created by older Nova versions. */
  selectedIndex?: number;
};

export type Enrollment = {
  courseId: string;
  enrolledAt: number;
  completedLessons: string[];
  masteredConcepts: string[];
  lastLessonId?: string;
  lastActiveAt: number;
  attempts: QuizAttempt[];
};

type PersistedState = {
  /** The student's chosen explanation level (easy = Class 10, normal = undergrad, pro = graduate). */
  level?: ExplainLevel;
  courses: Course[];
  enrollments: Enrollment[];
};

function initialState(): PersistedState {
  return {
    courses: seedCourses,
    // New accounts start with a clean learning record instead of shared demo progress.
    enrollments: [],
  };
}

export type StoreUser = { id: string; name: string; email: string };

type StoreValue = {
  hydrated: boolean;
  user: StoreUser;
  role: Role;
  level: ExplainLevel;
  /** True once the student has picked a level themselves (otherwise the course default applies). */
  levelSet: boolean;
  setLevel: (level: ExplainLevel) => void;
  courses: Course[];
  addCourse: (course: Course) => void;
  deleteCourse: (courseId: string) => void;
  enrollments: Enrollment[];
  updateCourse: (courseId: string, update: (course: Course) => Course) => void;
  enroll: (courseId: string) => void;
  enrollmentFor: (courseId: string) => Enrollment | undefined;
  completeLesson: (courseId: string, lessonId: string, concepts: string[]) => void;
  touchLesson: (courseId: string, lessonId: string) => void;
  recordAttempt: (courseId: string, questionId: string, correct: boolean, selectedIndex: number) => void;
  progressFor: (courseId: string) => number;
  quizAverage: (courseId?: string) => number | null;
};

const StoreContext = createContext<StoreValue | null>(null);

export function AppStoreProvider({
  children,
  user,
  role,
}: {
  children: ReactNode;
  user: StoreUser;
  role: Role;
}) {
  const storageKey = `nova-state-v2:${user.id}`;
  const [state, setState] = useState<PersistedState>(() => initialState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      let localState: PersistedState | null = null;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as PersistedState;
          if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.enrollments)) {
            localState = {
              ...(parsed.level ? { level: parsed.level } : {}),
              courses: parsed.courses,
              enrollments: parsed.enrollments,
            };
            if (active) setState(localState);
          }
        }
      } catch {
        // Ignore corrupt local browser state and continue with the server copy.
      }

      try {
        const response = await fetch("/api/quiz-attempts", { credentials: "include" });
        if (response.ok) {
          const payload = (await response.json()) as {
            attempts?: Array<{ courseId: string; questionId: string; correct: boolean; at: number; selectedIndex: number }>;
          };
          if (active && Array.isArray(payload.attempts)) {
            setState((current) => {
              const base = localState ?? current;
              const enrollments = base.enrollments.map((item) => ({ ...item, attempts: [...item.attempts] }));
              for (const attempt of payload.attempts ?? []) {
                let enrollment = enrollments.find((item) => item.courseId === attempt.courseId);
                if (!enrollment) {
                  enrollment = {
                    courseId: attempt.courseId,
                    enrolledAt: attempt.at,
                    completedLessons: [],
                    masteredConcepts: [],
                    lastActiveAt: attempt.at,
                    attempts: [],
                  };
                  enrollments.push(enrollment);
                }
                const existing = enrollment.attempts.find((item) => item.questionId === attempt.questionId);
                if (!existing || attempt.at <= existing.at) {
                  enrollment.attempts = [
                    ...enrollment.attempts.filter((item) => item.questionId !== attempt.questionId),
                    { questionId: attempt.questionId, correct: attempt.correct, at: attempt.at, selectedIndex: attempt.selectedIndex },
                  ];
                }
              }
              return { ...base, enrollments };
            });
          }
        }
      } catch (error) {
        console.warn("[nova] Could not load server quiz attempts; using local progress.", error);
      } finally {
        if (active) setHydrated(true);
      }
    };
    void hydrate();
    return () => { active = false; };
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // storage full or unavailable
    }
  }, [state, hydrated, storageKey]);

  const setLevel = useCallback((level: ExplainLevel) => setState((s) => ({ ...s, level })), []);

  const addCourse = useCallback((course: Course) => {
    setState((s) => ({ ...s, courses: [course, ...s.courses.filter((c) => c.id !== course.id)] }));
  }, []);

  const deleteCourse = useCallback((courseId: string) => {
    setState((s) => ({
      ...s,
      courses: s.courses.filter((c) => c.id !== courseId),
      enrollments: s.enrollments.filter((e) => e.courseId !== courseId),
    }));
  }, []);

  const updateCourse = useCallback((courseId: string, update: (course: Course) => Course) => {
    setState((s) => ({
      ...s,
      courses: s.courses.map((c) => (c.id === courseId ? update(c) : c)),
    }));
  }, []);

  const enroll = useCallback((courseId: string) => {
    setState((s) => {
      if (s.enrollments.some((e) => e.courseId === courseId)) return s;
      return {
        ...s,
        enrollments: [
          ...s.enrollments,
          {
            courseId,
            enrolledAt: Date.now(),
            completedLessons: [],
            masteredConcepts: [],
            lastActiveAt: Date.now(),
            attempts: [],
          },
        ],
      };
    });
  }, []);

  const mutateEnrollment = useCallback(
    (courseId: string, update: (e: Enrollment) => Enrollment) => {
      setState((s) => {
        const exists = s.enrollments.some((e) => e.courseId === courseId);
        const base: Enrollment = {
          courseId,
          enrolledAt: Date.now(),
          completedLessons: [],
          masteredConcepts: [],
          lastActiveAt: Date.now(),
          attempts: [],
        };
        const list = exists ? s.enrollments : [...s.enrollments, base];
        return {
          ...s,
          enrollments: list.map((e) => (e.courseId === courseId ? update(e) : e)),
        };
      });
    },
    [],
  );

  const value = useMemo<StoreValue>(() => {
    const enrollmentFor = (courseId: string) =>
      state.enrollments.find((e) => e.courseId === courseId);

    const progressFor = (courseId: string) => {
      const course = state.courses.find((c) => c.id === courseId);
      const enrollment = enrollmentFor(courseId);
      if (!course || !enrollment) return 0;
      const total = countLessons(course);
      if (total === 0) return 0;
      return Math.round((enrollment.completedLessons.length / total) * 100);
    };

    const quizAverage = (courseId?: string) => {
      const attempts = courseId
        ? (enrollmentFor(courseId)?.attempts ?? [])
        : state.enrollments.flatMap((e) => e.attempts);
      if (attempts.length === 0) return null;
      const correct = attempts.filter((a) => a.correct).length;
      return Math.round((correct / attempts.length) * 100);
    };

    return {
      hydrated,
      user,
      role,
      level: state.level ?? DEFAULT_LEVEL,
      levelSet: !!state.level,
      setLevel,
      addCourse,
      deleteCourse,
      courses: state.courses,
      enrollments: state.enrollments,
      updateCourse,
      enroll,
      enrollmentFor,
      progressFor,
      quizAverage,
      touchLesson: (courseId, lessonId) =>
        mutateEnrollment(courseId, (e) => ({
          ...e,
          lastLessonId: lessonId,
          lastActiveAt: Date.now(),
        })),
      completeLesson: (courseId, lessonId, concepts) =>
        mutateEnrollment(courseId, (e) => ({
          ...e,
          lastLessonId: lessonId,
          lastActiveAt: Date.now(),
          completedLessons: e.completedLessons.includes(lessonId)
            ? e.completedLessons
            : [...e.completedLessons, lessonId],
          masteredConcepts: Array.from(new Set([...e.masteredConcepts, ...concepts])),
        })),
      recordAttempt: (courseId, questionId, correct, selectedIndex) => {
        const at = Date.now();
        mutateEnrollment(courseId, (e) => {
          const existing = e.attempts.find((attempt) => attempt.questionId === questionId);
          if (existing) return e;
          return {
            ...e,
            lastActiveAt: at,
            attempts: [...e.attempts, { questionId, correct, at, selectedIndex }],
          };
        });
        void fetch("/api/quiz-attempts", {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ courseId, questionId, correct, selectedIndex, at }),
        }).then((response) => {
          if (!response.ok) throw new Error(`Quiz attempt save failed (${response.status})`);
        }).catch((error: unknown) => {
          console.error("[nova] Quiz attempt could not be saved to PostgreSQL:", error);
        });
      },
    };
  }, [state, hydrated, user, role, setLevel, addCourse, deleteCourse, updateCourse, enroll, mutateEnrollment]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppStoreProvider");
  return ctx;
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";
import Brand from "../components/Brand";
import SkillRow from "../components/SkillRow";
import Section from "../components/Section";
import Fold from "../components/Fold";
import { DONE, groupByPart, levelFor, stageSummary } from "../../lib/skills";
import {
  levelName,
  nextLessonDate,
  toDateKey,
  fromDateKey,
  shortDate,
  longDate,
} from "../../lib/display";

type StudentOption = {
  id: string;
  name: string;
  programme: string;
  day: string;
  time: string;
  level: string;
  location: string;
  level_started_on?: string | null;
};

type AttendanceRecord = {
  date: string;
  status: string;
};

type CreditRecord = {
  id: string;
  issued_date: string;
  expires_date: string;
  status: string;
  used_date: string | null;
};

type TickRecord = {
  skill_id: string;
  achieved_on: string;
  stage?: number | null;
};

type NoteRecord = {
  date: string;
  note: string;
};

type StudentData = {
  attendance?: AttendanceRecord[];
  credits?: CreditRecord[];
  ticks?: TickRecord[];
  notes?: NoteRecord[];
};

function creditDisplayStatus(credit: CreditRecord): "available" | "used" | "expired" {
  if (credit.status === "used") return "used";
  if (credit.expires_date < toDateKey(new Date())) return "expired";
  return "available";
}

function monthYear(dateKey: string): string {
  return fromDateKey(dateKey).toLocaleDateString("en-SG", { month: "short", year: "numeric" });
}

function firstName(name: string): string {
  return name.split(" ")[0];
}

const RECENT_LESSONS = 6;

export default function ParentPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  // The coach can open this page too, to see exactly what a parent sees,
  // for any child, without logging out of the coach account.
  const [isCoach, setIsCoach] = useState(false);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentData, setStudentData] = useState<Record<string, StudentData>>({});
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [showAllLessons, setShowAllLessons] = useState(false);
  const [showPastCredits, setShowPastCredits] = useState(false);
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const [openLesson, setOpenLesson] = useState<string | null>(null);
  // Sections start folded so parents see every header and its summary first.
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const toggleSection = (key: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      setIsCoach(data.user.email === OWNER_EMAIL);
      setUserEmail(data.user.email ?? null);
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user) {
          router.replace("/login");
          return;
        }
        setIsCoach(session.user.email === OWNER_EMAIL);
        setUserEmail(session.user.email ?? null);
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!userEmail) return;

    const load = async (): Promise<{ data: StudentOption[] | null; error: unknown }> => {
      const result = await supabase
        .from("students")
        .select("id, name, programme, day, time, level, location, level_started_on")
        .match(isCoach ? {} : { email: userEmail })
        .order("name");
      if (!result.error) return result;
      // Database without level_started_on yet.
      return await supabase
          .from("students")
          .select("id, name, programme, day, time, level, location")
          .match(isCoach ? {} : { email: userEmail })
          .order("name");
    };
    load().then(({ data, error }) => {
        if (error) {
          console.error("Failed to load students:", error);
          return;
        }
        setStudents(data ?? []);
        if (data && data.length > 0) {
          // The coach's "View as parent" link can pick a child with ?child=<id>.
          const wanted = new URLSearchParams(window.location.search).get("child");
          setSelectedChildId((prev) =>
            prev && data.some((s) => s.id === prev)
              ? prev
              : wanted && data.some((s) => s.id === wanted)
                ? wanted
                : data[0].id
          );
        }
      });
  }, [userEmail, isCoach]);

  useEffect(() => {
    students.forEach((student) => {
      supabase
        .from("attendance")
        .select("date, status")
        .eq("student_id", student.id)
        .order("date", { ascending: false })
        .then(({ data, error }) => {
          if (error) {
            console.error("Failed to load attendance history:", error);
            return;
          }
          setStudentData((prev) => ({
            ...prev,
            [student.id]: { ...prev[student.id], attendance: data ?? [] },
          }));
        });

      const loadTicks = async (): Promise<TickRecord[]> => {
        const withStage = await supabase
          .from("skill_ticks")
          .select("skill_id, achieved_on, stage")
          .eq("student_id", student.id);
        if (!withStage.error) return withStage.data ?? [];
        // Database without the stage column yet: every saved skill counts as done.
        const plain = await supabase
          .from("skill_ticks")
          .select("skill_id, achieved_on")
          .eq("student_id", student.id);
        if (plain.error) console.error("Failed to load skills:", plain.error);
        return plain.data ?? [];
      };
      loadTicks().then((ticks) =>
        setStudentData((prev) => ({
          ...prev,
          [student.id]: { ...prev[student.id], ticks },
        }))
      );

      supabase
        .from("lesson_notes")
        .select("date, note")
        .eq("student_id", student.id)
        .order("date", { ascending: false })
        .then(({ data, error }) => {
          if (error) console.error("Failed to load notes:", error);
          setStudentData((prev) => ({
            ...prev,
            [student.id]: { ...prev[student.id], notes: data ?? [] },
          }));
        });

      supabase
        .from("credits")
        .select("id, issued_date, expires_date, status, used_date")
        .eq("student_id", student.id)
        .order("issued_date", { ascending: false })
        .then(({ data, error }) => {
          if (error) {
            console.error("Failed to load credits:", error);
            return;
          }
          setStudentData((prev) => ({
            ...prev,
            [student.id]: { ...prev[student.id], credits: data ?? [] },
          }));
        });
    });
  }, [students]);

  const logOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (!authChecked) {
    return (
      <div className="stage">
        <div className="phone">
          <div className="phone-body">
            <p className="muted">Loading…</p>
          </div>
        </div>
      </div>
    );
  }

  const child = students.find((s) => s.id === selectedChildId) ?? null;
  const data = child ? studentData[child.id] : undefined;
  const attendance = data?.attendance ?? [];
  const credits = data?.credits ?? [];
  const loaded = data?.attendance !== undefined && data?.credits !== undefined;

  const lessonsAttended = attendance.filter((a) => a.status === "present").length;
  const missed = attendance.length - lessonsAttended;
  // Lessons are only counted from when the coach started using this app.
  const firstLogged = attendance.length ? attendance[attendance.length - 1].date : null;
  const availableCredits = credits
    .filter((c) => creditDisplayStatus(c) === "available")
    .sort((a, b) => a.expires_date.localeCompare(b.expires_date));
  const pastCredits = credits.filter((c) => creditDisplayStatus(c) !== "available");
  const visibleLessons = showAllLessons ? attendance : attendance.slice(0, RECENT_LESSONS);
  const nextLesson = child ? nextLessonDate(child.day) : null;

  const level = child ? levelFor(child.level) : undefined;
  const tickById = new Map((data?.ticks ?? []).map((t) => [t.skill_id, t]));
  const stageOf = (skillId: string) => {
    const t = tickById.get(skillId);
    return t ? (t.stage ?? DONE) : 0;
  };
  const skillsDone = level ? level.skills.filter((sk) => stageOf(sk.id) === DONE).length : 0;
  const skillsUnderway = level
    ? level.skills.filter((sk) => stageOf(sk.id) > 0 && stageOf(sk.id) < DONE).length
    : 0;
  // The bar fills a little for every step, not just finished skills.
  const progress = level
    ? level.skills.reduce((sum, sk) => sum + stageOf(sk.id), 0) / (level.skills.length * DONE)
    : 0;
  const nextIds = new Set(
    level ? level.skills.filter((sk) => stageOf(sk.id) === 0).slice(0, 2).map((sk) => sk.id) : []
  );
  const noteByDate = new Map((data?.notes ?? []).filter((n) => n.note).map((n) => [n.date, n.note]));
  const lastNote = (data?.notes ?? []).find((n) => n.note);
  const skillsLearnedOn = (date: string) =>
    level
      ? level.skills.filter((sk) =>
          tickById.get(sk.id)?.achieved_on === date
        )
      : [];
  const skillToggle = (key: string) => (open: boolean) =>
    setOpenSkill((prev) => (open ? key : prev === key ? null : prev));
  const lastPresent = attendance.find((a) => a.status === "present");
  const lastLessonDate = lastNote?.date ?? lastPresent?.date;
  const learnedLastLesson =
    level && lastLessonDate
      ? level.skills.filter((sk) =>
          tickById.get(sk.id)?.achieved_on === lastLessonDate
        )
      : [];

  return (
    <div className="stage">
      <div className="phone">
        {isCoach && (
          <div className="preview-bar">
            <span>Parent view: this is what parents see</span>
            <Link href="/" className="preview-back">‹ Back to coach</Link>
          </div>
        )}
        <div className="phone-header">
          <Brand />
          {!isCoach && (
            <button className="btn btn-outline btn-sm header-action" onClick={logOut}>
              Log out
            </button>
          )}
        </div>
        <div className="phone-body">
          <h1 className="page-title">
            {child && (students.length === 1 || isCoach)
              ? `${firstName(child.name)}'s swimming`
              : "Your swimmers"}
          </h1>
          {students.length === 0 ? (
            <div className="card">
              <p className="muted">
                We couldn&apos;t find a swimmer linked to {userEmail}. Please
                message your coach so they can link your account.
              </p>
            </div>
          ) : (
            <>
              {students.length > 1 && (
                <div className="child-tabs">
                  {students.map((student) => (
                    <button
                      key={student.id}
                      className={`child-tab${
                        student.id === selectedChildId ? " active" : ""
                      }`}
                      onClick={() => {
                        setSelectedChildId(student.id);
                        setShowAllLessons(false);
                        setShowPastCredits(false);
                      }}
                    >
                      <div className="cname">{firstName(student.name)}</div>
                      <div className="clevel">{levelName(student.level)}</div>
                    </button>
                  ))}
                </div>
              )}

              {child && (
                <>
                  <div className="hero-card">
                    <div className="hero-top">
                      <div className="hero-next" style={{ marginTop: 0 }}>
                        {levelName(child.level)}
                      </div>
                      {level && (
                        <span className="hero-level">
                          {skillsDone} of {level.skills.length} skills
                        </span>
                      )}
                    </div>
                    {level && (
                      <div className="progress-track" aria-hidden="true">
                        <div
                          className="progress-fill"
                          style={{ width: `${progress * 100}%` }}
                        />
                      </div>
                    )}
                    <div className="hero-foot">
                      <span>
                        {loaded ? lessonsAttended : "–"}{" "}
                        {lessonsAttended === 1 ? "lesson" : "lessons"}
                        {firstLogged ? ` since ${monthYear(firstLogged)}` : " attended"}
                      </span>
                      {level && loaded && skillsDone === level.skills.length && (
                        <span>Ready for the next level</span>
                      )}
                    </div>
                    <svg
                      className="hero-wave"
                      viewBox="0 0 360 36"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M0 16 C 30 2, 60 2, 90 16 S 150 30, 180 16 S 240 2, 270 16 S 330 30, 360 16 L 360 36 L 0 36 Z"
                        fill="#33B3BE"
                      />
                    </svg>
                  </div>

                  {lastLessonDate && (
                    <Section
                      title="Last lesson"
                      summary={`${shortDate(fromDateKey(lastLessonDate))}${
                        learnedLastLesson.length
                          ? ` · ${learnedLastLesson.length} ${learnedLastLesson.length === 1 ? "skill" : "skills"} moved forward`
                          : lastNote && lastNote.date === lastLessonDate
                            ? " · note from the coach"
                            : ""
                      }`}
                      open={openSections.has("last")}
                      onToggle={() => toggleSection("last")}
                    >
                      {lastNote && lastNote.date === lastLessonDate && (
                        <p className="note-text">{lastNote.note}</p>
                      )}
                      {learnedLastLesson.length > 0 && (
                        <div style={{ marginTop: "8px" }}>
                          {learnedLastLesson.map((sk) => (
                            <SkillRow
                              key={sk.id}
                              skill={sk}
                              stage={stageOf(sk.id)}
                              fresh
                              open={openSkill === `last:${sk.id}`}
                              onOpen={skillToggle(`last:${sk.id}`)}
                            />
                          ))}
                        </div>
                      )}
                      {!lastNote && learnedLastLesson.length === 0 && (
                        <p className="muted">
                          {firstName(child.name)} swam with the coach. Notes from
                          lessons will show here.
                        </p>
                      )}
                    </Section>
                  )}

                  {level && (
                    <Section
                      title={`${levelName(child.level)} skills`}
                      summary={`${skillsDone} done · ${skillsUnderway} under way · ${level.skills.length - skillsDone - skillsUnderway} to go`}
                      open={openSections.has("skills")}
                      onToggle={() => toggleSection("skills")}
                    >
                      <p className="hint">Tap a skill to watch it. The bars fill as your child goes from doing it with help, to on their own, to 3 times in a row, to the test standard.</p>
                      {groupByPart(level.skills).map((g) => (
                        <Fold key={g.part} title={g.part} summary={stageSummary(g.skills, stageOf)}>
                          {g.skills.map((sk) => (
                            <SkillRow
                              key={sk.id}
                              skill={sk}
                              stage={stageOf(sk.id)}
                              upNext={nextIds.has(sk.id)}
                              open={openSkill === `level:${sk.id}`}
                              onOpen={skillToggle(`level:${sk.id}`)}
                            />
                          ))}
                        </Fold>
                      ))}
                    </Section>
                  )}

                  <div className="notice-card" style={{ marginTop: "14px" }}>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--sun-ink)" }}>
                      Next lesson
                    </span>
                    <strong style={{ fontFamily: "var(--font-display)", fontSize: "19px", fontWeight: 600 }}>
                      {nextLesson ? longDate(nextLesson) : child.day}
                    </strong>
                    <span>
                      {child.time} at {child.location}
                    </span>
                  </div>

                  {availableCredits.length > 0 && (
                    <div className="notice-card">
                      <strong>
                        {firstName(child.name)} has {availableCredits.length} make-up{" "}
                        {availableCredits.length === 1 ? "class" : "classes"} to use.
                      </strong>
                      <span>
                        Message your coach to book one before{" "}
                        {shortDate(fromDateKey(availableCredits[0].expires_date))}.
                      </span>
                    </div>
                  )}

                  <Section
                    title="Recent lessons"
                    summary={
                      !loaded
                        ? "Loading…"
                        : `${lessonsAttended} swam${missed ? ` · ${missed} missed` : ""}`
                    }
                    open={openSections.has("lessons")}
                    onToggle={() => toggleSection("lessons")}
                  >
                    {!loaded ? (
                      <p className="muted">Loading…</p>
                    ) : attendance.length === 0 ? (
                      <p className="muted">No lessons recorded yet.</p>
                    ) : (
                      <>
                        <p className="hint">Tap a lesson to see what was learned.</p>
                        {visibleLessons.map((record) => {
                          const isOpen = openLesson === record.date;
                          const learned = skillsLearnedOn(record.date);
                          const note = noteByDate.get(record.date);
                          const swam = record.status === "present";
                          return (
                            <div key={record.date} className={`lesson-row${isOpen ? " open" : ""}`}>
                              <button
                                className="lesson-btn"
                                onClick={() => setOpenLesson(isOpen ? null : record.date)}
                                aria-expanded={isOpen}
                              >
                                <span>{shortDate(fromDateKey(record.date))}</span>
                                <span className="right">
                                  {learned.length > 0 && (
                                    <span className="pill pill-sun">
                                      {learned.length} progressed
                                    </span>
                                  )}
                                  <span className={swam ? "pill pill-green" : "pill pill-slate"}>
                                    {swam ? "Swam" : "Missed"}
                                  </span>
                                  <span className="chev" aria-hidden="true">›</span>
                                </span>
                              </button>
                              {isOpen && (
                                <div className="lesson-detail">
                                  {note && <p className="note-text">{note}</p>}
                                  {learned.map((sk) => (
                                    <SkillRow
                                      key={sk.id}
                                      skill={sk}
                                      stage={stageOf(sk.id)}
                                      fresh
                                      open={openSkill === `lesson:${record.date}:${sk.id}`}
                                      onOpen={skillToggle(`lesson:${record.date}:${sk.id}`)}
                                    />
                                  ))}
                                  {!note && learned.length === 0 && (
                                    <p className="muted">
                                      {swam
                                        ? "No notes or new skills were recorded for this lesson."
                                        : `${firstName(child.name)} missed this lesson.`}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                        {attendance.length > RECENT_LESSONS && (
                          <button
                            className="text-button"
                            onClick={() => setShowAllLessons((v) => !v)}
                          >
                            {showAllLessons
                              ? "Show fewer"
                              : `Show all ${attendance.length} lessons`}
                          </button>
                        )}
                      </>
                    )}
                  </Section>

                  <Section
                    title="Make-up classes"
                    summary={
                      availableCredits.length
                        ? `${availableCredits.length} to use`
                        : "None to use right now"
                    }
                    open={openSections.has("makeups")}
                    onToggle={() => toggleSection("makeups")}
                  >
                    {availableCredits.length === 0 ? (
                      <p className="muted">
                        If {firstName(child.name)} misses a lesson and you let
                        your coach know, you get a make-up class (up to one a
                        month, valid for two months).
                      </p>
                    ) : (
                      availableCredits.map((credit) => (
                        <div className="list-line" key={credit.id}>
                          <span>
                            Use by {shortDate(fromDateKey(credit.expires_date))}
                          </span>
                          <span className="pill pill-green">Available</span>
                        </div>
                      ))
                    )}
                    {pastCredits.length > 0 && (
                      <>
                        <button
                          className="text-button"
                          onClick={() => setShowPastCredits((v) => !v)}
                        >
                          {showPastCredits
                            ? "Hide past make-ups"
                            : `Past make-ups (${pastCredits.length})`}
                        </button>
                        {showPastCredits &&
                          pastCredits.map((credit) => {
                            const status = creditDisplayStatus(credit);
                            return (
                              <div className="list-line" key={credit.id}>
                                <span className="muted">
                                  From {shortDate(fromDateKey(credit.issued_date))}
                                </span>
                                <span
                                  className={
                                    status === "expired"
                                      ? "pill pill-amber"
                                      : "pill pill-slate"
                                  }
                                >
                                  {status === "expired" ? "Expired" : "Used"}
                                </span>
                              </div>
                            );
                          })}
                      </>
                    )}
                  </Section>
                </>
              )}
            </>
          )}

          <div className="page-footer">
            <a href="/account">Change password</a>
          </div>
        </div>
      </div>
    </div>
  );
}

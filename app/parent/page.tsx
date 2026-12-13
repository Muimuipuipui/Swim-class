"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { isOwnerEmail } from "../../lib/auth";
import Brand from "../components/Brand";
import SkillRow from "../components/SkillRow";
import Section from "../components/Section";
import Fold from "../components/Fold";
import ParentSkillTree from "../components/ParentSkillTree";
import { DONE, changeOnDate, groupByPart, levelFor, stageSummary, type SkillEvent } from "../../lib/skills";
import {
  levelName,
  nextLessonDate,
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
  email?: string | null;
};

type AttendanceRecord = {
  date: string;
  status: string;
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
  ticks?: TickRecord[];
  notes?: NoteRecord[];
  history?: SkillEvent[];
};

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
  // The coach can pick one parent's login to see exactly what that parent sees.
  const [asParent, setAsParent] = useState("");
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
      setIsCoach(isOwnerEmail(data.user.email));
      setUserEmail(data.user.email ?? null);
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user) {
          router.replace("/login");
          return;
        }
        setIsCoach(isOwnerEmail(session.user.email));
        setUserEmail(session.user.email ?? null);
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!userEmail) return;

    const load = async (): Promise<{ data: StudentOption[] | null; error: unknown }> => {
      // Kids this login is an extra parent of (mum and dad each with a login). The table may
      // not exist yet on an older database, so an error just means "none".
      const extra = isCoach
        ? []
        : ((await supabase.from("student_parents").select("student_id").eq("email", userEmail.trim().toLowerCase())).data ?? [])
            .map((r: { student_id: string }) => r.student_id)
            .filter((id: string) => /^[\w-]+$/.test(id));
      // Case-insensitive, so a parent still sees their children if the stored email
      // and the login email differ only by case. % and _ are escaped so they stay literal.
      const escaped = userEmail.replace(/[%_\\]/g, (ch) => `\\${ch}`);
      const ownChildren = <Q extends { ilike: (column: string, pattern: string) => Q; or: (filters: string) => Q }>(query: Q) =>
        extra.length
          ? query.or(`email.ilike.${JSON.stringify(escaped)},id.in.(${extra.join(",")})`)
          : query.ilike("email", escaped);
      const withLevel = supabase
        .from("students")
        .select("id, name, programme, day, time, level, location, level_started_on, email")
        .order("name");
      const result = await (isCoach ? withLevel : ownChildren(withLevel));
      if (!result.error) return result;
      // Database without level_started_on yet.
      const basic = supabase
        .from("students")
        .select("id, name, programme, day, time, level, location")
        .order("name");
      return await (isCoach ? basic : ownChildren(basic));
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
    if (students.length === 0) return;
    let cancelled = false;
    const ids = students.map((student) => student.id);

    const load = async () => {
      const [attendanceRes, notesRes, ticksWithStage, historyRes] = await Promise.all([
        supabase
          .from("attendance")
          .select("student_id, date, status")
          .in("student_id", ids)
          .order("date", { ascending: false }),
        supabase
          .from("lesson_notes")
          .select("student_id, date, note")
          .in("student_id", ids)
          .order("date", { ascending: false }),
        supabase
          .from("skill_ticks")
          .select("student_id, skill_id, achieved_on, stage")
          .in("student_id", ids),
        supabase
          .from("skill_history")
          .select("student_id, skill_id, on_date, stage")
          .in("student_id", ids)
          .order("on_date"),
      ]);

      let tickRows: Array<TickRecord & { student_id: string }> = [];
      if (!ticksWithStage.error) {
        tickRows = ticksWithStage.data ?? [];
      } else {
        // Database without the stage column yet: every saved skill counts as done.
        const plain = await supabase
          .from("skill_ticks")
          .select("student_id, skill_id, achieved_on")
          .in("student_id", ids);
        if (plain.error) console.error("Failed to load skills:", plain.error);
        tickRows = plain.data ?? [];
      }

      if (cancelled) return;
      if (attendanceRes.error) console.error("Failed to load attendance history:", attendanceRes.error);
      if (notesRes.error) console.error("Failed to load notes:", notesRes.error);
      if (historyRes.error) console.error("Failed to load skill history:", historyRes.error);

      const next: Record<string, StudentData> = {};
      for (const id of ids) {
        next[id] = {
          attendance: [],
          ticks: [],
          notes: [],
        };
      }
      if (!attendanceRes.error) {
        for (const row of attendanceRes.data ?? []) {
          next[row.student_id]?.attendance?.push({ date: row.date, status: row.status });
        }
      }
      if (!notesRes.error) {
        for (const row of notesRes.data ?? []) {
          next[row.student_id]?.notes?.push({ date: row.date, note: row.note });
        }
      }
        for (const row of tickRows) {
          next[row.student_id]?.ticks?.push({
            skill_id: row.skill_id,
            achieved_on: row.achieved_on,
            stage: row.stage,
          });
        }
      if (!historyRes.error) {
        for (const row of historyRes.data ?? []) {
          (next[row.student_id].history ??= []).push({
            skillId: row.skill_id,
            date: row.on_date,
            stage: row.stage,
          });
        }
        for (const id of ids) next[id].history ??= [];
      }
      setStudentData(next);
    };

    load();
    return () => {
      cancelled = true;
    };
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

  // Every swimmer, A to Z, for the coach's "Seeing the app as" picker. Picking one shows
  // that swimmer's family: brothers and sisters on the same parent login, or just them.
  const emailOf = (s: { email?: string | null }) => (s.email ?? "").trim().toLowerCase();
  const swimmerOptions = [...students]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((s) => {
      const email = emailOf(s);
      const siblings = email ? students.filter((o) => o.id !== s.id && emailOf(o) === email).map((o) => o.name) : [];
      const extra = !email ? "no parent login yet" : siblings.length ? `with ${siblings.join(", ")}` : "";
      return { id: s.id, label: extra ? `${s.name} (${extra})` : s.name };
    });
  const picked = students.find((s) => s.id === asParent);
  // The swimmers on screen: all of them, or only the picked swimmer's family.
  const shown =
    isCoach && picked
      ? emailOf(picked)
        ? students.filter((s) => emailOf(s) === emailOf(picked))
        : [picked]
      : students;
  const child = shown.find((s) => s.id === selectedChildId) ?? shown[0] ?? null;
  const data = child ? studentData[child.id] : undefined;
  const attendance = data?.attendance ?? [];
  const loaded = data?.attendance !== undefined;

  const lessonsAttended = attendance.filter((a) => a.status === "present").length;
  const missed = attendance.length - lessonsAttended;
  // Lessons are only counted from when the coach started using this app.
  const firstLogged = attendance.length ? attendance[attendance.length - 1].date : null;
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
  const historyEvents = data?.history ?? [];
  const hasHistory = data?.history !== undefined && historyEvents.length > 0;
  const lessonChanges = (date: string) =>
    level
      ? level.skills.flatMap((sk) => {
          const change = changeOnDate(historyEvents, sk.id, date);
          return change && change.from !== change.to ? [{ skill: sk, change }] : [];
        })
      : [];
  const changeSummary = (date: string) => {
    if (!hasHistory) {
      const count = skillsLearnedOn(date).length;
      return count ? `${count} progressed` : "";
    }
    const changes = lessonChanges(date);
    const up = changes.filter((c) => c.change.to > c.change.from).length;
    const down = changes.filter((c) => c.change.to < c.change.from).length;
    return [up ? `${up} moved up` : "", down ? `${down} went back` : ""].filter(Boolean).join(" · ");
  };
  const skillToggle = (key: string) => (open: boolean) =>
    setOpenSkill((prev) => (open ? key : prev === key ? null : prev));
  // A lesson is a day with an attendance mark. A note on an unmarked day is not one.
  const lastLessonDate = attendance[0]?.date ?? null;
  const learnedLastLesson =
    level && lastLessonDate ? skillsLearnedOn(lastLessonDate) : [];
  const lastChanges = lastLessonDate && hasHistory ? lessonChanges(lastLessonDate) : [];

  return (
    <div className="stage">
      <div className="phone">
        {isCoach && (
          <div className="preview-bar">
            <div className="preview-top">
              <Link href="/" className="preview-back">‹ Back to coach</Link>
              <span className="preview-badge">👀 Parent view</span>
            </div>
            <label className="preview-pick">
              <span>Seeing the app as</span>
              <select
                aria-label="See the site as this parent"
                value={asParent}
                onChange={(e) => {
                  setAsParent(e.target.value);
                  setSelectedChildId(e.target.value || null);
                  setShowAllLessons(false);
                }}
              >
                <option value="">All swimmers</option>
                {swimmerOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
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
            {child && (shown.length === 1 || (isCoach && !asParent))
              ? `${child.name}'s swimming`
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
              {shown.length > 1 && (
                <div
                    className="child-tabs"
                    onWheel={(e) => {
                      // Mouse wheels scroll up and down; turn that into sideways scrolling here.
                      const row = e.currentTarget;
                      if (row.scrollWidth > row.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                        row.scrollLeft += e.deltaY;
                      }
                    }}
                  >
                  {shown.map((student) => (
                    <button
                      key={student.id}
                      className={`child-tab${
                        student.id === selectedChildId ? " active" : ""
                      }`}
                      onClick={() => {
                        setSelectedChildId(student.id);
                        setShowAllLessons(false);
                      }}
                    >
                      <div className="cname">{student.name}</div>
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
                        changeSummary(lastLessonDate)
                          ? ` · ${changeSummary(lastLessonDate)}`
                          : hasHistory
                            ? " · stayed the same"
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
                      {hasHistory ? (
                        <div style={{ marginTop: "8px" }}>
                          {lastChanges.map(({ skill, change }) => (
                            <SkillRow
                              key={skill.id}
                              skill={skill}
                              stage={change.to}
                              change={change}
                              open={openSkill === `last:${skill.id}`}
                              onOpen={skillToggle(`last:${skill.id}`)}
                            />
                          ))}
                          <p className="hint">
                            {lastChanges.length
                              ? "Other skills stayed the same."
                              : "No skills changed this lesson. They stayed where they were."}
                          </p>
                        </div>
                      ) : learnedLastLesson.length > 0 && (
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
                      {!lastNote && !hasHistory && learnedLastLesson.length === 0 && (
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

                  <ParentSkillTree
                    key={child.id}
                    childId={child.id}
                    childName={child.name}
                    levelCode={child.level}
                    stageOf={stageOf}
                    achievedOn={(id) => {
                      const t = tickById.get(id);
                      return t && (t.stage ?? DONE) >= DONE ? t.achieved_on : undefined;
                    }}
                    levelStartedOn={child.level_started_on}
                    attendance={attendance}
                    ready={loaded}
                    isCoach={isCoach}
                  />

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
                        <p className="hint">Tap a lesson to see what changed.</p>
                        {visibleLessons.map((record) => {
                          const isOpen = openLesson === record.date;
                          const learned = hasHistory ? lessonChanges(record.date) : skillsLearnedOn(record.date).map((sk) => sk);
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
                                  {changeSummary(record.date) && (
                                    <span className="pill pill-sun">
                                      {changeSummary(record.date)}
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
                                  {hasHistory
                                    ? lessonChanges(record.date).map(({ skill, change }) => (
                                        <SkillRow
                                          key={skill.id}
                                          skill={skill}
                                          stage={change.to}
                                          change={change}
                                          open={openSkill === `lesson:${record.date}:${skill.id}`}
                                          onOpen={skillToggle(`lesson:${record.date}:${skill.id}`)}
                                        />
                                      ))
                                    : skillsLearnedOn(record.date).map((sk) => (
                                        <SkillRow
                                          key={sk.id}
                                          skill={sk}
                                          stage={stageOf(sk.id)}
                                          fresh
                                          open={openSkill === `lesson:${record.date}:${sk.id}`}
                                          onOpen={skillToggle(`lesson:${record.date}:${sk.id}`)}
                                        />
                                      ))}
                                  {hasHistory && swam && (
                                    <p className="hint">
                                      {lessonChanges(record.date).length
                                        ? "Other skills stayed the same."
                                        : "No skills changed this lesson. They stayed where they were."}
                                    </p>
                                  )}
                                  {!note && !hasHistory && learned.length === 0 && (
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

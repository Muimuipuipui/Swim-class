"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";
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

type StudentData = {
  attendance?: AttendanceRecord[];
  credits?: CreditRecord[];
};

function creditDisplayStatus(credit: CreditRecord): "available" | "used" | "expired" {
  if (credit.status === "used") return "used";
  if (credit.expires_date < toDateKey(new Date())) return "expired";
  return "available";
}

function firstName(name: string): string {
  return name.split(" ")[0];
}

const RECENT_LESSONS = 6;

export default function ParentPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentData, setStudentData] = useState<Record<string, StudentData>>({});
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [showAllLessons, setShowAllLessons] = useState(false);
  const [showPastCredits, setShowPastCredits] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.replace("/login");
        return;
      }
      if (data.user.email === OWNER_EMAIL) {
        router.replace("/");
        return;
      }
      setUserEmail(data.user.email ?? null);
      setAuthChecked(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session?.user) {
          router.replace("/login");
          return;
        }
        if (session.user.email === OWNER_EMAIL) {
          router.replace("/");
          return;
        }
        setUserEmail(session.user.email ?? null);
        setAuthChecked(true);
      }
    );

    return () => subscription.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (!userEmail) return;

    supabase
      .from("students")
      .select("id, name, programme, day, time, level, location")
      .eq("email", userEmail)
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load students:", error);
          return;
        }
        setStudents(data ?? []);
        if (data && data.length > 0) {
          setSelectedChildId((prev) =>
            prev && data.some((s) => s.id === prev) ? prev : data[0].id
          );
        }
      });
  }, [userEmail]);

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
  const availableCredits = credits
    .filter((c) => creditDisplayStatus(c) === "available")
    .sort((a, b) => a.expires_date.localeCompare(b.expires_date));
  const pastCredits = credits.filter((c) => creditDisplayStatus(c) !== "available");
  const visibleLessons = showAllLessons ? attendance : attendance.slice(0, RECENT_LESSONS);
  const nextLesson = child ? nextLessonDate(child.day) : null;

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <div className="brand-kicker">Swim Sparks</div>
            <h2>
              {child && students.length === 1
                ? `${firstName(child.name)}'s swimming`
                : "Your swimmers"}
            </h2>
          </div>
          <button className="btn btn-outline btn-sm header-action" onClick={logOut}>
            Log out
          </button>
        </div>
        <div className="phone-body">
          {students.length === 0 ? (
            <div className="card">
              <p>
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
                      <div className="hero-name">{child.name}</div>
                      <span className="hero-level">{levelName(child.level)}</span>
                    </div>
                    <div className="hero-lanes" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="hero-label">Next lesson</div>
                    <div className="hero-next">
                      {nextLesson ? longDate(nextLesson) : child.day}
                    </div>
                    <div className="hero-meta">
                      {child.time} · {child.location}
                    </div>
                  </div>

                  <div className="stat-row">
                    <div className="stat">
                      <div className="stat-num">{loaded ? lessonsAttended : "–"}</div>
                      <div className="stat-label">Lessons attended</div>
                    </div>
                    <div className={`stat${availableCredits.length > 0 ? " stat-highlight" : ""}`}>
                      <div className="stat-num">
                        {loaded ? availableCredits.length : "–"}
                      </div>
                      <div className="stat-label">
                        Make-up {availableCredits.length === 1 ? "credit" : "credits"}
                      </div>
                    </div>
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

                  <div className="card">
                    <div className="section-title">Recent lessons</div>
                    {!loaded ? (
                      <p className="muted">Loading…</p>
                    ) : attendance.length === 0 ? (
                      <p className="muted">No lessons recorded yet.</p>
                    ) : (
                      <>
                        {visibleLessons.map((record) => (
                          <div key={record.date} className="list-line">
                            <span>{shortDate(fromDateKey(record.date))}</span>
                            <span
                              className={
                                record.status === "present"
                                  ? "pill pill-green"
                                  : "pill pill-slate"
                              }
                            >
                              {record.status === "present" ? "Attended" : "Missed"}
                            </span>
                          </div>
                        ))}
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
                  </div>

                  <div className="card">
                    <div className="section-title">Make-up classes</div>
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
                  </div>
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

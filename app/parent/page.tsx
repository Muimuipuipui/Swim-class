"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";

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
  attendance: AttendanceRecord[];
  credits: CreditRecord[];
};

function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function attendancePillClass(status: string): string {
  return status === "present" ? "pill pill-green" : "pill pill-slate";
}

function attendanceLabel(status: string): string {
  return status === "present" ? "Present" : "Not Present";
}

function creditDisplayStatus(credit: CreditRecord): "available" | "used" | "expired" {
  if (credit.status === "used") return "used";
  if (credit.expires_date < todayKey()) return "expired";
  return "available";
}

function creditPillClass(status: "available" | "used" | "expired"): string {
  if (status === "available") return "pill pill-green";
  if (status === "expired") return "pill pill-amber";
  return "pill pill-slate";
}

function firstName(name: string): string {
  return name.split(" ")[0];
}

export default function ParentPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentData, setStudentData] = useState<Record<string, StudentData>>({});
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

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
            <div className="card">
              <p>Loading…</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const child = students.find((s) => s.id === selectedChildId) ?? null;
  const data = child ? studentData[child.id] : undefined;

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <h2>Parent Portal</h2>
            <div className="sub">{userEmail}</div>
          </div>
          <div style={{ marginLeft: "auto", display: "flex", gap: "6px" }}>
            <a href="/account" className="btn btn-outline btn-sm">
              Change password
            </a>
            <button className="btn btn-outline btn-sm" onClick={logOut}>
              Log out
            </button>
          </div>
        </div>
        <div className="phone-body">
          {students.length === 0 ? (
            <div className="card">
              <p>No students found for this account.</p>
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
                      onClick={() => setSelectedChildId(student.id)}
                    >
                      <div className="cname">{firstName(student.name)}</div>
                      <div className="clevel">{student.level}</div>
                    </button>
                  ))}
                </div>
              )}

              {child && (
                <>
                  <div className="card">
                    <div className="kicker">{child.name}</div>
                    <div className="lp-field">
                      <b>Programme</b>
                      <span>{child.programme}</span>
                    </div>
                    <div className="lp-field">
                      <b>Level</b>
                      <span>{child.level}</span>
                    </div>
                    <div className="lp-field">
                      <b>Day</b>
                      <span>{child.day}</span>
                    </div>
                    <div className="lp-field">
                      <b>Time</b>
                      <span>{child.time}</span>
                    </div>
                    <div className="lp-field">
                      <b>Location</b>
                      <span>{child.location}</span>
                    </div>
                  </div>

                  <div className="card">
                    <div className="kicker">Attendance history</div>
                    {!data?.attendance || data.attendance.length === 0 ? (
                      <p>No attendance recorded yet.</p>
                    ) : (
                      data.attendance.map((record) => (
                        <div key={record.date} className="invoice-line">
                          <span>{formatDate(record.date)}</span>
                          <span className={attendancePillClass(record.status)}>
                            {attendanceLabel(record.status)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="card">
                    <div className="kicker">
                      {firstName(child.name)}&apos;s make-up credits
                    </div>
                    {!data?.credits || data.credits.length === 0 ? (
                      <p>
                        Earned automatically from a notified absence — up to
                        one a month, and each one is valid for two months.
                      </p>
                    ) : (
                      data.credits.map((credit) => {
                        const displayStatus = creditDisplayStatus(credit);
                        return (
                          <div className="credit-card" key={credit.id}>
                            <div className="credit-row">
                              <span>
                                Earned {formatDate(credit.issued_date)}{" "}
                                <span style={{ color: "var(--slate)" }}>
                                  · valid until {formatDate(credit.expires_date)}
                                </span>
                              </span>
                              <span className={creditPillClass(displayStatus)}>
                                {displayStatus[0].toUpperCase() +
                                  displayStatus.slice(1)}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

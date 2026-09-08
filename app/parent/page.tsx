"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";
import { OWNER_EMAIL } from "../../lib/auth";

type StudentOption = {
  id: string;
  name: string;
  parent: string;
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
  return status === "present" ? "pill pill-green" : "pill pill-red";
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

export default function ParentPage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentData, setStudentData] = useState<Record<string, StudentData>>({});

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
      .select("id, name, parent")
      .eq("email", userEmail)
      .order("name")
      .then(({ data, error }) => {
        if (error) {
          console.error("Failed to load students:", error);
          return;
        }
        setStudents(data ?? []);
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

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone-header">
          <div>
            <h2>Parent Portal</h2>
            <div className="sub">{userEmail}</div>
          </div>
          <button
            className="btn btn-outline btn-sm"
            style={{ marginLeft: "auto" }}
            onClick={logOut}
          >
            Log out
          </button>
        </div>
        <div className="phone-body">
          {students.length === 0 ? (
            <div className="card">
              <p>No students found for this account.</p>
            </div>
          ) : (
            students.map((student) => {
              const data = studentData[student.id];
              return (
                <div key={student.id}>
                  <div className="card">
                    <div className="kicker">{student.name}</div>
                    <div className="sub-block-label" style={{ marginTop: "10px" }}>
                      Attendance history
                    </div>
                    {!data || data.attendance.length === 0 ? (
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
                    <div className="kicker">Make-up credits</div>
                    {!data || data.credits.length === 0 ? (
                      <p>No make-up credits.</p>
                    ) : (
                      data.credits.map((credit) => {
                        const displayStatus = creditDisplayStatus(credit);
                        return (
                          <div className="credit-card" key={credit.id}>
                            <div className="credit-row">
                              <span>Issued {formatDate(credit.issued_date)}</span>
                              <span className={creditPillClass(displayStatus)}>
                                {displayStatus[0].toUpperCase() +
                                  displayStatus.slice(1)}
                              </span>
                            </div>
                            <div className="credit-row">
                              <span className="slot-meta">
                                Expires {formatDate(credit.expires_date)}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

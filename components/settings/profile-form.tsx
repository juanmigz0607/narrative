"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { Profile } from "@/types/database";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FieldError, FieldLabel, Input } from "@/components/ui/input";

interface ProfileFormProps {
  initialProfile: Profile | null;
}

export function ProfileForm({ initialProfile }: ProfileFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialProfile?.full_name ?? "");
  const [studentNumber, setStudentNumber] = useState(
    initialProfile?.student_number ?? ""
  );
  const [school, setSchool] = useState(initialProfile?.school ?? "");
  const [course, setCourse] = useState(initialProfile?.course ?? "");
  const [yearLevel, setYearLevel] = useState(initialProfile?.year_level ?? "");
  const [section, setSection] = useState(initialProfile?.section ?? "");
  const [campus, setCampus] = useState(initialProfile?.campus ?? "");
  const [companyName, setCompanyName] = useState(
    initialProfile?.company_name ?? ""
  );
  const [companyAddress, setCompanyAddress] = useState(
    initialProfile?.company_address ?? ""
  );
  const [department, setDepartment] = useState(
    initialProfile?.department ?? ""
  );
  const [supervisorName, setSupervisorName] = useState(
    initialProfile?.supervisor_name ?? ""
  );
  const [trainingStartDate, setTrainingStartDate] = useState(
    initialProfile?.training_start_date ?? ""
  );
  const [requiredOjtHours, setRequiredOjtHours] = useState(
    initialProfile?.required_ojt_hours != null
      ? String(initialProfile.required_ojt_hours)
      : ""
  );
  const [timezone, setTimezone] = useState(
    initialProfile?.timezone ?? "Asia/Manila"
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          student_number: studentNumber,
          school,
          course,
          year_level: yearLevel,
          section,
          campus,
          company_name: companyName,
          company_address: companyAddress,
          department,
          supervisor_name: supervisorName,
          training_start_date: trainingStartDate,
          required_ojt_hours: requiredOjtHours,
          timezone,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Unable to save profile.");
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
        }
        return;
      }

      setSuccess("Student profile updated successfully.");
      router.refresh();
    } catch {
      setError("Network error while saving profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {error && <Alert variant="error">{error}</Alert>}
      {success && <Alert variant="success">{success}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Academic Information</CardTitle>
          <CardDescription>
            Student identity and university details used across your OJT
            narrative reports.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel htmlFor="full_name">Full Name</FieldLabel>
            <Input
              id="full_name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Juan Dela Cruz"
            />
            <FieldError message={fieldErrors.full_name?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="student_number">Student Number</FieldLabel>
            <Input
              id="student_number"
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              placeholder="2023-00123"
            />
            <FieldError message={fieldErrors.student_number?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="year_level">Year Level</FieldLabel>
            <Input
              id="year_level"
              value={yearLevel}
              onChange={(e) => setYearLevel(e.target.value)}
              placeholder="4th Year"
            />
            <FieldError message={fieldErrors.year_level?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="section">Section</FieldLabel>
            <Input
              id="section"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              placeholder="BSIT 4-A"
            />
            <FieldError message={fieldErrors.section?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="campus">Campus</FieldLabel>
            <Input
              id="campus"
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              placeholder="Main Campus"
            />
            <FieldError message={fieldErrors.campus?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="school">School / University</FieldLabel>
            <Input
              id="school"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="State University"
            />
            <FieldError message={fieldErrors.school?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="course">Course / Program</FieldLabel>
            <Input
              id="course"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="BS Information Technology"
            />
            <FieldError message={fieldErrors.course?.[0]} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>OJT Host Organization</CardTitle>
          <CardDescription>
            Company placement, supervision, and required training schedule
            details.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="company_name">Company Name</FieldLabel>
            <Input
              id="company_name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme Systems Inc."
            />
            <FieldError message={fieldErrors.company_name?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="company_address">Company Address</FieldLabel>
            <Input
              id="company_address"
              value={companyAddress}
              onChange={(e) => setCompanyAddress(e.target.value)}
              placeholder="123 Business Ave, Makati City"
            />
            <FieldError message={fieldErrors.company_address?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="department">Department</FieldLabel>
            <Input
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Software Engineering"
            />
            <FieldError message={fieldErrors.department?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="supervisor_name">Supervisor Name</FieldLabel>
            <Input
              id="supervisor_name"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              placeholder="Engr. Maria Santos"
            />
            <FieldError message={fieldErrors.supervisor_name?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="training_start_date">
              Training Start Date
            </FieldLabel>
            <Input
              id="training_start_date"
              type="date"
              value={trainingStartDate}
              onChange={(e) => setTrainingStartDate(e.target.value)}
            />
            <FieldError message={fieldErrors.training_start_date?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="required_ojt_hours">
              Required OJT Hours
            </FieldLabel>
            <Input
              id="required_ojt_hours"
              type="number"
              min={1}
              max={5000}
              step={1}
              value={requiredOjtHours}
              onChange={(e) => setRequiredOjtHours(e.target.value)}
              placeholder="486"
            />
            <FieldError message={fieldErrors.required_ojt_hours?.[0]} />
          </div>

          <div>
            <FieldLabel htmlFor="timezone">Timezone</FieldLabel>
            <Input
              id="timezone"
              required
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Asia/Manila"
            />
            <FieldError message={fieldErrors.timezone?.[0]} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Saving changes..." : "Save Profile"}
        </Button>
      </div>
    </form>
  );
}

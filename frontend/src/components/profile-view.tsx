"use client";

import {
  CheckCircle2,
  HeartPulse,
  LoaderCircle,
  LockKeyhole,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api, getApiErrorMessage, isNetworkError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import {
  ACTIVITY_LEVELS,
  DIET_PREFERENCES,
  type ActivityLevel,
  type CustomerHealthProfile,
  type DietPreference,
} from "@/lib/types";
import { Alert, Badge, FieldError, LoadingBlock, PageHeader } from "@/components/ui";

function parseCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function ProfileView() {
  const { user, refreshUser } = useAuth();

  // Account form state
  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [accountErrors, setAccountErrors] = useState<Record<string, string>>({});
  const [accountFormError, setAccountFormError] = useState("");
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountSaved, setAccountSaved] = useState(false);

  // Health profile state
  const [profile, setProfile] = useState<CustomerHealthProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [dietPreference, setDietPreference] = useState<DietPreference>("Balanced");
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState("");
  const [allergiesText, setAllergiesText] = useState("");
  const [avoidText, setAvoidText] = useState("");
  const [goalsText, setGoalsText] = useState("");
  const [clinicianInstructions, setClinicianInstructions] = useState("");
  const [allowMedicalPersonalization, setAllowMedicalPersonalization] = useState(false);

  const [healthErrors, setHealthErrors] = useState<Record<string, string>>({});
  const [healthFormError, setHealthFormError] = useState("");
  const [healthSaving, setHealthSaving] = useState(false);
  const [healthSaved, setHealthSaved] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setEmail(user.email);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadingProfile(true);
      setLoadError(null);
      try {
        const data = await api.getHealthProfile();
        if (cancelled) return;
        setProfile(data);
        setDietPreference(data.diet_preference);
        setActivityLevel(data.activity_level);
        setDailyCalorieTarget(data.daily_calorie_target ? String(data.daily_calorie_target) : "");
        setAllergiesText(data.allergies.join(", "));
        setAvoidText(data.ingredients_to_avoid.join(", "));
        setGoalsText(data.health_goals.join(", "));
        setClinicianInstructions(data.clinician_instructions);
        setAllowMedicalPersonalization(data.allow_medical_personalization);
      } catch (caught) {
        if (!cancelled) setLoadError(caught);
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAccountSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setAccountErrors(nextErrors);
      return;
    }

    setAccountSaving(true);
    setAccountErrors({});
    setAccountFormError("");
    setAccountSaved(false);

    try {
      await api.updateCurrentUser({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: trimmedEmail,
      });
      await refreshUser();
      setAccountSaved(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind === "validation") {
        const mapped: Record<string, string> = {};
        for (const [field, msgs] of Object.entries(caught.fieldErrors)) {
          mapped[field] = msgs.join(" ");
        }
        setAccountErrors(mapped);
        if (Object.keys(mapped).length === 0) setAccountFormError(caught.message);
      } else {
        setAccountFormError(getApiErrorMessage(caught, "Could not update your account details."));
      }
    } finally {
      setAccountSaving(false);
    }
  }

  async function handleHealthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    let parsedCalories: number | null = null;
    if (dailyCalorieTarget.trim()) {
      const num = Number(dailyCalorieTarget.trim());
      if (!Number.isInteger(num) || num < 1000 || num > 5000) {
        nextErrors.daily_calorie_target = "Enter a daily calorie target between 1,000 and 5,000 kcal.";
      } else {
        parsedCalories = num;
      }
    }
    if (clinicianInstructions.length > 2000) {
      nextErrors.clinician_instructions = "Keep clinician instructions to 2,000 characters or fewer.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setHealthErrors(nextErrors);
      return;
    }

    setHealthSaving(true);
    setHealthErrors({});
    setHealthFormError("");
    setHealthSaved(false);

    try {
      const updated = await api.updateHealthProfile({
        diet_preference: dietPreference,
        activity_level: activityLevel,
        daily_calorie_target: parsedCalories,
        allergies: parseCommaList(allergiesText),
        ingredients_to_avoid: parseCommaList(avoidText),
        health_goals: parseCommaList(goalsText),
        clinician_instructions: clinicianInstructions.trim(),
        allow_medical_personalization: allowMedicalPersonalization,
      });
      setProfile(updated);
      setAllergiesText(updated.allergies.join(", "));
      setAvoidText(updated.ingredients_to_avoid.join(", "));
      setGoalsText(updated.health_goals.join(", "));
      setClinicianInstructions(updated.clinician_instructions);
      setHealthSaved(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.kind === "validation") {
        const mapped: Record<string, string> = {};
        for (const [field, msgs] of Object.entries(caught.fieldErrors)) {
          mapped[field] = msgs.join(" ");
        }
        setHealthErrors(mapped);
        if (Object.keys(mapped).length === 0) setHealthFormError(caught.message);
      } else {
        setHealthFormError(getApiErrorMessage(caught, "Could not save your health profile."));
      }
    } finally {
      setHealthSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Customer management"
        title="Profile & health"
        description="Manage your private account details, dietary preferences, allergies, and medical personalization settings."
        actions={<Badge tone="sage" icon={LockKeyhole}>Private to your account</Badge>}
      />

      <form className="card upload-form" onSubmit={(e) => void handleAccountSubmit(e)} noValidate>
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">Account details</p>
            <h2>Personal information</h2>
          </div>
          <UserRound size={20} aria-hidden="true" />
        </div>

        {accountSaved ? (
          <Alert tone="success" title="Account saved">
            Your profile details have been updated.
          </Alert>
        ) : null}
        {accountFormError ? (
          <Alert tone="error" title="Could not update account">{accountFormError}</Alert>
        ) : null}

        <div className="form-grid two-columns">
          <div className="field-group">
            <label className="field-label" htmlFor="profile-first-name">First name</label>
            <input
              id="profile-first-name"
              className="input"
              type="text"
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                setAccountSaved(false);
              }}
              disabled={accountSaving}
              maxLength={150}
            />
            <FieldError id="profile-first-name-error">{accountErrors.first_name}</FieldError>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="profile-last-name">Last name</label>
            <input
              id="profile-last-name"
              className="input"
              type="text"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                setAccountSaved(false);
              }}
              disabled={accountSaving}
              maxLength={150}
            />
            <FieldError id="profile-last-name-error">{accountErrors.last_name}</FieldError>
          </div>
        </div>

        <div className="form-grid two-columns">
          <div className="field-group">
            <label className="field-label" htmlFor="profile-email">Email address</label>
            <input
              id="profile-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setAccountSaved(false);
              }}
              disabled={accountSaving}
              required
            />
            <FieldError id="profile-email-error">{accountErrors.email}</FieldError>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="profile-username">Username</label>
            <input
              id="profile-username"
              className="input"
              type="text"
              value={user?.username ?? ""}
              disabled
            />
          </div>
        </div>

        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={accountSaving}>
            {accountSaving ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
            {accountSaving ? "Saving…" : "Save account"}
          </button>
        </div>
      </form>

      {loadingProfile ? (
        <LoadingBlock label="Loading your health profile" />
      ) : loadError ? (
        <Alert
          tone={isNetworkError(loadError) ? "warning" : "error"}
          title="Health profile unavailable"
        >
          {getApiErrorMessage(loadError, "Could not load your health profile.")}
        </Alert>
      ) : (
        <form className="card upload-form" onSubmit={(e) => void handleHealthSubmit(e)} noValidate>
          <div className="card-heading-row">
            <div>
              <p className="eyebrow">4.6 Health profile</p>
              <h2>Dietary &amp; health preferences</h2>
            </div>
            <HeartPulse size={20} aria-hidden="true" />
          </div>

          <Alert tone="sage" title="Private & optional">
            Your health profile is visible only to you and is never shared with chefs or
            external partners. Medical report data is only used in diet planning when both
            your account preference below and per-report AI consent are enabled.
          </Alert>

          {healthSaved ? (
            <Alert tone="success" title="Health profile saved">
              Your dietary preferences and consent settings have been updated.
            </Alert>
          ) : null}
          {healthFormError ? (
            <Alert tone="error" title="Could not save health profile">{healthFormError}</Alert>
          ) : null}

          <div className="form-grid two-columns">
            <div className="field-group">
              <label className="field-label" htmlFor="health-diet-pref">Diet preference</label>
              <select
                id="health-diet-pref"
                className="input select"
                value={dietPreference}
                onChange={(e) => {
                  setDietPreference(e.target.value as DietPreference);
                  setHealthSaved(false);
                }}
                disabled={healthSaving}
              >
                {DIET_PREFERENCES.map((pref) => (
                  <option key={pref} value={pref}>{pref}</option>
                ))}
              </select>
              <FieldError id="health-diet-pref-error">{healthErrors.diet_preference}</FieldError>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="health-activity">Activity level</label>
              <select
                id="health-activity"
                className="input select"
                value={activityLevel}
                onChange={(e) => {
                  setActivityLevel(e.target.value as ActivityLevel);
                  setHealthSaved(false);
                }}
                disabled={healthSaving}
              >
                {ACTIVITY_LEVELS.map((lvl) => (
                  <option key={lvl.value} value={lvl.value}>{lvl.label}</option>
                ))}
              </select>
              <FieldError id="health-activity-error">{healthErrors.activity_level}</FieldError>
            </div>
          </div>

          <div className="form-grid two-columns">
            <div className="field-group">
              <label className="field-label" htmlFor="health-allergies">
                Allergies &amp; intolerances <span className="optional-label">Comma-separated</span>
              </label>
              <input
                id="health-allergies"
                className="input"
                type="text"
                value={allergiesText}
                onChange={(e) => {
                  setAllergiesText(e.target.value);
                  setHealthSaved(false);
                }}
                placeholder="e.g. Peanuts, Shellfish, Lactose"
                disabled={healthSaving}
              />
              <FieldError id="health-allergies-error">{healthErrors.allergies}</FieldError>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="health-avoid">
                Ingredients to avoid <span className="optional-label">Comma-separated</span>
              </label>
              <input
                id="health-avoid"
                className="input"
                type="text"
                value={avoidText}
                onChange={(e) => {
                  setAvoidText(e.target.value);
                  setHealthSaved(false);
                }}
                placeholder="e.g. Mushrooms, Refined sugar"
                disabled={healthSaving}
              />
              <FieldError id="health-avoid-error">{healthErrors.ingredients_to_avoid}</FieldError>
            </div>
          </div>

          <div className="form-grid two-columns">
            <div className="field-group">
              <label className="field-label" htmlFor="health-goals">
                Health &amp; nutrition goals <span className="optional-label">Comma-separated</span>
              </label>
              <input
                id="health-goals"
                className="input"
                type="text"
                value={goalsText}
                onChange={(e) => {
                  setGoalsText(e.target.value);
                  setHealthSaved(false);
                }}
                placeholder="e.g. Heart-healthy meals, Lean muscle, Steady energy"
                disabled={healthSaving}
              />
              <FieldError id="health-goals-error">{healthErrors.health_goals}</FieldError>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="health-calories">
                Daily calorie target (kcal) <span className="optional-label">Optional</span>
              </label>
              <input
                id="health-calories"
                className="input"
                type="number"
                min={1000}
                max={5000}
                step={50}
                value={dailyCalorieTarget}
                onChange={(e) => {
                  setDailyCalorieTarget(e.target.value);
                  setHealthSaved(false);
                }}
                placeholder="e.g. 2000"
                disabled={healthSaving}
              />
              <FieldError id="health-calories-error">{healthErrors.daily_calorie_target}</FieldError>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="health-clinician">
              Clinician-provided dietary instructions <span className="optional-label">Optional</span>
            </label>
            <textarea
              id="health-clinician"
              className="input textarea"
              rows={3}
              value={clinicianInstructions}
              onChange={(e) => {
                setClinicianInstructions(e.target.value);
                setHealthSaved(false);
              }}
              placeholder="Any specific guidance provided by your doctor or registered dietitian"
              maxLength={2000}
              disabled={healthSaving}
            />
            <FieldError id="health-clinician-error">{healthErrors.clinician_instructions}</FieldError>
          </div>

          <label className={`consent-checkbox ${allowMedicalPersonalization ? "is-checked" : ""}`}>
            <input
              type="checkbox"
              checked={allowMedicalPersonalization}
              onChange={(e) => {
                setAllowMedicalPersonalization(e.target.checked);
                setHealthSaved(false);
              }}
              disabled={healthSaving}
            />
            <span>
              <strong>Allow medical report personalization in Diet Planner</strong>
              <span>
                When enabled, diet plans may incorporate educational dietary tags from saved
                medical reports that also have active per-report AI consent. Educational only,
                not medical advice.
              </span>
            </span>
          </label>

          {profile ? (
            <p className="field-hint">
              {profile.allow_medical_personalization ? (
                <>
                  <CheckCircle2 size={14} aria-hidden="true" /> Personalization enabled{" "}
                  {profile.personalization_consented_at
                    ? `on ${formatDateTime(profile.personalization_consented_at)}`
                    : ""}
                </>
              ) : (
                <>
                  <ShieldCheck size={14} aria-hidden="true" /> Medical personalization is off
                  {profile.personalization_revoked_at
                    ? ` (disabled ${formatDateTime(profile.personalization_revoked_at)})`
                    : ""}
                </>
              )}
            </p>
          ) : null}

          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={healthSaving}>
              {healthSaving ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : <Save size={17} aria-hidden="true" />}
              {healthSaving ? "Saving…" : "Save health profile"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

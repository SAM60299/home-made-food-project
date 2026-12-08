"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { ApiError, getApiErrorMessage, isNetworkError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Alert, FieldError } from "@/components/ui";

type AuthMode = "login" | "register";

interface FormValues {
  username: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  confirmPassword: string;
}

const emptyValues: FormValues = {
  username: "",
  email: "",
  password: "",
  first_name: "",
  last_name: "",
  confirmPassword: "",
};

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const { login, register } = useAuth();
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [networkFailure, setNetworkFailure] = useState(false);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const isRegister = mode === "register";

  function updateField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError("");
    setNetworkFailure(false);
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (!values.username.trim()) errors.username = "Enter your username.";
    if (!values.password) errors.password = "Enter your password.";

    if (isRegister) {
      if (!values.email.trim()) {
        errors.email = "Enter your email address.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
        errors.email = "Enter a valid email address.";
      }
      if (!values.confirmPassword) {
        errors.confirmPassword = "Confirm your password.";
      } else if (values.confirmPassword !== values.password) {
        errors.confirmPassword = "Passwords do not match.";
      }
    }

    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setPending(true);
    setFieldErrors({});
    setFormError("");
    setNetworkFailure(false);

    try {
      if (isRegister) {
        await register({
          username: values.username.trim(),
          email: values.email.trim(),
          password: values.password,
          first_name: values.first_name.trim(),
          last_name: values.last_name.trim(),
        });
      } else {
        await login({
          username: values.username.trim(),
          password: values.password,
        });
      }
      router.replace("/home");
    } catch (caught) {
      setNetworkFailure(isNetworkError(caught));
      if (caught instanceof ApiError && caught.kind === "validation") {
        const serverErrors: Record<string, string> = {};
        for (const [field, messages] of Object.entries(caught.fieldErrors)) {
          if (field === "_form") {
            setFormError(messages.join(" "));
          } else {
            serverErrors[field] = messages.join(" ");
          }
        }
        setFieldErrors(serverErrors);
        if (Object.keys(serverErrors).length === 0 && !caught.fieldErrors._form) {
          setFormError(caught.message);
        }
      } else {
        setFormError(getApiErrorMessage(caught, "Something went wrong. Please try again."));
      }
    } finally {
      setPending(false);
    }
  }

  function errorId(field: keyof FormValues) {
    return `${field}-error`;
  }

  function inputProps(field: keyof FormValues) {
    return {
      id: field,
      name: field,
      value: values[field],
      onChange: (event: ChangeEvent<HTMLInputElement>) =>
        updateField(field, event.target.value),
      "aria-invalid": Boolean(fieldErrors[field]),
      "aria-describedby": fieldErrors[field] ? errorId(field) : undefined,
      disabled: pending,
    };
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {formError ? (
        <Alert
          tone={networkFailure ? "warning" : "error"}
          title={networkFailure ? "Connection problem" : "Please check your details"}
        >
          {formError}
        </Alert>
      ) : null}

      <div className="field-group">
        <label className="field-label" htmlFor="username">
          Username
        </label>
        <input
          {...inputProps("username")}
          className="input"
          type="text"
          autoComplete="username"
          placeholder="Your username"
          required
        />
        <FieldError id={errorId("username")}>{fieldErrors.username}</FieldError>
      </div>

      {isRegister ? (
        <>
          <div className="field-group">
            <label className="field-label" htmlFor="email">
              Email address
            </label>
            <input
              {...inputProps("email")}
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
            <FieldError id={errorId("email")}>{fieldErrors.email}</FieldError>
          </div>

          <div className="form-grid two-columns">
            <div className="field-group">
              <label className="field-label" htmlFor="first_name">
                First name <span className="optional-label">Optional</span>
              </label>
              <input
                {...inputProps("first_name")}
                className="input"
                type="text"
                autoComplete="given-name"
                placeholder="Alex"
              />
              <FieldError id={errorId("first_name")}>{fieldErrors.first_name}</FieldError>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="last_name">
                Last name <span className="optional-label">Optional</span>
              </label>
              <input
                {...inputProps("last_name")}
                className="input"
                type="text"
                autoComplete="family-name"
                placeholder="Morgan"
              />
              <FieldError id={errorId("last_name")}>{fieldErrors.last_name}</FieldError>
            </div>
          </div>
        </>
      ) : null}

      <div className="field-group">
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <div className="password-input">
          <input
            {...inputProps("password")}
            className="input"
            type={showPassword ? "text" : "password"}
            autoComplete={isRegister ? "new-password" : "current-password"}
            placeholder={isRegister ? "Create a password" : "Your password"}
            required
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((current) => !current)}
            disabled={pending}
          >
            {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
        <FieldError id={errorId("password")}>{fieldErrors.password}</FieldError>
      </div>

      {isRegister ? (
        <div className="field-group">
          <label className="field-label" htmlFor="confirmPassword">
            Confirm password
          </label>
          <input
            {...inputProps("confirmPassword")}
            className="input"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Enter your password again"
            required
          />
          <FieldError id={errorId("confirmPassword")}>
            {fieldErrors.confirmPassword}
          </FieldError>
        </div>
      ) : null}

      <button className="button button-primary button-full auth-submit" type="submit" disabled={pending}>
        {pending ? <LoaderCircle className="spinner" size={18} aria-hidden="true" /> : <LockKeyhole size={17} aria-hidden="true" />}
        {pending
          ? isRegister
            ? "Creating your account…"
            : "Signing in…"
          : isRegister
            ? "Create private account"
            : "Sign in"}
        {!pending ? <ArrowRight size={17} aria-hidden="true" /> : null}
      </button>

      <p className="auth-switch">
        {isRegister ? "Already have an account?" : "New to Home Made Food?"}{" "}
        <Link className="text-link" href={isRegister ? "/login" : "/register"}>
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>

      <p className="auth-footnote">
        This prototype stores its JWT session in this browser. AI processing is
        optional and always requires separate consent for each report.
      </p>
    </form>
  );
}

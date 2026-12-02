import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, getFieldErrors } from "../services/api";
import { AuthShell } from "../components/AuthShell";
import { TextField } from "../components/TextField";
import { Spinner } from "../components/Spinner";
import { usePageTitle } from "../hooks/usePageTitle";
import { compact, validateEmail, validateRequiredPassword } from "../utils/validation";

export function LoginPage() {
  usePageTitle("Sign in");
  const { login } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const focusFirstInvalid = () => {
    window.setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const found = compact({ email: validateEmail(email), password: validateRequiredPassword(password) });
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstInvalid();
      return;
    }

    setSubmitting(true);
    try {
      // On success the route guard moves the user to where they were headed.
      await login({ email: email.trim(), password });
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        setFormError("The email or password is incorrect. Check both and try again.");
      } else {
        const fields = getFieldErrors(error);
        setErrors(fields);
        setFormError(Object.keys(fields).length ? null : getErrorMessage(error));
        if (Object.keys(fields).length) focusFirstInvalid();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Pick up your documents and conversations."
      footer={
        <>
          New to DocuMind?{" "}
          <Link to="/register" className="font-semibold text-signal underline underline-offset-2">
            Create an account
          </Link>
        </>
      }
    >
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div role="alert" className="rounded-control border border-[#e3b0aa] bg-bad-soft px-3 py-2.5 text-sm text-bad">
            {formError}
          </div>
        )}
        <TextField label="Email" name="email" type="email" autoComplete="email" value={email} onChange={setEmail} error={errors.email} />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
        />
        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting && <Spinner />}
          {submitting ? "Signing in" : "Sign in"}
        </button>
      </form>
    </AuthShell>
  );
}

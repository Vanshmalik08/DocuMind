import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage, getFieldErrors } from "../services/api";
import { AuthShell } from "../components/AuthShell";
import { TextField } from "../components/TextField";
import { Spinner } from "../components/Spinner";
import { usePageTitle } from "../hooks/usePageTitle";
import { compact, validateEmail, validateFullName, validateNewPassword } from "../utils/validation";

export function RegisterPage() {
  usePageTitle("Create account");
  const { register } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [fullName, setFullName] = useState("");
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
    const found = compact({
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      password: validateNewPassword(password),
    });
    setErrors(found);
    if (Object.keys(found).length) {
      focusFirstInvalid();
      return;
    }

    setSubmitting(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password });
    } catch (error) {
      const fields = getFieldErrors(error);
      setErrors(fields);
      setFormError(Object.keys(fields).length ? null : getErrorMessage(error));
      if (Object.keys(fields).length) focusFirstInvalid();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Upload a document and ask your first question in a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-signal underline underline-offset-2">
            Sign in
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
        <TextField label="Full name" name="fullName" autoComplete="name" value={fullName} onChange={setFullName} error={errors.fullName} />
        <TextField label="Email" name="email" type="email" autoComplete="email" value={email} onChange={setEmail} error={errors.email} />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          hint="At least 8 characters, with an upper case letter, a lower case letter and a number."
        />
        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting && <Spinner />}
          {submitting ? "Creating account" : "Create account"}
        </button>
      </form>
    </AuthShell>
  );
}

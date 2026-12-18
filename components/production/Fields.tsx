import { useId, useState, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const panelClass =
  "rounded-card border border-border bg-surface p-4 sm:p-5";
export const selectClass =
  "h-9 rounded-item border border-border bg-surface px-2 text-ui";

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={`${panelClass} grid gap-4`}>
      <h2 className="text-title font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  const className = "text-ui grid min-w-0 content-start gap-1 font-medium";
  if (htmlFor)
    return (
      <div className={className}>
        <label htmlFor={htmlFor}>{label}</label>
        {children}
      </div>
    );
  return (
    <label className={className}>
      {label}
      {children}
    </label>
  );
}

export function TextField({
  label,
  value,
  onChange,
  max = 160,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  max?: number;
  multiline?: boolean;
}) {
  const id = useId();
  const props = {
    id,
    value,
    maxLength: max,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChange(event.target.value),
  };
  return (
    <Field label={label} htmlFor={id}>
      {multiline ? <Textarea {...props} /> : <Input {...props} />}
    </Field>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 100_000,
  step = 0.01,
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? (value === null ? "" : String(value));
  return (
    <Field label={label}>
      <Input
        type="number"
        inputMode={step === 1 ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={step}
        value={shown}
        aria-invalid={
          value !== null &&
          (!Number.isFinite(value) ||
            value < min ||
            value > max ||
            (step === 1 && !Number.isInteger(value)))
        }
        onBlur={() => setTyped(null)}
        onChange={(event) => {
          setTyped(event.currentTarget.value);
          onChange(
            event.currentTarget.value === ""
              ? null
              : event.currentTarget.valueAsNumber,
          );
        }}
      />
    </Field>
  );
}

export function PhotoPicker({
  label,
  onPick,
  multiple = false,
}: {
  label: string;
  onPick: (files: File[]) => void;
  multiple?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="text-ui grid gap-1 font-medium">
      {label}
      <Input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple={multiple}
        onChange={(event) => {
          onPick(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = "";
        }}
      />
    </label>
  );
}

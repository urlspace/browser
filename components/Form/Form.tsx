import { type ReactNode, useId, useState, useTransition } from "react";

import {
	FormContext,
	type SubmitHelpers,
	useFieldIds,
	useFormContext,
} from "./context";
import Select from "./Select";
import TagsInput from "./TagsInput";

import styles from "./Form.module.css";

export type { SubmitHelpers };

function Form({
	onSubmit,
	children,
}: {
	onSubmit: (helpers: SubmitHelpers) => Promise<void> | void;
	children: React.ReactNode;
}) {
	const formId = useId();
	const [error, setError] = useState<ReactNode>(null);
	// The form is loading for as long as onSubmit's promise is pending.
	const [loading, startTransition] = useTransition();

	return (
		<FormContext value={{ formId, error, loading }}>
			<form
				className={styles.form}
				aria-busy={loading || undefined}
				onSubmit={(e) => {
					e.preventDefault();
					if (loading) {
						return;
					}
					// Cleared outside the transition, so an old error disappears as
					// soon as the form is submitted again.
					setError(null);
					startTransition(async () => {
						await onSubmit({ setError });
					});
				}}
			>
				{error ? (
					<p id={`error-${formId}`} className={styles.error} role="alert">
						{error}
					</p>
				) : null}
				{children}
			</form>
		</FormContext>
	);
}

function Input({
	autoComplete,
	autoCapitalize,
	autoCorrect,
	autoFocus,
	description,
	disabled,
	enterKeyHint,
	ignorePasswordManagers,
	inputMode,
	label,
	maxLength,
	minLength,
	name,
	onBlur,
	onChange,
	onDrop,
	onPaste,
	pattern,
	placeholder,
	required,
	spellCheck,
	type,
	value,
}: {
	autoComplete?: string;
	autoCapitalize?: string;
	autoCorrect?: "on" | "off";
	autoFocus?: boolean;
	description?: ReactNode;
	disabled?: boolean;
	enterKeyHint?: React.InputHTMLAttributes<HTMLInputElement>["enterKeyHint"];
	ignorePasswordManagers?: boolean;
	inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
	label: string;
	maxLength?: number;
	minLength?: number;
	name: string;
	onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
	onChange: (value: string) => void;
	onDrop?: (e: React.DragEvent<HTMLInputElement>) => void;
	onPaste?: (e: React.ClipboardEvent<HTMLInputElement>) => void;
	pattern?: string;
	placeholder?: string;
	required?: boolean;
	spellCheck?: boolean;
	type: "text" | "email" | "password" | "url";
	value: string;
}) {
	const { inputId, descriptionId, ariaDescribedBy, loading } = useFieldIds(
		name,
		!!description,
	);
	return (
		<div className={styles.field}>
			<label
				className={[styles.label, disabled && styles.labelDisabled]
					.filter(Boolean)
					.join(" ")}
				htmlFor={inputId}
			>
				{label}
				{required ? <span aria-hidden="true"> (required)</span> : null}
			</label>

			<input
				aria-describedby={ariaDescribedBy}
				autoComplete={autoComplete}
				autoCapitalize={autoCapitalize}
				autoCorrect={autoCorrect}
				className={styles.input}
				data-1p-ignore={ignorePasswordManagers || undefined}
				data-bwignore={ignorePasswordManagers || undefined}
				data-form-type={ignorePasswordManagers ? "other" : undefined}
				data-lpignore={ignorePasswordManagers || undefined}
				disabled={disabled || loading}
				enterKeyHint={enterKeyHint}
				id={inputId}
				inputMode={inputMode}
				maxLength={maxLength}
				minLength={minLength}
				name={name}
				onBlur={onBlur}
				onChange={(e) => onChange(e.target.value)}
				onDrop={onDrop}
				onPaste={onPaste}
				pattern={pattern}
				placeholder={placeholder}
				// React's autoFocus only calls focus() on mount, which does nothing
				// inside a closed dialog. The attribute lets showModal() focus it.
				autoFocus={autoFocus}
				ref={
					autoFocus
						? (el) => {
								el?.setAttribute("autofocus", "");
							}
						: undefined
				}
				required={required}
				spellCheck={spellCheck}
				type={type}
				value={value}
			/>
			{description ? (
				<p id={descriptionId} className={styles.description}>
					{description}
				</p>
			) : null}
		</div>
	);
}

function Checkbox({
	disabled,
	label,
	name,
	onChange,
	required,
	value,
	description,
}: {
	disabled?: boolean;
	label: string;
	name: string;
	onChange: (value: boolean) => void;
	required?: boolean;
	value: boolean;
	description?: ReactNode;
}) {
	const { inputId, descriptionId, ariaDescribedBy, loading } = useFieldIds(
		name,
		!!description,
	);
	return (
		<div className={styles.field}>
			<div className={styles.checkboxWrapper}>
				<input
					aria-describedby={ariaDescribedBy}
					type="checkbox"
					id={inputId}
					name={name}
					disabled={disabled || loading}
					onChange={(e) => onChange(e.target.checked)}
					checked={value}
					className={styles.checkbox}
					required={required}
				/>

				<label
					className={[styles.label, disabled && styles.labelDisabled]
						.filter(Boolean)
						.join(" ")}
					htmlFor={inputId}
				>
					{label}
					{required ? <span aria-hidden="true"> (required)</span> : null}
				</label>
			</div>

			{description ? (
				<p id={descriptionId} className={styles.description}>
					{description}
				</p>
			) : null}
		</div>
	);
}

function Submit({
	disabled,
	text,
	textLoading,
}: {
	disabled?: boolean;
	text: string;
	textLoading: string;
}) {
	const { loading } = useFormContext();
	return (
		<button
			type="submit"
			aria-disabled={loading || disabled}
			className={styles.submit}
			// Pressing Enter in a field also clicks the submit button, so this
			// blocks both.
			onClick={disabled ? (e) => e.preventDefault() : undefined}
		>
			{loading ? textLoading : text}
		</button>
	);
}

function Row({ children }: { children: React.ReactNode }) {
	return <div className={styles.row}>{children}</div>;
}

function Warning({ children }: { children: React.ReactNode }) {
	return (
		<p className={styles.warning} role="status">
			{children}
		</p>
	);
}

Form.Input = Input;
Form.Select = Select;
Form.Checkbox = Checkbox;
Form.TagsInput = TagsInput;
Form.Row = Row;
Form.Warning = Warning;
Form.Submit = Submit;

export default Form;

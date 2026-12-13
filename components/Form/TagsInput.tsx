import { useEffect, useRef, useState } from "react";

import { useFieldIds } from "./context";

import styles from "./Form.module.css";

// Without anchor positioning the popup can't sit under the field, so the
// field stays a plain free-form input.
const supportsAnchorPositioning =
	typeof CSS !== "undefined" && CSS.supports("anchor-name", "--a");

// Vim-style completion keys (Ctrl+N/P/Y/E) are macOS only: Windows and Linux
// browsers reserve Ctrl+N and Ctrl+E before the page sees them.
const isMac =
	typeof navigator !== "undefined" && /Mac/.test(navigator.userAgent);

function getSuggestions(value: string, caret: number, options: string[]) {
	const active = [...value.matchAll(/\S+/g)].find(
		(m) => m.index <= caret && caret <= m.index + m[0].length,
	);
	if (!active) {
		return null;
	}
	const query = active[0].toLowerCase();
	if (options.includes(query)) {
		return null;
	}
	const used = value.toLowerCase().split(/\s+/);
	const items = options.filter(
		(tag) => tag.includes(query) && !used.includes(tag),
	);
	if (items.length === 0) {
		return null;
	}
	return { start: active.index, end: active.index + active[0].length, items };
}

function TagsInput({
	label,
	name,
	onChange,
	options,
	placeholder,
	value,
}: {
	label: string;
	name: string;
	onChange: (value: string) => void;
	options: string[];
	placeholder: string;
	value: string;
}) {
	const { inputId, ariaDescribedBy, loading } = useFieldIds(name, false);
	const listId = `${inputId}-list`;
	const inputRef = useRef<HTMLInputElement>(null);
	const popupRef = useRef<HTMLUListElement>(null);
	const [caret, setCaret] = useState(0);
	const [isDismissed, setIsDismissed] = useState(true);
	const [highlighted, setHighlighted] = useState(0);

	const suggestions =
		isDismissed || !supportsAnchorPositioning
			? null
			: getSuggestions(value, caret, options);
	const isOpen = suggestions !== null;
	const activeIndex = suggestions
		? Math.min(highlighted, suggestions.items.length - 1)
		: 0;

	// Debounced so typing doesn't queue an announcement per keystroke.
	const count = suggestions?.items.length ?? 0;
	const [announcement, setAnnouncement] = useState("");
	useEffect(() => {
		const timeout = setTimeout(() => {
			setAnnouncement(
				count === 0
					? ""
					: `${count} ${count === 1 ? "suggestion" : "suggestions"} available.`,
			);
		}, 500);
		return () => clearTimeout(timeout);
	}, [count]);

	useEffect(() => {
		popupRef.current?.togglePopover(isOpen);
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) {
			return;
		}
		popupRef.current?.children[activeIndex]?.scrollIntoView({
			block: "nearest",
		});
	}, [isOpen, activeIndex]);

	function commit(tag: string | undefined) {
		const input = inputRef.current;
		if (!suggestions || !input || !tag) {
			return;
		}
		const head = `${value.slice(0, suggestions.start)}${tag} `;
		const next = `${head}${value.slice(suggestions.end).trimStart()}`;
		input.value = next;
		input.setSelectionRange(head.length, head.length);
		setCaret(head.length);
		setHighlighted(0);
		onChange(next);
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.nativeEvent.isComposing || !suggestions) {
			return;
		}
		const vimKey =
			isMac && e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey
				? e.key
				: null;
		if (
			e.key === "ArrowDown" ||
			e.key === "ArrowUp" ||
			vimKey === "n" ||
			vimKey === "p"
		) {
			e.preventDefault();
			const count = suggestions.items.length;
			const step = e.key === "ArrowDown" || vimKey === "n" ? 1 : -1;
			setHighlighted((activeIndex + step + count) % count);
		} else if (e.key === "Enter" || e.key === "Tab" || vimKey === "y") {
			e.preventDefault();
			commit(suggestions.items[activeIndex]);
		} else if (e.key === "Escape" || vimKey === "e") {
			e.preventDefault();
			setIsDismissed(true);
		}
	}

	return (
		<div className={styles.field}>
			<label
				className={[styles.label, loading && styles.labelDisabled]
					.filter(Boolean)
					.join(" ")}
				htmlFor={inputId}
			>
				{label}
			</label>
			<input
				aria-activedescendant={isOpen ? `${listId}-${activeIndex}` : undefined}
				aria-autocomplete="list"
				aria-controls={listId}
				aria-describedby={ariaDescribedBy}
				aria-expanded={isOpen}
				autoCapitalize="none"
				autoComplete="off"
				autoCorrect="off"
				className={`${styles.input} ${styles.tagsInput}`}
				disabled={loading}
				id={inputId}
				name={name}
				onBlur={() => setIsDismissed(true)}
				onChange={(e) => {
					setCaret(e.currentTarget.selectionStart ?? 0);
					setIsDismissed(false);
					setHighlighted(0);
					onChange(e.currentTarget.value);
				}}
				onFocus={() => setIsDismissed(false)}
				onKeyDown={handleKeyDown}
				onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
				placeholder={placeholder}
				ref={inputRef}
				role="combobox"
				spellCheck={false}
				type="text"
				value={value}
			/>
			<ul
				aria-label="Tag suggestions"
				className={`${styles.comboboxPopup} ${styles.tagsPopup}`}
				id={listId}
				popover="manual"
				ref={popupRef}
				role="listbox"
			>
				{suggestions?.items.map((tag, index) => (
					<li
						aria-selected={index === activeIndex}
						className={styles.comboboxItem}
						data-highlighted={index === activeIndex ? "" : undefined}
						id={`${listId}-${index}`}
						key={tag}
						onClick={() => commit(tag)}
						onMouseDown={(e) => e.preventDefault()}
						role="option"
					>
						{tag}
					</li>
				))}
			</ul>
			<output className="visually-hidden">{announcement}</output>
		</div>
	);
}

export default TagsInput;

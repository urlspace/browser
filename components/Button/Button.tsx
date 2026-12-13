import styles from "./Button.module.css";

function ButtonBiggie({
	text,
	onClick,
	type = "button",
	disabled,
	ariaDisabled,
	fullWidth,
}: {
	text: string;
	onClick?: () => void;
	type?: "button" | "submit";
	disabled?: boolean;
	ariaDisabled?: boolean;
	fullWidth?: boolean;
}) {
	return (
		<button
			className={[styles.button, fullWidth && styles.fullWidth]
				.filter(Boolean)
				.join(" ")}
			onClick={ariaDisabled ? (event) => event.preventDefault() : onClick}
			type={type}
			disabled={disabled}
			aria-disabled={ariaDisabled}
		>
			{text}
		</button>
	);
}

export { ButtonBiggie };

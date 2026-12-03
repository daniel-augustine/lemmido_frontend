"use client";

import { useRef, useState } from "react";
import styles from "./auth.module.css";

const LENGTH = 6;

// The confirmation code as six one-digit boxes. Typing moves to the next box,
// Backspace on an empty box goes back, the arrow keys move between them, and pasting
// (or the phone's one-time-code autofill) fills them all. Submitted under `name`.
export default function CodeInput({ name, label }: { name: string; label: string }) {
    const [digits, setDigits] = useState<string[]>(() => Array(LENGTH).fill(""));
    const boxes = useRef<(HTMLInputElement | null)[]>([]);
    const code = digits.join("");

    const focus = (i: number) => boxes.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus();

    // Writes `text`'s digits from box `start` on, then focuses the box after them
    function fill(start: number, text: string) {
        const incoming = text.replace(/\D/g, "").slice(0, LENGTH - start).split("");
        if (incoming.length === 0) return;
        setDigits((current) => current.map((d, i) => (i >= start && i < start + incoming.length ? incoming[i - start] : d)));
        focus(start + incoming.length);
    }

    function onKeyDown(i: number, event: React.KeyboardEvent<HTMLInputElement>) {
        if (event.key === "Backspace" && !digits[i] && i > 0) {
            event.preventDefault();
            setDigits((current) => current.map((d, j) => (j === i - 1 ? "" : d)));
            focus(i - 1);
        } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            focus(i - 1);
        } else if (event.key === "ArrowRight") {
            event.preventDefault();
            focus(i + 1);
        }
    }

    return (
        <div className={styles.field}>
            <span id={`${name}-label`}>{label}<span className={styles.req}>*</span></span>
            <div className={styles.code} role="group" aria-labelledby={`${name}-label`}>
                {digits.map((digit, i) => (
                    <input
                        key={i}
                        ref={(el) => { boxes.current[i] = el; }}
                        className={styles.codeBox}
                        value={digit}
                        inputMode="numeric"
                        // Lets the phone offer the emailed code; it arrives as the full code
                        autoComplete={i === 0 ? "one-time-code" : "off"}
                        aria-label={`Digit ${i + 1} of ${LENGTH}`}
                        autoFocus={i === 0}
                        onChange={(event) => {
                            const value = event.target.value;
                            if (!value) setDigits((current) => current.map((d, j) => (j === i ? "" : d)));
                            // A paste or autofill can put several digits in one box
                            else fill(i, value.length > 1 && digit ? value.replace(digit, "") || value : value);
                        }}
                        onKeyDown={(event) => onKeyDown(i, event)}
                        onPaste={(event) => {
                            event.preventDefault();
                            fill(i, event.clipboardData.getData("text"));
                        }}
                        onFocus={(event) => event.target.select()}
                    />
                ))}
            </div>
            {/* What the form submits; required until all six digits are in */}
            <input
                name={name}
                value={code}
                onChange={() => {}}
                ref={(el) => el?.setCustomValidity(code.length === LENGTH ? "" : `Enter all ${LENGTH} digits of the code.`)}
                tabIndex={-1}
                aria-hidden="true"
                className={styles.codeHidden}
            />
        </div>
    );
}

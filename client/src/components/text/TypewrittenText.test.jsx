import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TypewrittenText from "./TypewrittenText";

const text = "Share files securely.";

describe("TypewrittenText", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("types the visible copy while keeping the full sentence accessible", () => {
    vi.useFakeTimers();
    const { container } = render(<TypewrittenText text={text} />);
    const typedText = container.querySelector(".motion-reduce\\:hidden > span");

    expect(screen.getByText(text, { selector: ".sr-only" })).toBeTruthy();
    expect(typedText.textContent).toBe("");

    act(() => vi.advanceTimersToNextTimer());
    expect(typedText.textContent).toBe("S");

    act(() => vi.runAllTimers());
    expect(typedText.textContent).toBe(text);
  });

  it("shows the static text without scheduling animation for reduced motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    const { container } = render(<TypewrittenText text={text} />);

    expect(container.querySelector(".motion-reduce\\:inline").textContent).toBe(
      text,
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

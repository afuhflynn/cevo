import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Input } from "../components/ui/input";

function ControlledInput() {
  const [value, setValue] = useState("");
  return (
    <Input
      aria-label="Test input"
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  );
}

describe("shared Input", () => {
  it("bridges Base UI value changes to React onChange handlers", async () => {
    const user = userEvent.setup();
    render(<ControlledInput />);
    await user.type(
      screen.getByRole("textbox", { name: "Test input" }),
      "hello",
    );
    expect(screen.getByRole("textbox", { name: "Test input" })).toHaveValue(
      "hello",
    );
  });
});

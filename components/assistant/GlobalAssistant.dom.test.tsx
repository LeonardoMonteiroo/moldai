import { beforeEach, expect, it, vi } from "vitest";
import {
  renderWithIntl,
  screen,
  userEvent,
  ptBR,
} from "@/components/test-utils";
import { NextIntlClientProvider } from "next-intl";
import { render } from "@testing-library/react";
import { GlobalAssistant } from "./GlobalAssistant";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

beforeEach(() => {
  pathname = "/";
});

it("keeps the general conversation across app screens and makes room for the CAD assistant", async ({
  onTestFinished,
}) => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (url) =>
      Response.json(
        String(url) === "/api/assistant"
          ? { reply: "Use a ferramenta de curvas." }
          : { user: { email: "editor@example.test" } },
      ),
    );
  onTestFinished(() => fetchMock.mockRestore());
  const user = userEvent.setup();
  const { rerender } = render(<GlobalAssistant />, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider locale="pt-BR" messages={ptBR}>
        {children}
      </NextIntlClientProvider>
    ),
  });
  await user.click(await screen.findByRole("button", { name: "Pedir à IA" }));
  await user.type(screen.getByRole("textbox"), "Como criar a cava?");
  await user.click(screen.getByRole("button", { name: "Enviar" }));
  expect(await screen.findByText("Use a ferramenta de curvas.")).toBeVisible();
  pathname = "/pattern/p1";
  rerender(<GlobalAssistant />);
  expect(screen.queryByRole("region", { name: "Pedir à IA" })).toBeNull();
  pathname = "/import";
  rerender(<GlobalAssistant />);
  expect(screen.getByText("Use a ferramenta de curvas.")).toBeVisible();
});

it("hides the launcher for signed-out visitors", async ({ onTestFinished }) => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(null));
  onTestFinished(() => fetchMock.mockRestore());
  renderWithIntl(<GlobalAssistant />);
  expect(screen.queryByRole("button", { name: "Pedir à IA" })).toBeNull();
});

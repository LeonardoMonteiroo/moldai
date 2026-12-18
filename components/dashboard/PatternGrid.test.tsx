import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  renderWithIntl,
  screen,
  userEvent,
  ptBR,
  translatorFor,
} from "@/components/test-utils";
import type { PatternListItem } from "@/lib/api-client";
import { useDashboardStore } from "@/lib/dashboardStore";
import { PatternGrid } from "./PatternGrid";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const PATTERN: PatternListItem = {
  id: "p1",
  name: "Blusa manga longa",
  garmentType: "blouse",
  updatedAt: "2026-08-22T00:00:00.000Z",
  thumbnailSvg: "<svg />",
};

beforeEach(() => {
  push.mockReset();
  useDashboardStore.setState({
    patterns: [],
    search: "",
    typeFilter: "all",
  });
});

describe("PatternGrid", () => {
  it("keeps patterns accessible in list view and links directly to import", async () => {
    const user = userEvent.setup();
    useDashboardStore.setState({ patterns: [PATTERN] });
    const open = vi.fn();
    renderWithIntl(<PatternGrid onOpen={open} onNewPattern={vi.fn()} />);
    const list = screen.getByRole("button", {
      name: ptBR.PatternGrid.listView,
    });
    await user.click(list);
    expect(list).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: PATTERN.name }));
    expect(open).toHaveBeenCalledWith(PATTERN.id);
    expect(
      screen.getByRole("link", { name: ptBR.PatternGrid.importCardLabel }),
    ).toHaveAttribute("href", "/import");
  });
  // #114: the truly-empty state (no patterns at all, as opposed to a
  // search/filter with no matches) is the one that offers a primary create
  // action -- the only "novo molde" affordance used to be the sidebar button,
  // diagonally opposite where the eye lands on first load.
  it("offers a primary create action when there are no patterns at all", async () => {
    const onNewPattern = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={onNewPattern} />,
    );

    const button = screen.getByRole("button", {
      name: ptBR.PatternGrid.emptyAction,
    });
    await user.click(button);
    expect(onNewPattern).toHaveBeenCalledTimes(1);
  });

  it("does not offer the create action once a pattern exists", () => {
    useDashboardStore.setState({ patterns: [PATTERN] });
    renderWithIntl(<PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />);

    expect(
      screen.queryByRole("button", { name: ptBR.PatternGrid.emptyAction }),
    ).not.toBeInTheDocument();
  });

  // A search/filter with no matches is not the same state as a genuinely
  // empty account -- offering "create your first pattern" there would be
  // misleading (patterns already exist, just not visible under this filter).
  it("does not offer the create action when a filter simply has no matches", () => {
    useDashboardStore.setState({ patterns: [PATTERN], search: "vestido" });
    renderWithIntl(<PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />);

    expect(
      screen.getByText(ptBR.PatternGrid.noMatchesTitle),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: ptBR.PatternGrid.emptyAction }),
    ).not.toBeInTheDocument();
  });

  // #114: PatternGrid used to own its own `fill`-ed ScrollArea, which forced
  // it to stretch to the viewport's full height regardless of content --
  // DashboardShell now owns the single scroll region instead, so this
  // component renders as plain natural-flow content.
  it("renders no scroll region of its own", () => {
    const { container } = renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />,
    );
    expect(container.querySelector('[data-slot="scroll-area"]')).toBeNull();
  });

  // Issue #210: the import card used to be an inert dashed placeholder badged
  // "em breve" for a DXF import flow that had already shipped at /import
  // (#163). It's a real control now, matching Sidebar's own fix for the
  // identical defect (#11).
  // The trailing cell used to link straight into /import. Dashboard.dc.html
  // makes it a second "+ Novo molde" opening the same chooser as the toolbar
  // button, with importing a .dxf one of the three options inside it -- so
  // this asserts the cell defers to the chooser rather than picking one way
  // of starting for the user.
  it("opens the new-pattern chooser from the trailing grid cell", async () => {
    useDashboardStore.setState({ patterns: [PATTERN] });
    const onNewPattern = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={onNewPattern} />,
    );

    const cells = screen.getAllByRole("button", {
      name: ptBR.PatternGrid.newPatternButton,
    });
    // The toolbar button and the trailing cell, in DOM order.
    expect(cells).toHaveLength(2);
    await user.click(cells[1]);
    expect(onNewPattern).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  // #106: CLDR puts 0 in pt's "one" plural category, so the count label
  // read "0 molde" on an empty dashboard -- correct by CLDR, wrong in
  // Brazilian usage. Covers 0 (the explicit =0 branch), 1 and 2.
  it("reads 'Nenhum molde' for zero, and pluralizes correctly at 1 and 2", () => {
    const tGrid = translatorFor("PatternGrid");

    useDashboardStore.setState({ patterns: [] });
    const zero = renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />,
    );
    expect(
      screen.getByText(tGrid("countLabel", { count: 0 })),
    ).toBeInTheDocument();
    expect(tGrid("countLabel", { count: 0 })).toBe("Nenhum molde");
    zero.unmount();

    useDashboardStore.setState({ patterns: [PATTERN] });
    const one = renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />,
    );
    expect(
      screen.getByText(tGrid("countLabel", { count: 1 })),
    ).toBeInTheDocument();
    one.unmount();

    useDashboardStore.setState({
      patterns: [PATTERN, { ...PATTERN, id: "p2" }],
    });
    const two = renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={vi.fn()} />,
    );
    expect(
      screen.getByText(tGrid("countLabel", { count: 2 })),
    ).toBeInTheDocument();
    two.unmount();
  });

  // Dashboard.dc.html:124 -- "+ Novo molde" lives in this heading row
  // (always, not just on the truly-empty state) rather than as a persistent
  // sidebar action.
  it("offers the new-pattern button in its heading row even with patterns already present", async () => {
    useDashboardStore.setState({ patterns: [PATTERN] });
    const onNewPattern = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(
      <PatternGrid onOpen={vi.fn()} onNewPattern={onNewPattern} />,
    );

    // getAllBy…[0]: the trailing grid cell carries the same label now, so
    // this pins the toolbar one specifically.
    await user.click(
      screen.getAllByRole("button", {
        name: ptBR.PatternGrid.newPatternButton,
      })[0],
    );
    expect(onNewPattern).toHaveBeenCalledTimes(1);
  });

  // Dashboard.dc.html renders the checklist between the heading/search row
  // and the grid, never above the heading -- DashboardShell now passes it in
  // as a slot instead of owning that ordering itself.
  it("renders the checklist slot between the heading row and the grid", () => {
    useDashboardStore.setState({ patterns: [PATTERN] });
    const tGrid = translatorFor("PatternGrid");
    renderWithIntl(
      <PatternGrid
        onOpen={vi.fn()}
        onNewPattern={vi.fn()}
        checklistSlot={<div data-testid="checklist-marker" />}
      />,
    );

    const marker = screen.getByTestId("checklist-marker");
    const headingRow = screen
      .getByText(tGrid("countLabel", { count: 1 }))
      .closest("div")!;
    // The marker must come after the heading row, in document order.
    expect(
      headingRow.compareDocumentPosition(marker) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

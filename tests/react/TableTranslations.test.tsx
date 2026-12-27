import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import {
    Table,
    TablePage,
    type TablePagination,
    type TableTranslations,
} from "../../resources/react";
import { fixture } from "./fixture";

const inertia = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@inertiajs/react", () => ({ Head: () => null, router: inertia }));

const spanish: TableTranslations = {
    searchPlaceholder: "Buscar registros…",
    searchLabel: (caption) => `Buscar en ${caption}`,
    resultCount: (count) => {
        if (count === 0) return "Cero registros";
        return count === 1 ? "1 registro" : `${count} registros`;
    },
    resultRange: ({ from, to, total }) =>
        `De ${total} registros, se muestran del ${from} al ${to}`,
    noRecords: "Sin registros",
    emptyTitle: "No se encontraron registros",
    rowsPerPage: "Filas por página",
    pagePosition: ({ current, total }) => `Página ${current} de ${total}`,
    pagePositionWithoutTotal: (current) => `Página ${current}`,
    previousPage: "Página anterior",
    nextPage: "Página siguiente",
    paginationLabel: (caption) => `Paginación de ${caption}`,
    tableRegionLabel: (caption) => `Tabla de ${caption}`,
};

it("localizes full pagination and accessible controls through TablePage", () => {
    const table = fixture();
    const results = table.results as TablePagination;
    results.current_page = 2;
    results.last_page = 5;
    results.total = 10;
    results.from = 3;
    results.to = 4;

    const resultRange = vi.fn(spanish.resultRange);
    const pagePosition = vi.fn(spanish.pagePosition);
    render(
        <TablePage
            table={table}
            title="Personas"
            translations={{ ...spanish, resultRange, pagePosition }}
        />,
    );
    expect(
        screen.getByRole("searchbox", { name: "Buscar en Personas" }),
    ).toHaveAttribute("placeholder", "Buscar registros…");
    expect(
        screen.getByRole("region", { name: "Tabla de Personas" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Personas" })).toBeInTheDocument();
    expect(
        screen.getByRole("navigation", { name: "Paginación de Personas" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("combobox", { name: "Filas por página" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("button", { name: "Página anterior" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("button", { name: "Página siguiente" }),
    ).toBeInTheDocument();
    expect(
        screen.getByText("De 10 registros, se muestran del 3 al 4"),
    ).toBeInTheDocument();
    expect(screen.getByText("Página 2 de 5")).toBeInTheDocument();
    expect(resultRange).toHaveBeenCalledWith({ from: 3, to: 4, total: 10 });
    expect(pagePosition).toHaveBeenCalledWith({ current: 2, total: 5 });
});

it("localizes empty full pagination and gives the consumer empty state precedence", () => {
    const table = fixture();
    const results = table.results as TablePagination;
    results.data = [];
    results.total = 0;
    results.from = null;
    results.to = null;
    const { rerender } = render(
        <Table
            table={{ ...table, emptyState: false }}
            translations={spanish}
        />,
    );
    expect(screen.getByText("Sin registros")).toBeInTheDocument();
    expect(
        screen.getByRole("heading", { name: "No se encontraron registros" }),
    ).toBeInTheDocument();

    rerender(<Table table={table} translations={spanish} />);
    expect(
        screen.getByRole("heading", { name: "No matching people" }),
    ).toBeInTheDocument();
    expect(
        screen.getByText("Try a different name or clear your search."),
    ).toBeInTheDocument();
});

it.each([
    [0, "Cero registros", "0 records"],
    [1, "1 registro", "1 record"],
    [2, "2 registros", "2 records"],
] as const)(
    "formats %i plain-array rows with and without an override",
    (count, localized, english) => {
        const table = fixture();
        table.results = (table.results as TablePagination).data.slice(0, count);
        table.pagination = false;
        const resultCount = vi.fn(spanish.resultCount);
        const { rerender } = render(
            <Table table={table} translations={{ resultCount }} />,
        );
        expect(screen.getByText(localized)).toBeInTheDocument();
        expect(resultCount).toHaveBeenCalledWith(count);
        expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

        rerender(<Table table={table} />);
        expect(screen.getByText(english)).toBeInTheDocument();
    },
);

it.each(["simple", "cursor"] as const)(
    "preserves position and navigation semantics for %s pagination",
    async (mode) => {
        const table = fixture();
        table.paginationType = mode;
        const results = table.results as TablePagination;
        delete results.last_page;
        delete results.total;
        results.next_page_url = "/records?people%5Bcursor%5D=opaque-token";
        if (mode === "simple") {
            results.current_page = 3;
            results.next_page_url = "/records?people%5Bpage%5D=4";
        } else {
            delete results.current_page;
        }
        inertia.get.mockClear();
        const pagePositionWithoutTotal = vi.fn(
            spanish.pagePositionWithoutTotal,
        );

        render(
            <Table
                table={table}
                translations={{ ...spanish, pagePositionWithoutTotal }}
            />,
        );
        if (mode === "simple") {
            expect(screen.getByText("Página 3")).toBeInTheDocument();
            expect(pagePositionWithoutTotal).toHaveBeenCalledWith(3);
        } else {
            expect(pagePositionWithoutTotal).not.toHaveBeenCalled();
        }
        expect(screen.getByText("2 registros")).toBeInTheDocument();
        const user = userEvent.setup();
        await user.click(
            screen.getByRole("button", { name: "Página siguiente" }),
        );
        expect(inertia.get).toHaveBeenCalledWith(
            results.next_page_url,
            {},
            expect.any(Object),
        );
    },
);

it("keeps English defaults for omitted messages in a partial override", () => {
    const table = fixture();
    const { rerender } = render(
        <Table
            table={table}
            caption="People"
            translations={{ searchPlaceholder: "Buscar…" }}
        />,
    );
    expect(
        screen.getByRole("searchbox", { name: "Search People" }),
    ).toHaveAttribute("placeholder", "Buscar…");
    expect(
        screen.getByRole("region", { name: "People table" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("navigation", { name: "People pagination" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("combobox", { name: "Rows per page" }),
    ).toBeInTheDocument();
    expect(
        screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();
    expect(screen.getByText("Showing 1–2 of 3 records")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    const empty = fixture();
    (empty.results as TablePagination).data = [];
    empty.emptyState = false;
    rerender(<Table table={empty} caption="People" />);
    expect(screen.getByPlaceholderText("Search records…")).toBeInTheDocument();
    expect(screen.getByText("No records")).toBeInTheDocument();
    expect(
        screen.getByRole("heading", { name: "No records found" }),
    ).toBeInTheDocument();
});

it("updates translations on the mounted table while preserving search, sort, selection and page", async () => {
    const table = fixture();
    const results = table.results as TablePagination;
    results.current_page = 2;
    table.state.search = "Ada";
    table.state.direction = "desc";
    table.debounceTime = 60_000;
    inertia.get.mockClear();
    const user = userEvent.setup();
    const { rerender } = render(
        <Table table={table} caption="Personas" translations={spanish} />,
    );
    await user.click(screen.getByRole("checkbox", { name: "Select row 1" }));
    fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "Ada L" },
    });
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();

    rerender(
        <Table
            table={table}
            caption="Personas"
            translations={{
                searchPlaceholder: "Rechercher…",
                searchLabel: (caption) => `Rechercher dans ${caption}`,
                pagePosition: ({ current, total }) =>
                    `Page ${current} sur ${total}`,
                nextPage: "Page suivante",
            }}
        />,
    );
    const search = screen.getByRole("searchbox", {
        name: "Rechercher dans Personas",
    });
    expect(search).toHaveAttribute("placeholder", "Rechercher…");
    expect(search).toHaveValue("Ada L");
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute(
        "aria-sort",
        "descending",
    );
    expect(
        screen.getByRole("checkbox", { name: "Select row 1" }),
    ).toBeChecked();
    expect(screen.getByText("Page 2 sur 2")).toBeInTheDocument();
    expect(
        screen.getByRole("button", { name: "Page suivante" }),
    ).toBeInTheDocument();
    expect(inertia.get).not.toHaveBeenCalled();
});

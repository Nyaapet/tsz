import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PracticeDocumentBoundary } from "./practice-document-boundary";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

const id = "01a24a5e-f11d-7256-aa2f-85f821109b4e";
const taskPath = "/student/tasks/new";
const practicePath = `/student/practice/${id}`;
const followAlongPath = `/student/follow-along/${id}`;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  [taskPath, practicePath],
  [taskPath, followAlongPath],
  [practicePath, taskPath]
])("loads a new document when crossing from %s to %s", (from, to) => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  route.pathname = from;
  const { rerender } = render(
    <PracticeDocumentBoundary>Original page</PracticeDocumentBoundary>
  );
  expect(screen.getByText("Original page")).toBeTruthy();
  expect(reload).not.toHaveBeenCalled();

  route.pathname = to;
  rerender(
    <PracticeDocumentBoundary>Destination page</PracticeDocumentBoundary>
  );
  expect(reload).toHaveBeenCalledOnce();
  expect(screen.queryByText("Destination page")).toBeNull();
});

it.each([
  [taskPath, "/student/practice/new"],
  [taskPath, `/student/practice/%30${id.slice(1)}`],
  ["/student/practice/new", "/student/follow-along/new"],
  [practicePath, followAlongPath]
])("reuses the document within the same permission scope", (from, to) => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  route.pathname = from;
  const { rerender } = render(
    <PracticeDocumentBoundary>Original page</PracticeDocumentBoundary>
  );
  route.pathname = to;
  rerender(
    <PracticeDocumentBoundary>Destination page</PracticeDocumentBoundary>
  );
  expect(screen.getByText("Destination page")).toBeTruthy();
  expect(reload).not.toHaveBeenCalled();
});

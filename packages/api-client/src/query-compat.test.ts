import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminCoinEndpoints } from "./admin-coins";
import { createAiLedgerEndpoints } from "./ai-ledger";
import { createCoinEndpoints } from "./coins";
import type { HttpClient } from "./http";
import { createInvitationEndpoints } from "./invitations";
import { createLearningPlanEndpoints } from "./learning-plans";
import { createLearningTaskEndpoints } from "./learning-tasks";
import { createLexiconNextEndpoints } from "./lexicon-next";
import { createLexiconTaxonomyEndpoints } from "./lexicon-taxonomies";
import { createRelatedSuggestionEndpoints } from "./related-suggestions";
import { createWordlistEndpoints } from "./wordlists";

const id = "0199bd15-8100-7000-8000-000000000001";

describe("URLSearchParams without size (Safari 15.2)", () => {
  const prototype = URLSearchParams.prototype;
  const size = Object.getOwnPropertyDescriptor(prototype, "size");

  beforeEach(() => {
    Reflect.deleteProperty(prototype, "size");
  });

  afterEach(() => {
    if (size) Object.defineProperty(prototype, "size", size);
  });

  it("returns question 23 when the first 22 questions have been answered", async () => {
    const get = vi.fn(async (path: string) => {
      const { searchParams } = new URL(path, "https://api.example.test");
      const page = Number(searchParams.get("page") ?? 1);
      const pageSize = Number(searchParams.get("page_size") ?? 20);
      const total = 23;
      const items = Array.from({ length: total }, (_, position) => ({
        id: `0199bd15-8100-7000-8000-0000000000${String(position + 1).padStart(2, "0")}`,
        position,
        answered: position < 22,
        content_available: true,
        prompt: { definition: "苹果", part_of_speech: "noun" },
        feedback: null
      }));
      return {
        items: items.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          page_size: pageSize,
          total,
          total_pages: Math.ceil(total / pageSize)
        }
      };
    });
    const api = createLearningTaskEndpoints({ get } as unknown as HttpClient);

    const initial = await api.questions(id, { page: 1, page_size: 50 });
    expect(initial.items.find((question) => !question.answered)?.position).toBe(
      22
    );
    const nextPage = await api.questions(id, { page: 2, page_size: 20 });
    expect(
      nextPage.items.find((question) => !question.answered)?.position
    ).toBe(22);
  });

  it.each<{
    path: string;
    call: (http: HttpClient) => Promise<unknown>;
  }>([
    {
      path: "/me/learning-plans?page=2&state=active",
      call: (http) =>
        createLearningPlanEndpoints(http).list({ page: 2, state: "active" })
    },
    {
      path: "/wordlists/recommended?page=2",
      call: (http) => createWordlistEndpoints(http).recommended({ page: 2 })
    },
    {
      path: "/wordlists/recommended",
      call: (http) => createWordlistEndpoints(http).recommended()
    },
    {
      path: "/me/wordlist-library/owned?page=2&trash=false",
      call: (http) =>
        createWordlistEndpoints(http).library.list("owned", {
          page: 2,
          trash: false
        })
    },
    {
      path: "/me/coins/entries?page=2",
      call: (http) => createCoinEndpoints(http).entries({ page: 2 })
    },
    {
      path: "/me/invitations/records?page=2",
      call: (http) => createInvitationEndpoints(http).records({ page: 2 })
    },
    {
      path: `/lexicon/entries/${id}/relation-meanings?publication_id=${id}`,
      call: (http) =>
        createRelatedSuggestionEndpoints(http).relatedMeanings(id, {
          publication_id: id
        })
    },
    {
      path: "/ai-ledger?page=2",
      call: (http) => createAiLedgerEndpoints(http).list({ page: 2 })
    },
    {
      path: "/coins/operations?page=2&include_names=false",
      call: (http) =>
        createAdminCoinEndpoints(http).operations({
          page: 2,
          include_names: false,
          owner_search: ""
        })
    },
    {
      path: "/lexicon-next/workspace/entries?page=2&gloss=%E8%8B%B9%E6%9E%9C",
      call: (http) =>
        createLexiconNextEndpoints(http).workspaceList({
          page: 2,
          gloss: "苹果"
        })
    },
    {
      path: `/lexicon/taxonomies/domains/${id}?base_revision=3`,
      call: (http) =>
        createLexiconTaxonomyEndpoints(http).remove("domains", id, 3)
    }
  ])("sends `$path`", async ({ path, call }) => {
    const endOfRequest = new Error("end of request");
    const request = vi.fn().mockRejectedValue(endOfRequest);
    const http = { get: request, del: request } as unknown as HttpClient;

    await expect(call(http)).rejects.toBe(endOfRequest);
    expect(request.mock.calls[0]?.[0]).toBe(path);
  });
});

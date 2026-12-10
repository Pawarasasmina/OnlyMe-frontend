/* i18n-source-migrated */
import { msg as __msg } from "../../i18n/runtime.js";
import { useLanguage as __useUiLanguage } from "../../hooks/useLanguage.js";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import SearchDefaultState from "../../components/search/SearchDefaultState";
import SearchInput from "../../components/search/SearchInput";
import {
  ResultCountAnnouncer,
  SearchAllResults,
  SearchTypeNote,
  SearchTypedResults,
} from "../../components/search/SearchResults";
import { SearchEmptyState, SearchErrorState, SearchPromptState, SearchSkeleton } from "../../components/search/SearchStates";
import { SEARCH_TYPES, normalizeSearchInput } from "../../components/search/searchConfig";
import SearchTabs from "../../components/search/SearchTabs";
import { searchService } from "../../services/searchService";

const SEARCH_PRIORITY = {
  discover: "people",
  seen: "seens",
  wall: "wall_notes",
};

function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [delay, value]);
  return debounced;
}

function validType(value) {
  return SEARCH_TYPES.some((item) => item.id === value) ? value : "all";
}

function paramsObject(searchParams, origin) {
  const from = origin || searchParams.get("from") || "discover";
  const defaultType = from === "seen" ? "seens" : from === "wall" ? "wall_notes" : "all";
  return {
    q: searchParams.get("q") || "",
    type: validType(searchParams.get("type") || defaultType),
    category: searchParams.get("category") || "",
    location: searchParams.get("location") || "",
    sort: searchParams.get("sort") || "relevant",
    cursor: searchParams.get("cursor") || "",
    from,
  };
}

function SearchPage({ origin }) {
  __useUiLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const current = paramsObject(searchParams, origin);
  const [draft, setDraft] = useState(current.q);
  const debouncedDraft = useDebouncedValue(draft, 300);
  const normalizedDebounced = normalizeSearchInput(debouncedDraft);
  const hasSearch = normalizedDebounced.length >= 2 || current.category || current.location;
  const searchType = current.type;
  const priority = SEARCH_PRIORITY[current.from] || "people";

  useEffect(() => {
    setDraft(current.q);
  }, [current.q]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const nextQuery = normalizeSearchInput(debouncedDraft);
    if (nextQuery === current.q) return;
    const next = new URLSearchParams(searchParams);
    if (nextQuery) next.set("q", nextQuery);
    else next.delete("q");
    next.delete("cursor");
    setSearchParams(next, { replace: true, state: location.state });
  }, [current.q, debouncedDraft, searchParams, setSearchParams, location.state]);

  const defaultsQuery = useQuery({
    queryKey: ["search", "defaults"],
    queryFn: ({ signal }) => searchService.getSearchDefaults(signal),
  });

  const searchQuery = useQuery({
    queryKey: ["search", {
      category: current.category,
      cursor: current.cursor,
      location: current.location,
      q: normalizedDebounced,
      sort: current.sort,
      type: searchType,
    }],
    queryFn: ({ signal }) => searchService.search({
      category: current.category || undefined,
      cursor: current.cursor || undefined,
      location: current.location || undefined,
      q: normalizedDebounced,
      sort: current.sort,
      type: searchType,
      limit: searchType === "all" ? 20 : 18,
    }, signal),
    enabled: Boolean(hasSearch),
    placeholderData: (previous) => previous,
  });

  const totalCount = searchQuery.data?.sections
    ? Object.values(searchQuery.data.sections).reduce((sum, section) => sum + (section.total || 0), 0)
    : searchQuery.data?.total || 0;

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("cursor");
    setSearchParams(next, { state: location.state });
  }

  function clearFilters() {
    const next = new URLSearchParams(searchParams);
    next.delete("category");
    next.delete("location");
    next.set("sort", "relevant");
    next.delete("cursor");
    setSearchParams(next, { state: location.state });
  }

  function runImmediate(nextQuery, nextType = searchType) {
    const clean = normalizeSearchInput(nextQuery);
    const next = new URLSearchParams(searchParams);
    if (clean) next.set("q", clean);
    else next.delete("q");
    const defaultType = current.from === "seen" ? "seens" : current.from === "wall" ? "wall_notes" : "all";
    next.set("type", clean ? nextType || defaultType : defaultType);
    next.delete("cursor");
    setDraft(clean);
    setSearchParams(next, { state: location.state });
  }

  function handleKeyDown(event) {
    if (event.key !== "Escape") return;
    if (draft) runImmediate("");
    else inputRef.current?.blur();
  }

  function loadMore() {
    const cursor = searchQuery.data?.nextCursor;
    if (cursor) updateParam("cursor", cursor);
  }

  function renderResults() {
    if (!hasSearch && draft.trim().length === 1) return <SearchPromptState />;
    if (!hasSearch) {
      if (defaultsQuery.isError) return <SearchErrorState error={defaultsQuery.error} onRetry={() => defaultsQuery.refetch()} />;
      return <SearchDefaultState defaults={defaultsQuery.data} loading={defaultsQuery.isLoading} onSearch={runImmediate} priority={priority} selectedType={searchType} />;
    }
    if (searchQuery.isLoading) return <SearchSkeleton />;
    if (searchQuery.isError) return <SearchErrorState error={searchQuery.error} onRetry={() => searchQuery.refetch()} />;
    if (!totalCount) {
      const typeLabel = searchType === "all" ? "results" : SEARCH_TYPES.find((item) => item.id === searchType)?.label || "results";
      return (
        <><SearchEmptyState
          onClearFilters={clearFilters}
          onExploreWorlds={() => updateParam("type", "worlds")}
          onSearchAll={() => updateParam("type", "all")}
          query={normalizedDebounced || current.category || current.location}
          typeLabel={typeLabel}
        />{current.from === "wall" ? <button className="mt-4 text-sm font-bold text-atseen-blue" type="button" onClick={() => navigate(`/wall?compose=note&question=${encodeURIComponent(normalizedDebounced)}`)}>{__msg("social.askAQuestion")}</button> : null}</>
      );
    }
    if (searchQuery.data?.sections) {
      return searchType === "all" ? <SearchAllResults sections={searchQuery.data.sections} priority={priority} /> : <SearchTypedResults items={searchQuery.data.sections[searchType]?.items || []} />;
    }
    return (
      <>
        <SearchTypeNote type={searchType} />
        <SearchTypedResults items={searchQuery.data?.items || []} />
        {searchQuery.data?.nextCursor ? (
          <button className="mt-4 min-h-11 w-full rounded-full border border-atseen-line bg-atseen-surface-2 text-sm font-bold text-atseen-muted hover:text-white" onClick={loadMore} type="button">{__msg("fan.loadMore")}</button>
        ) : null}
      </>
    );
  }

  return (
    <div className="search-page min-w-0 min-h-[calc(100dvh-7rem)] pb-10">
      <div className="search-page-header">
      <SearchInput
        activeSuggestionId=""
        hasFilters={Boolean(current.category || current.location || current.sort !== "relevant")}
        onBack={() => current.from === "wall" ? navigate(location.state?.wallReturnTo?.startsWith("/wall?") ? location.state.wallReturnTo : "/wall") : navigate(-1)}
        onChange={(value) => setDraft(value.slice(0, 100))}
        onClear={() => runImmediate("")}
        onFilterToggle={() => {}}
        onKeyDown={handleKeyDown}
        onSubmit={(event) => {
          event.preventDefault();
          runImmediate(draft);
        }}
        ref={inputRef}
        showBack
        showFilters={false}
        suggestionsOpen={false}
        placeholder={__msg("social.peopleSeensWall")}
        value={draft}
      />
      {hasSearch ? <SearchTabs
        counts={searchQuery.data?.counts || {}}
        onChange={(type) => updateParam("type", type)}
        value={searchType}
      /> : null}
      </div>
      {searchQuery.isFetching && !searchQuery.isLoading ? <p className="mb-2 text-xs text-atseen-dim" role="status">{__msg("social.updatingResults")}</p> : null}
      <ResultCountAnnouncer count={totalCount} query={normalizedDebounced || "current filters"} />
      {renderResults()}
    </div>
  );
}

export default SearchPage;

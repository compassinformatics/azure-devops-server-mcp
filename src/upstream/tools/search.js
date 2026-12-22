// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
import { VersionControlRecursionType } from "azure-devops-node-api/interfaces/GitInterfaces.js";
import { z } from "zod";
import { apiVersion } from "../utils.js";
import { createExternalContentResponse } from "../shared/content-safety.js";
const SEARCH_TOOLS = {
    search_code: "search_code",
    search_wiki: "search_wiki",
    search_workitem: "search_workitem",
};
function configureSearchTools(server, tokenProvider, connectionProvider, userAgentProvider) {
    const searchCodeTool = server.tool(SEARCH_TOOLS.search_code, "Search Azure DevOps Repositories for a given search text", {
        searchText: z.string().describe("Keywords to search for in code repositories"),
        project: z
            .union([z.string().transform((value) => [value]), z.array(z.string())])
            .optional()
            .describe("Filter by projects"),
        repository: z.array(z.string()).optional().describe("Filter by repositories"),
        path: z.array(z.string()).optional().describe("Filter by paths"),
        branch: z.array(z.string()).optional().describe("Filter by branches"),
        includeFacets: z.boolean().default(false).describe("Include facets in the search results"),
        skip: z.coerce.number().default(0).describe("Number of results to skip"),
        top: z.coerce.number().default(5).describe("Maximum number of results to return"),
    }, async ({ searchText, project, repository, path, branch, includeFacets, skip, top }) => {
        const accessToken = await tokenProvider();
        const connection = await connectionProvider();
        const collectionUrl = normalizeCollectionUrl(connection.serverUrl);
        const url = `${collectionUrl}/_apis/search/codesearchresults?api-version=${apiVersion}`;
        const requestBody = {
            searchText,
            includeFacets,
            $skip: skip,
            $top: top,
        };
        const filters = {};
        if (project && project.length > 0)
            filters.Project = project;
        if (repository && repository.length > 0)
            filters.Repository = repository;
        if (path && path.length > 0)
            filters.Path = path;
        if (branch && branch.length > 0)
            filters.Branch = branch;
        if (Object.keys(filters).length > 0) {
            requestBody.filters = filters;
        }
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${accessToken}`,
                "User-Agent": userAgentProvider(),
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            throw new Error(`Azure DevOps Code Search API error: ${response.status} ${response.statusText}`);
        }
        const resultText = await response.text();
        const resultJson = JSON.parse(resultText);
        const gitApi = await connection.getGitApi();
        const combinedResults = await fetchCombinedResults(resultJson.results ?? [], gitApi);
        return createExternalContentResponse(resultText + JSON.stringify(combinedResults), "code search results");
    });
    searchCodeTool.update({ title: "Search code" });
    const searchWikiTool = server.tool(SEARCH_TOOLS.search_wiki, "Search Azure DevOps Wiki for a given search text. Results include the repository path and a wiki-relative pagePath that can be used with the wiki tool.", {
        searchText: z.string().describe("Keywords to search for wiki pages"),
        project: z.array(z.string()).optional().describe("Filter by projects"),
        wiki: z.array(z.string()).optional().describe("Filter by wiki names"),
        includeFacets: z.boolean().default(false).describe("Include facets in the search results"),
        skip: z.coerce.number().default(0).describe("Number of results to skip"),
        top: z.coerce.number().default(10).describe("Maximum number of results to return"),
    }, async ({ searchText, project, wiki, includeFacets, skip, top }) => {
        const accessToken = await tokenProvider();
        const connection = await connectionProvider();
        const collectionUrl = normalizeCollectionUrl(connection.serverUrl);
        const url = `${collectionUrl}/_apis/search/wikisearchresults?api-version=${apiVersion}`;
        const requestBody = {
            searchText,
            includeFacets,
            $skip: skip,
            $top: top,
        };
        const filters = {};
        if (project && project.length > 0)
            filters.Project = project;
        if (wiki && wiki.length > 0)
            filters.Wiki = wiki;
        if (Object.keys(filters).length > 0) {
            requestBody.filters = filters;
        }
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${accessToken}`,
                "User-Agent": userAgentProvider(),
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            throw new Error(`Azure DevOps Wiki Search API error: ${response.status} ${response.statusText}`);
        }
        const result = (await response.json());
        const results = result.results?.map(addWikiPagePath);
        const enrichedResult = results ? { ...result, results } : result;
        return createExternalContentResponse(JSON.stringify(enrichedResult), "wiki search results");
    });
    searchWikiTool.update({ title: "Search wiki pages" });
    const searchWorkitemTool = server.tool(SEARCH_TOOLS.search_workitem, "Get Azure DevOps Work Item search results for a given search text", {
        searchText: z.string().describe("Search text to find in work items"),
        project: z.array(z.string()).optional().describe("Filter by projects"),
        areaPath: z.array(z.string()).optional().describe("Filter by area paths"),
        workItemType: z.array(z.string()).optional().describe("Filter by work item types"),
        state: z.array(z.string()).optional().describe("Filter by work item states"),
        assignedTo: z.array(z.string()).optional().describe("Filter by assigned to users"),
        includeFacets: z.boolean().default(false).describe("Include facets in the search results"),
        skip: z.coerce.number().default(0).describe("Number of results to skip for pagination"),
        top: z.coerce.number().default(10).describe("Number of results to return"),
    }, async ({ searchText, project, areaPath, workItemType, state, assignedTo, includeFacets, skip, top }) => {
        const accessToken = await tokenProvider();
        const connection = await connectionProvider();
        const collectionUrl = normalizeCollectionUrl(connection.serverUrl);
        const url = `${collectionUrl}/_apis/search/workitemsearchresults?api-version=${apiVersion}`;
        const requestBody = {
            searchText,
            includeFacets,
            $skip: skip,
            $top: top,
        };
        const filters = {};
        if (project && project.length > 0)
            filters["System.TeamProject"] = project;
        if (areaPath && areaPath.length > 0)
            filters["System.AreaPath"] = areaPath;
        if (workItemType && workItemType.length > 0)
            filters["System.WorkItemType"] = workItemType;
        if (state && state.length > 0)
            filters["System.State"] = state;
        if (assignedTo && assignedTo.length > 0)
            filters["System.AssignedTo"] = assignedTo;
        if (Object.keys(filters).length > 0) {
            requestBody.filters = filters;
        }
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${accessToken}`,
                "User-Agent": userAgentProvider(),
            },
            body: JSON.stringify(requestBody),
        });
        if (!response.ok) {
            throw new Error(`Azure DevOps Work Item Search API error: ${response.status} ${response.statusText}`);
        }
        const result = await response.text();
        return createExternalContentResponse(result, "work item search results");
    });
    searchWorkitemTool.update({ title: "Search work items" });
}
function normalizeCollectionUrl(raw) {
    const value = String(raw || "").replace(/\/$/, "");
    if (!value) {
        throw new Error("Azure DevOps collection URL is not available from connection settings.");
    }
    return value;
}
function addWikiPagePath(result) {
    if (!result || result.pagePath || !result.path || !result.wiki?.mappedPath) {
        return result;
    }
    const mappedPath = result.wiki.mappedPath === "/" ? "" : result.wiki.mappedPath.replace(/\/+$/, "");
    if (mappedPath && result.path !== mappedPath && !result.path.startsWith(`${mappedPath}/`)) {
        return result;
    }
    let relativePath;
    try {
        relativePath = decodeURIComponent(result.path.slice(mappedPath.length).replace(/\.md$/i, ""));
    }
    catch (error) {
        if (error instanceof URIError) {
            return result;
        }
        throw error;
    }
    const pagePath = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
    return { ...result, pagePath };
}
async function fetchCombinedResults(topSearchResults, gitApi) {
    const combinedResults = [];
    for (const searchResult of topSearchResults) {
        try {
            const projectId = searchResult.project?.id;
            const repositoryId = searchResult.repository?.id;
            const filePath = searchResult.path;
            const changeId = Array.isArray(searchResult.versions) && searchResult.versions.length > 0 ? searchResult.versions[0].changeId : undefined;
            if (!projectId || !repositoryId || !filePath || !changeId) {
                combinedResults.push({
                    error: `Missing projectId, repositoryId, filePath, or changeId in the result: ${JSON.stringify(searchResult)}`,
                });
                continue;
            }
            const versionDescriptor = { version: changeId, versionType: 2, versionOptions: 0 };
            const item = await gitApi.getItem(repositoryId, filePath, projectId, undefined, VersionControlRecursionType.None, true, // includeContentMetadata
            false, // latestProcessedChange
            false, // download
            versionDescriptor, true, // includeContent
            true, // resolveLfs
            true // sanitize
            );
            combinedResults.push({
                gitItem: item,
            });
        }
        catch (err) {
            combinedResults.push({
                error: err instanceof Error ? err.message : String(err),
            });
        }
    }
    return combinedResults;
}
export { SEARCH_TOOLS, configureSearchTools };

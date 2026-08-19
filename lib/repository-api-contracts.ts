import type {
  RepositoryFile,
} from "@/lib/repository-scanner";

import type {
  RepositoryRelationship,
} from "@/lib/repository-relationships";

export type ApiContract = {
  endpoint: string;

  callers: string[];

  routeFiles: string[];

  requestFields: string[];

  responseFields: string[];

  methods: string[];

  details: string[];
};

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+/, "");
}

/**
 * --------------------------------------------------
 * API CALL DETECTION
 * --------------------------------------------------
 *
 * Detects:
 *
 * fetch("/api/chat")
 * fetch("/api/chat", {...})
 *
 * axios.get("/api/chat")
 * axios.post("/api/chat")
 * axios.put("/api/chat")
 * axios.patch("/api/chat")
 * axios.delete("/api/chat")
 */

type ApiCall = {
  endpoint: string;
  method: string;
};

function findApiCalls(
  file: RepositoryFile,
): ApiCall[] {
  const calls: ApiCall[] = [];

  const fetchRegex =
    /\bfetch\s*\(\s*[`'"]([^`'"]+)[`'"]/g;

  let match: RegExpExecArray | null;

  while (
    (match = fetchRegex.exec(file.content)) !== null
  ) {
    const endpoint = match[1].split("?")[0];

    if (!endpoint.startsWith("/api/")) {
      continue;
    }

    calls.push({
      endpoint,
      method: "GET",
    });
  }

  const axiosRegex =
    /\baxios\.(get|post|put|patch|delete)\s*\(\s*[`'"]([^`'"]+)[`'"]/gi;

  while (
    (match = axiosRegex.exec(file.content)) !== null
  ) {
    const method = match[1].toUpperCase();

    const endpoint = match[2].split("?")[0];

    if (!endpoint.startsWith("/api/")) {
      continue;
    }

    calls.push({
      endpoint,
      method,
    });
  }

  return calls;
}

/**
 * --------------------------------------------------
 * API ROUTE DETECTION
 * --------------------------------------------------
 *
 * Converts:
 *
 * app/api/chat/route.ts
 *
 * into:
 *
 * /api/chat
 */

function getApiRouteEndpoint(
  filePath: string,
): string | null {
  const normalized = normalizePath(filePath);

  const match = normalized.match(
    /^app(\/.+)\/route\.(ts|tsx|js|jsx)$/,
  );

  if (!match) {
    return null;
  }

  return match[1];
}

/**
 * --------------------------------------------------
 * API ROUTE METHOD DETECTION
 * --------------------------------------------------
 *
 * Detects:
 *
 * export async function POST()
 * export async function GET()
 * export async function PUT()
 * etc.
 */

function findRouteMethods(
  content: string,
): string[] {
  const methods = new Set<string>();

  const methodRegex =
    /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)\s*\(/g;

  let match: RegExpExecArray | null;

  while (
    (match = methodRegex.exec(content)) !== null
  ) {
    methods.add(match[1].toUpperCase());
  }

  return [...methods];
}

/**
 * --------------------------------------------------
 * REQUEST FIELD DETECTION
 * --------------------------------------------------
 *
 * Detects patterns such as:
 *
 * const { messages, model } = await request.json();
 *
 * const body = await request.json();
 * const { resume } = body;
 *
 * const data = await request.json();
 * const message = data.message;
 */

function findRequestFields(
  content: string,
): string[] {
  const fields = new Set<string>();

  /**
   * Pattern:
   *
   * const { messages, model } = await request.json()
   */
  const directDestructuringRegex =
    /(?:const|let|var)\s*\{\s*([^}]+)\s*\}\s*=\s*await\s+\w+\.json\s*\(\s*\)/g;

  let match: RegExpExecArray | null;

  while (
    (match =
      directDestructuringRegex.exec(content)) !== null
  ) {
    const rawFields = match[1];

    for (const field of rawFields.split(",")) {
      const cleaned = field
        .trim()
        .split("=")[0]
        .trim()
        .split(":")[0]
        .trim();

      if (
        cleaned &&
        /^[A-Za-z_$][\w$]*$/.test(cleaned)
      ) {
        fields.add(cleaned);
      }
    }
  }

  /**
   * Pattern:
   *
   * const body = await request.json();
   * const { resume, history } = body;
   */
  const bodyDestructuringRegex =
    /(?:const|let|var)\s*\{\s*([^}]+)\s*\}\s*=\s*(\w+)\s*;/g;

  while (
    (match =
      bodyDestructuringRegex.exec(content)) !== null
  ) {
    const rawFields = match[1];

    for (const field of rawFields.split(",")) {
      const cleaned = field
        .trim()
        .split("=")[0]
        .trim()
        .split(":")[0]
        .trim();

      if (
        cleaned &&
        /^[A-Za-z_$][\w$]*$/.test(cleaned)
      ) {
        fields.add(cleaned);
      }
    }
  }

  /**
   * Pattern:
   *
   * body.message
   * body.resume
   * data.question
   *
   * We only consider common request/body variable names.
   */
  const propertyAccessRegex =
    /\b(body|data|payload|requestData)\.([A-Za-z_$][\w$]*)/g;

  while (
    (match =
      propertyAccessRegex.exec(content)) !== null
  ) {
    fields.add(match[2]);
  }

  return [...fields];
}

/**
 * --------------------------------------------------
 * FIND MATCHING OBJECT
 * --------------------------------------------------
 *
 * JavaScript objects can contain nested objects.
 *
 * A regex such as:
 *
 * /\{([\s\S]*?)\}/
 *
 * is not reliable for this.
 *
 * This function finds the matching closing brace while
 * respecting strings and nested braces.
 */

function extractBalancedObject(
  content: string,
  startIndex: number,
): string | null {
  if (content[startIndex] !== "{") {
    return null;
  }

  let depth = 0;

  let quote:
    | "'"
    | '"'
    | "`"
    | null = null;

  let escaped = false;

  for (
    let index = startIndex;
    index < content.length;
    index++
  ) {
    const character = content[index];

    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }

      if (character === "\\") {
        escaped = true;
        continue;
      }

      if (character === quote) {
        quote = null;
      }

      continue;
    }

    if (
      character === "'" ||
      character === '"' ||
      character === "`"
    ) {
      quote = character;
      continue;
    }

    if (character === "{") {
      depth++;
      continue;
    }

    if (character === "}") {
      depth--;

      if (depth === 0) {
        return content.slice(
          startIndex,
          index + 1,
        );
      }
    }
  }

  return null;
}

/**
 * --------------------------------------------------
 * TOP-LEVEL OBJECT FIELDS
 * --------------------------------------------------
 *
 * Given:
 *
 * {
 *   success: true,
 *   review: {
 *     findings: []
 *   },
 *   githubReview
 * }
 *
 * this function returns:
 *
 * success
 * review
 * githubReview
 *
 * It does NOT incorrectly return:
 *
 * findings
 * headers
 * body
 * generationConfig
 */

function findTopLevelObjectFields(
  objectText: string,
): string[] {
  const fields = new Set<string>();

  if (!objectText.startsWith("{")) {
    return [];
  }

  let index = 1;

  while (index < objectText.length - 1) {
    /**
     * Skip whitespace and commas.
     */
    while (
      index < objectText.length &&
      /[\s,]/.test(objectText[index])
    ) {
      index++;
    }

    if (index >= objectText.length - 1) {
      break;
    }

    /**
     * Read a normal property name:
     *
     * success:
     * review:
     * githubReview:
     */
    const propertyMatch =
      objectText
        .slice(index)
        .match(
          /^([A-Za-z_$][\w$]*)\s*:/,
        );

    if (propertyMatch) {
      fields.add(propertyMatch[1]);

      index += propertyMatch[0].length;

      /**
       * Skip the property's value.
       *
       * If the value starts with an object,
       * skip the complete nested object.
       */
      while (
        index < objectText.length &&
        /\s/.test(objectText[index])
      ) {
        index++;
      }

      if (objectText[index] === "{") {
        const nested =
          extractBalancedObject(
            objectText,
            index,
          );

        if (nested) {
          index += nested.length;
          continue;
        }
      }

      /**
       * Skip arrays.
       */
      if (objectText[index] === "[") {
        let depth = 0;

        let quote:
          | "'"
          | '"'
          | "`"
          | null = null;

        let escaped = false;

        for (
          ;
          index < objectText.length;
          index++
        ) {
          const character =
            objectText[index];

          if (quote) {
            if (escaped) {
              escaped = false;
              continue;
            }

            if (character === "\\") {
              escaped = true;
              continue;
            }

            if (character === quote) {
              quote = null;
            }

            continue;
          }

          if (
            character === "'" ||
            character === '"' ||
            character === "`"
          ) {
            quote = character;
            continue;
          }

          if (character === "[") {
            depth++;
          }

          if (character === "]") {
            depth--;

            if (depth === 0) {
              index++;
              break;
            }
          }
        }

        continue;
      }

      /**
       * Skip primitive/expression value until
       * the next top-level comma.
       */
      let parentheses = 0;
      let braces = 0;
      let brackets = 0;

      let quote:
        | "'"
        | '"'
        | "`"
        | null = null;

      let escaped = false;

      for (
        ;
        index < objectText.length;
        index++
      ) {
        const character =
          objectText[index];

        if (quote) {
          if (escaped) {
            escaped = false;
            continue;
          }

          if (character === "\\") {
            escaped = true;
            continue;
          }

          if (character === quote) {
            quote = null;
          }

          continue;
        }

        if (
          character === "'" ||
          character === '"' ||
          character === "`"
        ) {
          quote = character;
          continue;
        }

        if (character === "(") {
          parentheses++;
        } else if (character === ")") {
          parentheses--;
        } else if (character === "{") {
          braces++;
        } else if (character === "}") {
          braces--;
        } else if (character === "[") {
          brackets++;
        } else if (character === "]") {
          brackets--;
        } else if (
          character === "," &&
          parentheses === 0 &&
          braces === 0 &&
          brackets === 0
        ) {
          index++;
          break;
        }
      }

      continue;
    }

    /**
     * Shorthand property:
     *
     * {
     *   success,
     *   answer,
     *   sources
     * }
     */
    const shorthandMatch =
      objectText
        .slice(index)
        .match(
          /^([A-Za-z_$][\w$]*)\s*(?=,|})/,
        );

    if (shorthandMatch) {
      fields.add(shorthandMatch[1]);

      index += shorthandMatch[0].length;
      continue;
    }

    /**
     * If something unexpected is encountered,
     * move forward so the analyzer doesn't get stuck.
     */
    index++;
  }

  return [...fields];
}

/**
 * --------------------------------------------------
 * RESPONSE FIELD DETECTION
 * --------------------------------------------------
 *
 * Detects:
 *
 * return NextResponse.json({
 *   success: true,
 *   answer,
 *   sources
 * });
 *
 * Also detects:
 *
 * return Response.json({
 *   data: {
 *     answer
 *   }
 * });
 *
 * Only top-level response properties are returned.
 */

function findResponseFields(
  content: string,
): string[] {
  const fields = new Set<string>();

  const responseRegex =
    /\b(?:NextResponse\.json|Response\.json)\s*\(/g;

  let match: RegExpExecArray | null;

  while (
    (match = responseRegex.exec(content)) !== null
  ) {
    const openingIndex =
      content.indexOf(
        "{",
        match.index + match[0].length,
      );

    if (openingIndex === -1) {
      continue;
    }

    const objectText =
      extractBalancedObject(
        content,
        openingIndex,
      );

    if (!objectText) {
      continue;
    }

    const objectFields =
      findTopLevelObjectFields(
        objectText,
      );

    for (const field of objectFields) {
      fields.add(field);
    }
  }

  return [...fields];
}

/**
 * --------------------------------------------------
 * API CONTRACT ANALYZER
 * --------------------------------------------------
 */

export function analyzeApiContracts(
  files: RepositoryFile[],
  relationships: RepositoryRelationship[],
): ApiContract[] {
  console.log("========================================");
  console.log("API CONTRACT ANALYZER");
  console.log("========================================");

  console.log(
    "Analyzing repository files:",
    files.length,
  );

  const contracts = new Map<
    string,
    ApiContract
  >();

  // --------------------------------------------------
  // STEP 1 - DISCOVER API ROUTES
  // --------------------------------------------------

  for (const file of files) {
    const endpoint =
      getApiRouteEndpoint(file.path);

    if (!endpoint) {
      continue;
    }

    const requestFields =
      findRequestFields(file.content);

    const responseFields =
      findResponseFields(file.content);

    const methods =
      findRouteMethods(file.content);

    const existing =
      contracts.get(endpoint);

    if (existing) {
      if (
        !existing.routeFiles.includes(
          file.path,
        )
      ) {
        existing.routeFiles.push(
          file.path,
        );
      }

      for (const field of requestFields) {
        if (
          !existing.requestFields.includes(
            field,
          )
        ) {
          existing.requestFields.push(
            field,
          );
        }
      }

      for (const field of responseFields) {
        if (
          !existing.responseFields.includes(
            field,
          )
        ) {
          existing.responseFields.push(
            field,
          );
        }
      }

      for (const method of methods) {
        if (
          !existing.methods.includes(
            method,
          )
        ) {
          existing.methods.push(
            method,
          );
        }
      }

      continue;
    }

    contracts.set(endpoint, {
      endpoint,
      callers: [],
      routeFiles: [file.path],
      requestFields,
      responseFields,
      methods,
      details: [],
    });
  }

  // --------------------------------------------------
  // STEP 2 - DISCOVER API CALLERS
  // --------------------------------------------------

  for (const file of files) {
    const calls =
      findApiCalls(file);

    for (const call of calls) {
      const contract =
        contracts.get(
          call.endpoint,
        );

      if (!contract) {
        contracts.set(
          call.endpoint,
          {
            endpoint: call.endpoint,
            callers: [file.path],
            routeFiles: [],
            requestFields: [],
            responseFields: [],
            methods: [call.method],
            details: [
              "API call found but no matching repository route was discovered.",
            ],
          },
        );

        continue;
      }

      if (
        !contract.callers.includes(
          file.path,
        )
      ) {
        contract.callers.push(
          file.path,
        );
      }
    }
  }

  // --------------------------------------------------
  // STEP 3 - USE RELATIONSHIPS
  // --------------------------------------------------

  for (const relationship of relationships) {
    if (
      relationship.type !==
      "api-call"
    ) {
      continue;
    }

    const contract =
      contracts.get(
        relationship.to,
      );

    if (!contract) {
      continue;
    }

    if (
      !contract.callers.includes(
        relationship.from,
      )
    ) {
      contract.callers.push(
        relationship.from,
      );
    }
  }

  // --------------------------------------------------
  // STEP 4 - BUILD DETAILS
  // --------------------------------------------------

  for (const contract of contracts.values()) {
    if (
      contract.callers.length > 0 &&
      contract.routeFiles.length === 0
    ) {
      contract.details.push(
        "Caller detected without a matching API route.",
      );
    }

    if (
      contract.callers.length === 0 &&
      contract.routeFiles.length > 0
    ) {
      contract.details.push(
        "API route detected without a repository caller.",
      );
    }

    if (
      contract.requestFields.length === 0 &&
      contract.routeFiles.length > 0
    ) {
      contract.details.push(
        "No request fields could be statically determined.",
      );
    }

    if (
      contract.responseFields.length === 0 &&
      contract.routeFiles.length > 0
    ) {
      contract.details.push(
        "No response fields could be statically determined.",
      );
    }

    if (
      contract.methods.length === 0 &&
      contract.routeFiles.length > 0
    ) {
      contract.details.push(
        "No HTTP route methods could be statically determined.",
      );
    }
  }

  const result =
    [...contracts.values()];

  console.log(
    "API contracts discovered:",
    result.length,
  );

  for (const contract of result) {
    console.log(
      `API: ${contract.endpoint}`,
    );

    console.log(
      "  Callers:",
      contract.callers.length,
    );

    console.log(
      "  Routes:",
      contract.routeFiles.length,
    );

    console.log(
      "  Methods:",
      contract.methods,
    );

    console.log(
      "  Request fields:",
      contract.requestFields,
    );

    console.log(
      "  Response fields:",
      contract.responseFields,
    );

    console.log(
      "  Details:",
      contract.details,
    );
  }

  console.log("========================================");

  return result;
}
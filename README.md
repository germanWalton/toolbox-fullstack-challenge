# Toolbox Full Stack Challenge

An Express API reads CSV files from an external API, keeps only their valid lines and exposes them as JSON. A React app shows those lines in a table and can filter them by file.

| Folder | Content | Node |
|---|---|---|
| `api/` | REST API with Express, tested with Mocha and Chai | 14 |
| `frontend/` | React app with React Bootstrap and Redux, built with Webpack and tested with Jest | 16 |

## Quick start with Docker

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | `http://localhost:8080` |
| API | `http://localhost:3000` |

nginx serves the frontend and forwards `/files` to the API, so the page and the API share an origin. The API port is published only on `127.0.0.1`: other machines on the network reach the app through the frontend, not the API directly. If port 3000 or 8080 is taken on your machine, change its host port in `docker-compose.yml`.

The API image uses `node:14-alpine`. Node 14 is end of life; it is used because the challenge requires it.

## Run each app locally

### API

Requires Node 14 (`api/.nvmrc`). Nothing needs to be installed globally and no environment variable is required.

```bash
cd api
npm ci
npm start
```

The API listens on `http://localhost:3000`.

Every setting has a default. These optional environment variables override them:

| Variable | Default |
|---|---|
| `PORT` | `3000` |
| `LOG_LEVEL` | `info` |
| `EXTERNAL_API_URL` | `https://echo-serv.tbxnet.com/v1/secret` |
| `EXTERNAL_API_KEY` | The public demo key from the challenge statement |
| `EXTERNAL_API_TIMEOUT_MS` | `5000` |

The API key has a default only because it is a public demo key and the challenge forbids depending on environment variables. In production it would come from a secret manager, and the API would not start without it.

### Frontend

Requires Node 16 (`frontend/.nvmrc`) and the API running on port 3000. In another terminal:

```bash
cd frontend
npm ci
npm start
```

Open `http://localhost:8080`. The dev server forwards `/files` requests to the API, so no CORS setup and no API URL are needed.

## Test

```bash
cd api
npm test               # Mocha + Chai
npm run test:coverage  # the same suite with a coverage report
npm run lint           # StandardJS
```

```bash
cd frontend
npm test               # Jest + Testing Library
npm run lint           # StandardJS
npm run build          # production bundle in dist/
```

The API tests never call the external API: nock blocks every outbound connection. They run against real responses of the external API, captured on 2026-12-11 and stored in `api/test/fixtures`.

CI runs both suites on every pull request: the API on Node 14 and the frontend on Node 16.

## Behavior worth knowing

### Which lines are kept

The external API serves CSV files with the columns `file,text,number,hex`. Every invalid line is discarded, and the rest of its file is kept. A line is valid only when:

| Field | Rule |
|---|---|
| The whole line | Valid CSV with exactly 4 columns. A quoted field may contain commas: `"Buenos Aires, Argentina"` |
| `file` | Not empty |
| `text` | Not empty |
| `number` | An integer or a decimal, optionally negative: `-2`, `1.5` and `07857017` are valid; `18966o` and `1e5` are not. Its integer part must be a safe integer (up to 2^53 − 1): beyond it the value would be rounded, and a huge one would turn into `null` |
| `hex` | Exactly 32 hexadecimal digits |

A file without valid lines is left out of the response.

The content of the external API changes over time, so the response does too.

### Partial and total failures

The response tells "there is no data" apart from "the data could not be fetched":

| Situation | Response |
|---|---|
| Some downloads fail | `200` with the files that could be read. The failures are logged |
| Every download fails | `502`, or `504` when every one timed out |
| The listing fails | `502`, or `504` when it timed out |
| The listing has no files, or no file has valid lines | `200` with `[]` |

Each request to the external API times out after 5 seconds by default (`EXTERNAL_API_TIMEOUT_MS`).

### How the filter works

With `fileName`, the API already knows which file to read, so it downloads only that one and does not list. A failure is then the answer itself, not a skipped file:

| Situation | Response |
|---|---|
| The file has valid lines | `200` with one element |
| The file has no valid lines | `200` with `[]` |
| The file does not exist | `404` |
| The download fails or times out | `502` or `504` |

### Frontend behavior

A selector above the table offers "All files" and every name from `GET /files/list`. If the list cannot be loaded, the selector offers only "All files" and the table still works. When the choice changes before the previous request answers, that request is cancelled, so a slow answer never replaces the table of the file chosen last.

| Page state | Display |
|---|---|
| Loading | A spinner |
| Lines found | A table with File Name, Text, Number and Hex, one row per line |
| No valid lines | "No data" |
| Error | An alert with the API's error `detail`, for example when the chosen file does not exist. If the answer is not JSON, for example when the API is down, a generic message with the status code |

## API reference

The contract is in [`api/openapi.yaml`](api/openapi.yaml). To browse it, import it into Postman or open it in [Swagger Editor](https://editor.swagger.io/).

### `GET /files/data`

Downloads every file of the external API and answers the valid lines of each one, in the order the external API lists them.

```bash
curl http://localhost:3000/files/data
curl "http://localhost:3000/files/data?fileName=test3.csv"
```

```json
[
  {
    "file": "test3.csv",
    "lines": [
      { "text": "mpEIsE", "number": 8, "hex": "826004f40e740902b3470a3c5a9a86ad" },
      { "text": "aVcLjjeyyZIpXFy", "number": 762670327, "hex": "e7cbfd43edaed2392ec4aa370ecb4598" }
    ]
  }
]
```

The optional `fileName` query parameter keeps a single file. It must appear once and be a `.csv` file name without slashes or a leading dot; otherwise the API answers [validation-error](#validation-error). Letters with accents, digits and inner spaces are allowed, so every name that `GET /files/list` returns can be filtered. Absent means every file. An empty value (`?fileName=`) is rejected rather than read as "every file", because the intent is ambiguous.

### `GET /files/list`

Answers the file names exactly as the external API lists them, without downloading any file. The frontend uses it to fill the file filter.

```bash
curl http://localhost:3000/files/list
```

```json
{ "files": ["test1.csv", "test2.csv", "test3.csv"] }
```

It fails with [upstream-error](#upstream-error) or [upstream-timeout](#upstream-timeout) when the listing does.

### Errors

Every error is answered in the [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) Problem Details format. Its `type` links to the heading below that documents it:

```json
{
  "type": "https://github.com/germanWalton/toolbox-fullstack-challenge#upstream-error",
  "title": "External service error",
  "status": 502,
  "detail": "Every file download failed"
}
```

The RFC registers the `application/problem+json` media type, but the challenge requires `application/json` for every response, so errors use `application/json`. Switching is a one-line change in `api/src/shared/http/error-handler.js`.

`OPTIONS` on either endpoint answers `204` with `Allow: GET, HEAD` and no body, so no response of the API is HTML. An unknown route answers `404` and an unexpected error answers `500`, both with `type` `about:blank`. A `500` carries no `detail`: the error is only written to the logs.

#### validation-error

`400 Bad Request`. A query parameter is invalid: `fileName` is empty, repeated, or not a `.csv` file name without slashes or a leading dot. The `detail` says which rule failed.

#### file-not-found

`404 Not Found`. The file requested with `fileName` does not exist in the external API.

#### upstream-error

`502 Bad Gateway`. The external API failed: the listing failed, every download failed, or the file requested with `fileName` failed. The `detail` only says what could not be fetched, for example `Could not fetch file test4.csv from the external API`. What the external API did, its status or a network error with its host, is written only to the logs. An external `401`, for example, means our own API key is wrong: that is not the client's fault, and the client cannot act on it.

#### upstream-timeout

`504 Gateway Timeout`. The external API did not answer within the timeout: the listing, every download, or the file requested with `fileName`.

## Architecture

The API sits between the frontend and the external API: the API key never reaches the browser, the page makes one call instead of one per file, and the parsing rules and failure policy are tested once, on the server.

Inside the API, each module has one job, and dependencies point toward the business rules:

```
routes ──► service ──► parser
              │
              ▼
       client (injected)
```

| Module | Job |
|---|---|
| `files.routes.js` | Receives the request, runs the validation and sends the service's result as JSON |
| `files.validation.js` | Turns the query into a valid `fileName` or a `400` |
| `files.service.js` | Decides what to download and what to answer when a download fails. It knows neither Express nor axios |
| `files.client.js` | The only module that calls the external API. It turns every upstream failure into an error without HTTP status |
| `files.parser.js` | Keeps the valid lines. It imports only csv-parse and does no I/O |
| `shared/http/error-handler.js` | The only module that writes error responses |
| `app.js` | Wires everything: config → client → service → routes |

The client is passed to the service as a parameter, so the tests give the service a fake client and check the failure policy without the network.

The frontend separates containers from presentational components. `FilesPage` talks to the Redux store; `FilesTable`, `FileFilter` and `StatusMessage` only receive props. `filesApi.js` is the only module that knows the API URLs and turns failures into readable messages.

## What I would add next

Each of these was left out on purpose, because nothing in the challenge needs it yet:

| Item | When it would make sense |
|---|---|
| Rate limiting | Public exposure, in a gateway, once clients can be identified |
| Caching | When upstream latency or cost matters: Redis with a TTL, once freshness rules are defined |
| Retries with backoff | If transient upstream errors appear. The failures observed so far (`test4.csv` answers `500`, `test5.csv` answers `404`) repeated on every call, so a retry would only add latency |
| A concurrency limit on downloads | With hundreds of files instead of nine |
| Health and readiness endpoints | When something consumes them, such as Kubernetes probes |
| A request ID in responses | With many clients reporting errors. pino-http already tags each request in the logs |
| `application/problem+json` | Without the challenge's `application/json` requirement |
| Swagger UI served by the API | Without the JSON-only requirement, or as a separate docs service |
| Line breaks inside quoted fields | If the source starts using them. Parsing whole files would let one unclosed quote discard every following line |
| Schema validation (OpenAPI validator, Joi or Zod) | With many endpoints and request bodies, not one query parameter |
| Helmet | If the API served HTML |
| End-to-end tests with Playwright | With multi-page flows |
| Pagination | With large datasets |
| Graceful shutdown with connection draining | With long-running requests. Today there are no long-lived connections, and `init: true` already delivers the stop signal |
| Husky and commitlint | In a team repository. CI already checks every pull request |

## AI usage

I used Claude Code as an assistant: to check library versions against Node 14 and 16, to write and review code and tests, and to draft this documentation. The design decisions are mine, and every one of them is explained in the pull requests and in this README.

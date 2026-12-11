# Toolbox Full Stack Challenge

Solution to the Toolbox full stack code challenge.

## Repository layout

| Folder | Content | Node |
|---|---|---|
| `api/` | REST API with Express. It reads CSV files from an external API and exposes their valid lines as JSON | 14 |
| `frontend/` | React app with React Bootstrap and Redux. It shows those lines in a table | 16 |

## Run the API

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

## Test the API

```bash
cd api
npm test               # Mocha + Chai
npm run test:coverage  # the same suite with a coverage report
npm run lint           # StandardJS
```

The tests never call the external API: nock blocks every outbound connection. They run against real responses of the external API, captured on 2026-12-11 and stored in `api/test/fixtures`.

## Run the frontend

Requires Node 16 (`frontend/.nvmrc`) and the API running on port 3000. In another terminal:

```bash
cd frontend
npm ci
npm start
```

Open `http://localhost:8080`. The dev server forwards `/files` requests to the API, so the page and the API share an origin: no CORS setup and no API URL to configure.

```bash
npm test        # Jest + Testing Library
npm run lint    # StandardJS
npm run build   # production bundle in dist/
```

What the page shows:

| State | Display |
|---|---|
| Loading | A spinner |
| Lines found | A table with File Name, Text, Number and Hex, one row per line |
| No valid lines | "No data" |
| Error | An alert with the API's error `detail`. If the answer is not JSON, for example when the API is down, a generic message with the status code |

## Behavior worth knowing

### Which lines are kept

The external API serves CSV files with the columns `file,text,number,hex`. Every invalid line is discarded, and the rest of its file is kept. A line is valid only when:

| Field | Rule |
|---|---|
| The whole line | Valid CSV with exactly 4 columns. A quoted field may contain commas: `"Buenos Aires, Argentina"` |
| `file` | Not empty |
| `text` | Not empty |
| `number` | An integer or a decimal, optionally negative: `-2`, `1.5` and `07857017` are valid; `18966o` and `1e5` are not. Integers must fit in a JSON number without losing precision |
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

## API reference

The contract is in [`api/openapi.yaml`](api/openapi.yaml). To browse it, import it into Postman or open it in [Swagger Editor](https://editor.swagger.io/).

### `GET /files/data`

Downloads every file of the external API and answers the valid lines of each one, in the order the external API lists them.

```bash
curl http://localhost:3000/files/data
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

An unknown route answers `404` and an unexpected error answers `500`, both with `type` `about:blank`. A `500` carries no `detail`: the error is only written to the logs.

#### upstream-error

`502 Bad Gateway`. The external API failed: the listing failed or every download failed. The `status` of the external API is never forwarded. For example, an external `401` means our own API key is wrong, which is not the client's fault.

#### upstream-timeout

`504 Gateway Timeout`. The external API did not answer within the timeout: the listing timed out or every download did.

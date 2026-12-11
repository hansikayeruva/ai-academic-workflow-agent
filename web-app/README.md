# StudyFlow — Academic Workflow Agent

An interactive, full-stack reconstruction and expansion of the academic workflow agent portfolio project.

[**Launch the public live demo**](https://studyflow-academic-agent.sudhakar-yer-5227.chatgpt.site/)

StudyFlow translates deadlines, importance, estimated effort and daily study availability into an explainable weekly plan. The dashboard supports adding/editing/deleting assignments, tracking completion, adjustable availability, date navigation, risk flags, search, JSON export and sample data reset.

## Architecture

- **Frontend:** React + TypeScript, responsive CSS dashboard. The public deployment uses Vinext; this portable repository uses Next.js with the same application and planning API source.
- **Backend:** POST /api/plan; validates the request and runs a deterministic least-slack scheduling algorithm, returning structured JSON. GET /api/plan exposes the API status.
- **Persistence:** browser localStorage; no login, no central database, no server-side storage of assignment records. Demo data is synthetic. Request content is processed by the server; avoid entering personal information.
- **Algorithm:** deadline slack = remaining available capacity through deadline minus estimated remaining effort. Allocates 30-minute chunks, merges consecutive blocks, flags unscheduled work. Importance breaks ties. Greedy scheduling is explainable, not guaranteed optimal, and is not an LLM.

## Run locally

Requires Node.js 22.13+.
```sh
npm install
npm run dev
```
Open http://localhost:3000.

For production: `npm run build` then `npm start`.

## Test the scheduling engine

```sh
npm test
npm run typecheck
```
Tests: time capacity, past deadlines, completion, priority tie-breaking, partial blocks, validation, empty workspace, date rollover and conservation of task minutes.

## API example

```sh
curl -X POST http://localhost:3000/api/plan \
  -H 'Content-Type: application/json' \
  -d '{"start":"2027-01-04","availability":[60,60,0,0,0,0,0],"tasks":[{"id":"java","title":"Java practice","subject":"Computer Science","due":"2027-01-05","minutes":90,"importance":5,"completed":false}]}'
```

## Interview discussion

Explain why a problem like scheduling benefits from clear constraints, how the API validates untrusted data, the choice of local persistence for a no-login demo, why greedy slack scheduling can sometimes be suboptimal, and how tests defend against deadline and capacity regressions.

This version was rebuilt with AI assistance in December 2026. Review, run and modify the source before claiming personal implementation work; distinguish it from the previous Python project.

# Shift Swap Finder

[![CI](https://github.com/sejalrode/shift-swap-finder/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sejalrode/shift-swap-finder/actions/workflows/ci.yml)

Shift Swap Finder helps the staff at **The Cozy Cup**, a fictional café, exchange shifts while keeping each station covered. The app finds two- and three-person exchanges, checks who is qualified and free to cover each shift, and explains blocked options before a manager approves a swap.

[Try the demo](#try-the-demo) · [Run locally](#run-locally)

![The Cozy Cup roster comparing a ready three-person swap with two direct swaps blocked by training and overlapping hours](docs/shift-swap-demo.jpg)

## Features

- View multiple shifts per day and offer a shift directly from the weekly roster.
- Record shifts an employee is willing to take and withdraw open requests.
- Compare two- and three-person exchanges with specific reasons for training and schedule conflicts.
- Preview current and proposed assignments on the roster before confirming a swap.
- Apply an eligible exchange and review the saved history after refreshing the page.

## Stack and architecture

React and Vite power the interface. Node.js and Express provide a JSON API. MongoDB stores staff qualifications, shifts, requests, and swap history in one versioned weekly roster document.

The matcher in `server/matching.js` finds closed exchanges based on staff preferences. The checks in `server/eligibility.js` evaluate each proposed assignment against the required role and the shifts each employee would still hold. The API returns an explanation for each blocked option. A shift ending at the exact time another begins is allowed.

At approval, Express recomputes the match and coverage checks using the latest roster. A conditional MongoDB update applies the assignments, closes used requests, and saves history together. If two simultaneous approvals target the same swap, one succeeds and the other receives HTTP 409.

| Method and path | Purpose |
| --- | --- |
| `GET /api/roster` | Load the roster, staff qualifications, and swap options |
| `POST /api/requests` | Submit an offered shift and acceptable alternatives |
| `DELETE /api/requests/:id` | Withdraw an open request |
| `GET /api/matches` | List the readiness and blocking reasons for each swap option |
| `POST /api/swaps` | Recheck and apply an eligible swap for the expected revision |

## Run locally

Use Node.js 22.12+ and a reachable MongoDB instance. The sample environment file expects MongoDB at `127.0.0.1:27017`. Set `MONGODB_URI` if using a different connection.

```sh
git clone https://github.com/sejalrode/shift-swap-finder.git
cd shift-swap-finder
npm ci
cp .env.example .env
npm run seed -- --example
npm run build
npm start
```

Open [http://localhost:4000](http://localhost:4000) for the seeded demo.

For development with live reload, run `npm run server` and `npm run dev` in separate terminals and open [http://localhost:5173](http://localhost:5173). The default Vite proxy forwards API calls to port 4000.

## Try the demo

The example seed opens with three options for Neha’s Tuesday Espresso Bar shift.

| Option | Decision shown in the app |
| --- | --- |
| Neha and Mira | **Blocked.** Mira is trained on the register, and the Tuesday shift requires Espresso Bar training. |
| Neha and Dev | **Blocked.** Dev’s Tuesday Shift Lead assignment from 12:00 to 16:00 overlaps the 08:00 to 14:00 espresso shift. |
| Asha, Neha, and Riya | **Ready.** Every incoming employee is qualified and free for their proposed shift. |

1. **Review the blocked options.** Choose **Preview on roster** on each one. The affected shift is marked **Blocked**, and the review shows the exact reason.
2. **Preview the ready swap.** The proposed assignments are **Neha on Monday**, **Riya on Tuesday**, and **Asha on Wednesday**.
3. **Apply the swap.** Tick **Everyone in this swap has agreed** and choose **Apply swap**. The roster updates, and the three requests used in the exchange close.
4. **Check the saved history.** Refresh the page and open **Swap history** to see the completed exchange.

![Swap history after refresh showing the three saved assignments, with the role and hours for each shift](docs/shift-swap-history.jpg)

The seed command inserts a roster only when the selected database has no demo roster. To repeat the comparison, choose a new `MONGODB_DATABASE` in `.env` and run `npm run seed -- --example` again. Run `npm run seed` to start a fresh database with an empty request list.

## Tests

```sh
npm test
npm run test:integration
npm run build
```

GitHub Actions checks Node.js 22 and 24 against MongoDB 8. It runs the test suites, builds the frontend, and starts the seeded demo to verify that one swap is ready and two are blocked. [View the CI runs](https://github.com/sejalrode/shift-swap-finder/actions/workflows/ci.yml).

The unit suite covers matching, blocked roles, retained shift overlaps, back-to-back shifts, and client errors. The MongoDB integration suite verifies that blocked approvals leave the roster intact and that concurrent approvals can save the eligible exchange only once. The browser demo checks both blocking reasons, the before-and-after roster, mobile layout, and the saved swap history.

## Known limitations

The prototype covers one fictional team, one week, and same-day shifts. Staff qualifications are defined in the demo seed. The reviewer confirms agreement on behalf of the participants, and requests represent willingness to trade. Coverage is checked again when a swap is previewed or applied.

## AI development experience

I used the Code0 VS Code extension (`frigga.code0`, displayed as CodeZero) to review the matching logic, approval safeguards, and client-side error handling.

| Activity | CodeZero feedback | Independent check | Outcome |
| --- | --- | --- | --- |
| Review the two- and three-person matcher in `server/matching.js` and `test/matching.test.js` | Explained how sorted assignments deduplicate matches and suggested that a particular set of requests could produce an invalid three-person swap. | Ran the exact proposed inputs against the matcher and traced the loop over the second participant's acceptable shifts. The matcher returned two valid direct swaps and zero three-person swaps. | Added the example as a regression test and verified that it passes with `npm test`. |
| Review concurrency and failure handling in `server/app.js` and `test/api.test.js` | Traced both revision checks and identified an uncovered path where the revision is current but the requested match no longer exists. | Submitted the previously applied match ID with the current revision. The Express API returned HTTP 409 with the unavailable-match message, and the MongoDB roster, revision, and history matched the saved state. | Added the case to the MongoDB integration suite and verified it passes. |
| Debug error feedback in the React request form | Identified that parsing an HTML error response as JSON exposed a parser error in the UI and lost the HTTP status. Suggested a friendly fallback that retains the status. | Set up a local test server to return an HTML HTTP 502 response. Submitted a request in the browser before and after the fix and checked that the form stayed open for retry. | The form now displays “The request failed. Please try again.” Added unit tests to verify status preservation, JSON error messages, and successful JSON responses. |

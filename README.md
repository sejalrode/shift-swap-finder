# Shift Swap Finder

Shift Swap Finder helps the team at **The Cozy Cup**, a fictional café, exchange shifts while keeping every shift covered. It can find a three-person exchange when no two employees can trade directly.

![Weekly roster preview showing the current and proposed assignees for a three-person swap](docs/shift-swap-demo.jpg)

## Features

- Open The Cozy Cup’s weekly roster and offer a shift directly from the board.
- Review or withdraw open requests from the Requests view.
- Find two- and three-person swaps and see current and proposed assignments on the same roster.
- Confirm agreement, apply a swap, and review its history.
- Refresh the matches if the roster changes while a swap is under review.

## Stack and architecture

React and Vite power the interface. Node.js and Express provide a JSON API. MongoDB stores the demo roster, including its shifts, open requests and swap history, in one versioned document. The API derives matching suggestions from the current roster. The matching function in `server/matching.js` has no database or HTTP dependencies.

The matcher follows the shifts people are willing to take. It accepts a match if each person in the swap takes the next person's shift and the last person can take the first person's shift. It checks cycles of two and three and removes repeated suggestions based on the proposed assignments.

The approval endpoint rechecks the match and conditionally updates the roster using the expected revision. Reassigning shifts, closing the used requests, and recording history succeed together. A conflicting approval returns HTTP 409 so the reviewer can get an updated view.

| Method and path | Purpose |
| --- | --- |
| `GET /api/roster` | Load the roster and its current matches |
| `POST /api/requests` | Submit an offered shift and acceptable alternatives |
| `DELETE /api/requests/:id` | Withdraw an open request |
| `GET /api/matches` | List matches and the roster revision used to derive them |
| `POST /api/swaps` | Confirm and apply a match for the expected revision |

## Run locally

Use Node.js 22.12+ and a reachable MongoDB instance. The sample environment file expects MongoDB at `127.0.0.1:27017`. Set `MONGODB_URI` if using a different connection and keep the development API on port 4000 for the default Vite proxy.

```sh
npm ci
cp .env.example .env
npm run seed
npm run server
```

In a second terminal from the project root, run `npm run dev` and open [http://localhost:5173](http://localhost:5173). To serve the built application locally, stop the development API, run `npm run build` and `npm start`, then open [http://localhost:4000](http://localhost:4000).

## Try the demo

Start with a fresh seeded roster and create the three requests below. Use **Offer shift** on the relevant day, tick the day the employee can work, and choose **Create request**.

| Employee | Shift to offer | Shift they can work |
| --- | --- | --- |
| Asha | Monday, Jan 11 | Wednesday, Jan 13 |
| Neha | Tuesday, Jan 12 | Monday, Jan 11 |
| Riya | Wednesday, Jan 13 | Tuesday, Jan 12 |

1. **Find the match.** After the first two requests, **Available swaps** shows **No matches yet**. Riya’s request completes the exchange and produces one three-person match.
2. **Review the changes.** Choose **Preview on roster**. The proposed assignments are **Neha on Monday**, **Riya on Tuesday**, and **Asha on Wednesday**.
3. **Apply the swap.** Tick **Everyone in this swap has agreed**, then choose **Apply swap**. The roster updates and the three requests are cleared.
4. **Verify it was saved.** Refresh the page and open **Swap history**. The completed three-person swap should still appear, and the roster should show the updated assignments.

![Swap history after reloading the app, showing the completed three-person exchange](docs/shift-swap-history.jpg)

To repeat the demo with the original assignments, select a new `MONGODB_DATABASE` and run `npm run seed`.

## Tests

```sh
npm test
npm run test:integration
npm run build
```

The unit suite covers direct swaps, three-person swaps, incomplete chains, duplicate results, and client handling of JSON and HTML responses. The integration suite opens a temporary collection in MongoDB, checks validation and withdrawal, sends two simultaneous approvals, and verifies the stored assignments, open requests, and history.

The browser walkthrough checks that a request opens with the correct shift selected, all three proposed moves appear on the board, approval requires confirmation, and the assigned staff and swap history persist after reloading. The board also reflows to one column at a 390 px viewport.

## Known limitations

The prototype uses a shared local demo interface with one fictional team, one week, and one swap-eligible shift per person. The reviewer confirms that the participants agreed outside the app. Individual sign-in, participant approvals, different shift qualifications, and labor scheduling rules are outside the scope of this version.

## AI development experience

I used the CodeZero VS Code extension to review the matching logic, approval safeguards, and client-side error handling.

| Activity | CodeZero feedback | Independent check | Outcome |
| --- | --- | --- | --- |
| Review the two- and three-person matcher in `server/matching.js` and `test/matching.test.js` | Explained how sorted assignments deduplicate matches and suggested that a particular set of requests could produce an invalid three-person swap. | Ran the exact proposed inputs against the matcher and traced the loop over the second participant's acceptable shifts. The matcher returned two valid direct swaps and zero three-person swaps. | Added the example as a regression test and verified that it passes with `npm test`. |
| Review concurrency and failure handling in `server/app.js` and `test/api.test.js` | Traced both revision checks and identified an uncovered path where the revision is current but the requested match no longer exists. | Submitted the previously applied match ID with the current revision. The Express API returned HTTP 409 with the unavailable-match message, and the MongoDB roster, revision, and history matched the saved state. | Added the case to the MongoDB integration suite and verified it passes. |
| Debug error feedback in the React request form | Identified that parsing an HTML error response as JSON exposed a parser error in the UI and lost the HTTP status. Suggested a friendly fallback that retains the status. | Set up a local test server to return an HTML HTTP 502 response. Submitted a request in the browser before and after the fix and checked that the form stayed open for retry. | The form now displays “The request failed. Please try again.” Added unit tests to verify status preservation, JSON error messages, and successful JSON responses. |

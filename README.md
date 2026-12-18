# Shift Swap Finder

Shift Swap Finder helps the team at **The Cozy Cup**, a fictional café, exchange shifts while keeping each shift covered. Staff record the shift they can give up and the shifts they can take. The app finds valid trades among two or three employees, previews the new assignments, and records each approved swap.

## 60-second walkthrough

See the third request complete a swap that the first two requests alone couldn’t make. The walkthrough shows the proposed roster, approval, and the saved history after a refresh.

![Captioned walkthrough of a three-person shift swap, from the third request through approval and saved history](docs/shift-swap-walkthrough.gif)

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

[View the roster preview screenshot](docs/shift-swap-demo.jpg).

Choose **Offer shift** on the roster and create these three requests.

| Employee | Offers | Can work |
| --- | --- | --- |
| Asha | Monday | Wednesday |
| Neha | Tuesday | Monday |
| Riya | Wednesday | Tuesday |

**Available swaps** shows one three-person match. Choose **Preview on roster** to compare each current assignment with the proposed one. Confirm agreement and choose **Apply swap**. The roster assigns Neha to Monday, Riya to Tuesday, and Asha to Wednesday. Open **Swap history** and refresh the page to verify persistence. The seed command preserves existing data. Choose a new `MONGODB_DATABASE` and seed it to repeat the demo from scratch.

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

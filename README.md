# cs326_team15

## Team Member

| Name                  | GitHub Username                                |
| :-------------------- | :--------------------------------------------- |
| Seoyeon Eom           | [@seoyeonEom](https://github.com/seoyeonEom)   |
| Agustin Pemberton     | [@ampemb](https://github.com/ampemb)           |
| Sally Vakhtangishvili | [@Salikuna](https://github.com/Salikuna)       |
| Willow Taylor         | [@RaineWillow](https://github.com/RaineWillow) |

## Working Agreement

- **Communication Cadence:** Primary communication will occur on WhatsApp, with team members agreeing to respond on the same day (within 12 hours) on weekdays and within 2 hours on sprint milestone due dates.
- **Meeting Schedule:** We will hold a weekly sync meeting (virtual or in-person) to review sprint progress, allocate tasks, and resolve blockers.
- **Definition of "Done" for PRs:** All work must be done on separate feature branches. A PR is considered done only after resolving conflicts and receiving at least 1 approving peer review before merging to `main`.

* **Decision Making & Conflict Resolution:** Technical or design disagreements will be discussed during sync meetings by evaluating pros, cons, and project scope. If consensus cannot be reached, the decision will be made by a team majority vote.

## Project Domain

Our project is a gamified carbon footprint tracker that helps university students monitor and reduce their daily environmental impact. The application allows users to record transportation activities, calculate estimated carbon emissions, set weekly sustainability goals, and track their progress.

A leaderboard encourages sustainable transportation choices by ranking participating users based on their estimated carbon savings. Administrators can manage activity and goal records across user accounts.

By turning environmental impact into measurable progress and actionable goals, the platform encourages sustainable campus habits and active climate awareness beyond the classroom.

## Getting Started

Follow these steps to run the application locally.

**Prerequisites:** Node.js, npm, and MongoDB. If needed, install the LTS version of Node.js from [nodejs.org](https://nodejs.org/).

### 1. Clone the repository

```bash
git clone https://github.com/seoyeonEom/cs326_team15.git
cd cs326_team15
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Generate a random session secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Open `.env` and replace `SESSION_SECRET` with the generated value.

| Environment Variable | Description                         | Development Value                                              | If Missing                                    |
| -------------------- | ----------------------------------- | -------------------------------------------------------------- | --------------------------------------------- |
| `MONGODB_URI`        | MongoDB connection string           | `mongodb://dev:devpassword@mongo:27017/devdb?authSource=admin` | The server and seed script fail to start.     |
| `SESSION_SECRET`     | Secret used to sign session cookies | A randomly generated secret                                    | The server fails to start.                    |
| `PORT`               | Express server port                 | `3000`                                                         | Defaults to 3000.                             |
| `NODE_ENV`           | Application environment             | `development`                                                  | The application uses non-production behavior. |

The example `MONGODB_URI` is configured for the Gantry development environment. If you are using a different MongoDB instance, update the connection string accordingly.

The `.env` file is excluded from Git and must be created locally before starting the server. Do not commit real credentials or session secrets.

### 4. Start MongoDB from the dev container

```bash
dc-up mongo
```

If MongoDB is not reachable, the server exits after five seconds with an error message.

### 5. Seed the database

```bash
npm run seed
```

The seed script creates:

- Two regular user accounts
- One administrator account
- Four sample transportation activities
- Two sample weekly goals

Passwords are securely hashed using bcrypt. The script avoids recreating existing accounts and duplicate sample records. Demo seeding is disabled in production.

#### Demo Accounts

| Role          | Username | Email             | Password         |
| ------------- | -------- | ----------------- | ---------------- |
| Member        | demo1    | demo1@example.com | DemoPassword123! |
| Member        | demo2    | demo2@example.com | DemoPassword123! |
| Administrator | admin    | admin@example.com | DemoPassword123! |

These accounts are intended for local development and demonstration only.

The two regular demo accounts participate in the leaderboard when initially created. The administrator account is excluded.

#### Reset the Development Database

To reset the development database, stop the Express server and open the MongoDB shell using `mongo-dev`.

```javascript
use devdb
db.dropDatabase()
exit
```

Then run `npm run seed` to recreate the demo accounts and sample records.

**Warning:** This permanently deletes all existing data. Only use this command on the local development database.

### 6. Start the Express server

From the project root, run:

```bash
npm start
```

This command automatically builds the Tailwind CSS stylesheet and starts the Express server.

### 7. Access the application

| Page                      | URL                              | Access              |
| ------------------------- | -------------------------------- | ------------------- |
| Home                      | http://localhost:3000            | Public              |
| Dashboard                 | http://localhost:3000/dashboard  | Public              |
| Transportation Activities | http://localhost:3000/activities | Authenticated users |
| Weekly Goals              | http://localhost:3000/goals      | Authenticated users |
| Admin Dashboard           | http://localhost:3000/admin      | Administrators only |
| Sign up                   | http://localhost:3000/signup     | Public              |
| Log in                    | http://localhost:3000/login      | Public              |
| Health check              | http://localhost:3000/health     | Public              |

Unauthenticated users are redirected to the login page when attempting to access protected pages. Regular users cannot access administrator-only functionality.

### 8. Run the tests

The Jest test suite uses mocked repositories and does not require a running MongoDB instance.

Stop the Express server and MongoDB before running the following commands:

```bash
unset MONGODB_URI
npm test
```

A successful run reports that all test suites and tests have passed, with zero failures and an exit code of 0.

### Existing Database Migration

Fresh databases do not require any migration. If you are reusing a database from before Sprint 5, open the MongoDB shell using `mongo-dev` and check the goal indexes using `db.goals.getIndexes()`.

After confirming that the new unique index on `{ ownerId: 1, weekStart: 1, method: 1 }` exists, remove the old index if present:

```javascript
db.goals.dropIndex("weekStart_1_method_1");
```

This allows different users to create goals for the same week and transportation method.

> **Historical sprint notes:** The following sprint sections document the application's development over time. Earlier implementation details may have been superseded by later sprints. The current application uses MongoDB persistence, session-based authentication, user-specific records, and administrator functionality as described in the later sections.

## Sprint 2 Features

### 1. Transportation Activity Logging

Students can record a transportation activity and see its estimated carbon emissions.

**How to use:**

1. Visit http://localhost:3000/activities.
2. Choose a date and transportation method (`walking`, `cycling`, `bus`, or `car`).
3. Enter a positive distance and select `km` or `mi`.
4. Click **Save activity**.
5. View the saved activity and emissions estimate in **Saved Activities**. Reload the page to see the saved records again.

**Validation and persistence:** The service validates user input and calculates estimated emissions. Activities are saved in data/activities.json, and invalid requests return a 400 response with an error message.

**Emissions calculation:** Estimated emissions are calculated based on transportation method and distance, using illustrative emission factors.

### 2. Transportation Emissions Breakdown

Students can filter their transportation activities by method and view a summary of their estimated carbon emissions.

**How to use:**

1. Visit [http://localhost:3000/activities](http://localhost:3000/activities).
2. Select a transportation method (`walking`, `cycling`, `bus`, or `car`) from the filter, or choose `All` to view every activity.
3. View the filtered activities in **Saved Activities**.
4. Check the total estimated emissions and activity count for the selected method.
5. Add a new activity to see the breakdown update.

**Filtering and aggregation:** The service retrieves saved activities from `data/activities.json` and filters them by transportation method. It calculates the total estimated emissions and activity count for the selected records.

**Data persistence:** This feature uses existing transportation activity records and does not require a separate data file.

### 3. Weekly Goal Setting

Students can set weekly transportation goals and track their progress based on recorded activities.

**How to use:**

1. Visit [http://localhost:3000/goals](http://localhost:3000/goals).
2. Choose a date within the target week.
3. Select a transportation method (`walking`, `cycling`, `bus`, or `car`).
4. Enter a target number of days between 1 and 7.
5. Click **Save goal**.
6. View the saved goal, completed days, and achievement status. Reload the page to see updated progress based on saved activities.

**Validation and persistence:** The service validates user input and prevents duplicate goals for the same week and transportation method. Goals are saved in `data/goals.json`. Invalid requests return a 400 response, and duplicate goals return a 409 response.

**Progress calculation:** The service reads transportation activities from `data/activities.json` and counts the number of unique days with matching activities during the selected Monday–Sunday week. Multiple activities on the same day count as one completed day. A goal is marked as achieved when completed days meet or exceed the target.

## Sprint 3 Features

### 1. MongoDB Persistence

Replaced JSON file storage with MongoDB using Mongoose. Transportation activities and weekly goals are now stored in separate collections with support for individual CRUD operations.

**How to use:**

1. Run `dc-up mongo` and `npm start`.
2. Visit http://localhost:3000/activities or http://localhost:3000/goals and create a record.
3. Restart the server and reload the page to confirm the data persists.
4. Run `mongo-dev` and use `db.activities.find()` or `db.goals.find()` to inspect saved records.

**Data persistence:** Mongoose repositories handle database operations instead of reading and rewriting JSON files. MongoDB ObjectIds are converted to client-facing `id` values through DTOs.

**Routes that hit MongoDB:** every `/activities` and `/goals` route goes through a Mongoose repository. Single records are reached by their MongoDB id:

- `GET /activities/:id`, `PUT /activities/:id`, `DELETE /activities/:id`
- `GET /goals/:id`

An id that is not a valid ObjectId gets a 400 before the database is queried; a valid id with no record gets a 404.

**Client-facing ids:** none of our views or client-side scripts used an array position as an id. Sprint 2 already gave each record a UUID, and no page displayed or sent an id. So nothing had to change from an array index to the real id. The first client-facing id is the new **Delete** button (see HTMX below), which uses the MongoDB `_id`, exposed as `id` by the DTO.

### 2. Jest Unit Tests

Added Jest tests for service-layer business rules, including input validation, emissions calculations, and weekly goal progress.

**How to use:**

1. Run `npm test` from the project root.
2. Verify that all tests pass without MongoDB running.

**Testing approach:** Tests in `__tests__/activitiesService.test.js` and `__tests__/goalsService.test.js` use `jest.unstable_mockModule()` to mock repositories and test services independently of the database.

### 3. HTMX Partial Updates

The transportation filter on the activities page now uses HTMX instead of a hand-written `fetch` call and manual DOM updates. Each saved activity also has a **Delete** button that uses HTMX.

**How to use:**

1. Visit http://localhost:3000/activities and save a few activities.
2. Change **Filter by transportation method**. Only the totals and the activity list change: the address bar stays the same, and the Network tab shows one `GET /activities/breakdown?method=...` request.
3. Click **Delete** on an activity and confirm. That row disappears and the totals update, again without a page reload.
4. To see the partial the server sends: `curl -s -H 'HX-Request: true' "http://localhost:3000/activities/breakdown?method=bus"`

**How it works:**

- `views/activities.ejs` loads htmx 2.0.11. The filter `<select>` has `hx-get="/activities/breakdown"`, `hx-target="#breakdown-results"` and `hx-trigger="change, activities-changed from:body"`.
- `GET /activities/breakdown` checks the `HX-Request` header. HTMX gets the HTML fragment in `views/partials/breakdown.ejs` (totals and list, no `<html>` or `<body>`). Any other client still gets the JSON from Sprint 2. The same partial renders the list when the page first loads, so there is no fetch on load.
- Each **Delete** button has `hx-delete="/activities/<id>"`, `hx-target="closest li"` and `hx-swap="outerHTML"`. The server answers an HTMX delete with an empty `200` (HTMX does not swap a `204`), so the row is removed. It also sends an `HX-Trigger: activities-changed` header, and the filter re-fetches its partial so the totals stay correct.
- Saving an activity still posts JSON from `public/app.js`. After a successful save, it fires the same `activities-changed` event to refresh the breakdown. The old `refreshBreakdown` / `buildItem` code is gone.

### 4. Tailwind CSS

Restyled `/activities` and `/goals` with Tailwind utility classes for forms, navigation, summary cards, and lists. Forms use one column on mobile and two columns on larger screens with `sm:grid-cols-2`.

**How to see it:** Run `npm install` and `npm start`, which automatically builds `src/input.css` into `public/style.css`. Visit `/activities` and `/goals` at 375px and 1280px widths to check the layout. Activity filtering and deletion continue to use HTMX.

## Sprint 4 Features

### 1. Authentication and Session Management

Added signup, login, and logout using bcrypt password hashing and signed HTTP-only cookies. Session IDs are stored in browser cookies, while session data is managed in an in-memory Map (`sessions.js`). The `attachUser` middleware identifies logged-in users through their session IDs. We chose this simple session-based approach for our Express and EJS application without requiring client-side JWT management. The cookie signing secret is configured through `SESSION_SECRET`.

**How to use:** Visit `/signup` to create an account with a password of at least 8 characters, log in through `/login`, and use **Log out** to end the session. The `/me` endpoint returns the logged-in user's information or HTTP 401 if unauthenticated.

**Admin setup:** For local testing, register an account and update its role in MongoDB using `mongo-dev`:

```javascript
db.users.updateOne({ email: "admin@example.com" }, { $set: { role: "admin" } });
```

Log out and back in to use the updated role.

**Sprint 5 update:** The administrator account is now created automatically by running `npm run seed`. Manual role assignment is no longer required for the demonstration accounts.

### 2. Authorization

Protected activity routes use `requireLogin` middleware, while controllers pass `req.user` to services for ownership and role checks. Activity owners and admins can update or delete records; other users receive HTTP 403. Goal creation also requires login and saves the user's ID as `ownerId`.

**How to test:** Create an activity using Account A, then attempt to modify it using Account B. Account B should receive HTTP 403, while the owner or an admin can modify it. Run `npm test` to verify authorization rules using mocked repositories without MongoDB.

### 3. Health Check

Added a public `GET /health` endpoint to check server availability without authentication. It is registered before the session middleware, so no login or cookie is required.

**How to test:** With the server running, call it without logging in:

```bash
curl -i http://localhost:3000/health
```

**Expected response:** HTTP 200 with `Content-Type: application/json` and `{"status":"ok"}`.

### 4. Accessibility Audit

| Area                     | Findings and Verification                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keyboard navigation      | Tested Activities, Goals, Login, and Signup using Tab, Shift+Tab, Enter, and Space. Verified logical navigation order and visible focus indicators.                                      |
| HTMX focus               | Fixed focus loss after activity deletion by restoring focus to `#method-filter` in `public/app.js`. Verified through keyboard-only testing.                                              |
| Forms and errors         | Verified accessible labels (Activities: 5/5; Goals: 3/3), Login and Signup forms, and keyboard-based error correction. Added signup password guidance using `aria-describedby`.          |
| Focus and contrast       | Improved header focus indicators. Checked text and button contrast, including hover states (approximately 5.5:1–17.9:1), meeting WCAG AA for the tested colors.                          |
| Responsive accessibility | Tested usability at 200% and 400% browser zoom.                                                                                                                                          |
| Lighthouse               | Achieved an Accessibility score of **100/100** on the tested page, with 23 passed audits using Lighthouse 13.5.0 (November 22, 2026). Supplemented automated checks with manual testing. |

## Sprint 5 Features

### 1. Database Seed and Admin Setup

Added a database seed script (`npm run seed`) that creates demo user accounts, an administrator account, and sample activities and goals. This simplifies local setup and final project demonstrations.

Added an administrator-only dashboard for viewing, filtering, editing, and deleting activity and goal records across user accounts.

### 2. Activity and Goal Management

Completed the existing activity and goal CRUD workflows by adding editing and deletion functionality where needed.

Improved user-specific data handling so that:

- Personal activity and goal pages display only the current user's records.
- Goal progress is calculated using the owner's activities.
- Duplicate goals are prevented per user, week, and transportation method.
- Only record owners and administrators can modify or delete records.

### 3. Leaderboard Improvements

Updated the existing leaderboard to calculate estimated carbon savings from recorded transportation activities. Scores are calculated relative to traveling the same distance by car and reflect activity creation, editing, and deletion.

### 4. Testing and Accessibility

Updated and expanded Jest tests to cover the completed CRUD operations, user-specific data handling, authorization, goal progress, and leaderboard scoring.

Extended accessibility support to the new editing and administrator workflows through keyboard navigation, focus management, accessible labels, and status messages.

Run `npm test` to execute the complete test suite.

### 5. Carbon Intensity Estimation API

Added a standalone backend API to demonstrate how carbon emissions tracking could be extended to electricity consumption.

The service uses a mock carbon intensity value of 200 gCO₂/kWh to calculate estimated emissions in kg CO₂ based on electricity usage. It validates input and rejects negative or invalid values.

**How to test:**

With the server running, send a POST request:

```bash
curl -i -X POST http://localhost:3000/api/carbon-intensity/estimate \
  -H "Content-Type: application/json" \
  -d '{"usageKwh":5}'
```

The expected result is HTTP 200 with an estimated carbon emission of 1 kg CO₂.

**Testing:** Four Jest tests cover valid usage, zero usage, negative usage, and invalid input.

**Current scope:** This feature is a backend-only demonstration. It uses a fixed mock carbon intensity value rather than real-time external API data and is not integrated into the user interface, database, or leaderboard.

### 6. Leaderboard Opt-Out

Added a leaderboard participation setting so logged-in users can choose whether their username appears on the home page leaderboard. Above the leaderboard, the home page shows the user's current status with a **Hide me from the leaderboard** or **Show me on the leaderboard** button. The setting is stored in the existing `optInLeaderboard` field on the user model, which the leaderboard already uses to choose which users to rank. New accounts are still included by default.

The button submits a form to `POST /leaderboard/participation`, which requires login. The new route (`routes/leaderboard.js`) and controller (`controllers/leaderboardController.js`) pass the request to `setLeaderboardOptIn` in the leaderboard service, which validates the value and updates the user through `userRepository.updateLeaderboardOptIn`. `attachUser` now also adds the setting to `req.user` so the home page can show the current status. Form submissions redirect back to the leaderboard, and JSON requests receive the updated setting. Values other than `true` or `false` return HTTP 400, and logged-out users are redirected to the login page (API requests receive HTTP 401).

**How to test:** Log in as `demo1` and open the home page. Select **Hide me from the leaderboard**: `demo1` is removed from the Top 10 table and the button changes to **Show me on the leaderboard**. Select it again to rejoin the leaderboard.

**Testing:** Jest tests cover accepted values, rejected values, the login requirement, and an account that no longer exists.

## System Diagram

![Sprint 5 System Architecture](docs/sprint5_diagram.svg)

## Design Decisions

### Sprint 2

**Seoyeon Eom**: For Transportation Activity Logging, I decided to keep input validation and carbon emission calculations in the service layer rather than the controller. An alternative would have been to handle these operations directly in the controller, which would have been simpler for a small application. However, separating the business logic from HTTP request handling makes the code easier to maintain and reuse. For example, if we add other ways to log activities in future sprints, we can reuse the same validation and calculation logic without duplicating it in different controllers. Although this approach requires more files and a slightly more complex structure, I think it is a better choice for our project's future development.

**Sally Vakhtangishvili:** For the Transportation Emissions Breakdown feature, I chose to implement filtering and emissions aggregation in the service layer rather than calculating these values directly in the frontend. An alternative would have been to retrieve all activities and use browser-side JavaScript to filter and sum their emissions. While that approach would have avoided creating a new API endpoint, keeping the calculations in the service layer ensures that the same business logic can be reused by other parts of the application, including the dashboard. It also allows the backend to validate the transportation method consistently and return a clear error for invalid requests. This introduces an additional endpoint but makes the functionality easier to maintain and extend.

**Willow Taylor:** Part of why I chose the date input is because Firefox doesn't support week inputs and shows a plain text box, so you'd have to type it by hand. And you'd still have to parse the string anyways, and there are a bunch of edge cases around New Year and a few other things, so the other option is best for my peace of mind. Also, snapping to monday means that you always get the same goals if you pick days in the same week. The rule successfully applies to any client, not only the form I cobbled together from looking a other commits. Dates are UTC midnight universally because of the potential difference between the server and client timezones. Checking whether an activity falls in a goal's week is a string comparison, so it's kind of simple.

### Sprint 3

**Seoyeon Eom**: I chose to replace JSON-based storage with Mongoose repositories using individual CRUD operations. An alternative was to keep the existing approach, which required fewer code changes but risked overwriting concurrent updates and becoming inefficient as data grows. Mongoose allows us to update individual records and use stable ObjectIds. Although this required changes to our services and DTOs, as well as additional database setup, I think it was worth the effort to make data storage more reliable.

**Willow Taylor**:the delete returns an empty 200 plus an HX-Trigger header, and the filter re-fetches. that’s two requests, but it keeps Unit 14’s delete pattern and reuses the same refresh the save form triggers. an alternative might be that the delete returns the whole re-rendered breakdown in one request. the cost, of course is that the delete button has to send the current filter, and the record controller has to know how to render the breakdown.

**Sally Vakhtangishvili:** During Sprint 3, I chose to verify the actual result of MongoDB's deletion operation instead of relying solely on an initial existence check. An alternative would have been to assume deletion succeeded whenever `findById()` located the activity. However, another request could delete the same record between the existence check and the deletion, causing the application to incorrectly report success. By checking whether `removeById()` returns a deleted document, the service can return an accurate 404 response when the record no longer exists. This approach requires an additional conditional check but improves reliability and consistency. I also added Jest regression tests to verify this behavior.

**Agustin Pemberton**: My focus in sprint 3 was designing the web app using Tailwind. I began by minimizing code duplication by extracting element classes into the layer components block into the input file of the src folder. Then, I began making style adjustments such as adding style interactions like hover:, and disabled:. Making visuals adjustments quickly started to seem inefficient, so then began a pursuit for simple tools that could reduce the time between making a change and observing its outcome. I landed on the combination of livereload and nodemon, but there were port-forwarding issues that prevented the tools from working as expected given the dev container environment, so I inspected browser, checked the console to see which port was being used and adjusted the livereload setup accordingly. Ultimately, for this sprint, it was of little benefit given that it doesn't work with css files, but it was a good exercise nonetheless. Now that I think of it, I may be able to get the tailwind equivalent tool to work, which If remember correctly, was just showing me the project files like the browser on the left. For the web app's ui, I decided to keep changes minimal for now, as I anticipate more dramatic ui changes later on, which may accommodate graphs and charts, one of which may display data from a carbon api. The transition and duration addition to buttons is a step towards what should be a pleasing UI that invites the user to consider their own daily contributions to their environment and community. An alternative decision I could have made was to replace the nav links text to icons, with a hover text for each, though I would also have to make that mobile friendly, in which hover isn't typical if possible. The shipped version is better because the smaller screen has the header elements centered, whereas before, the title was slightly left compared to the nav links. Also the ejs files are now easier to navigate, changes to the elements is much more time-efficient, and there is less class soup and duplication. The alternative to those changes would be frustration trying to make simple changes to similar elements that could otherwise be altered all via one layer component block. The alternative had a janky mobile screen that was easier to fix after the classes extraction.

### Sprint 4

**Seoyeon Eom**: I focused on improving accessibility for keyboard-only users. During testing, I found that deleting an activity through HTMX caused keyboard focus to be lost, so I chose to restore focus to the transportation method filter. An alternative was to move focus to the next activity's delete button, but that would require additional handling when no activities remain. I chose the filter because it provides a consistent location, although it may not be the closest element to the deleted activity. I also improved focus indicators in the navigation bar and added password-length guidance to the signup form. These changes were relatively small but helped make the interface more predictable and accessible. I verified them through manual keyboard testing and a Lighthouse accessibility audit.

**Willow Taylor**: /health only reports that the server is up; it doesn't check MongoDB. I could check mongoose.connection.readyState and return 503 when the database is disconnected, but server.js already exits within five seconds at startup if it can't reach MongoDB, so a server that answers at all got a database connection when it started. The task asked for a 200 when the server is up, and a database lookup on every check adds load and a way for the check itself to fail. A brief database reconnect would make /health report the whole app as down. Anything watching it, like a monitor or a container restart policy, would restart a web server that was fine. It also turns a fixed 200 into a status that varies, which every caller has to handle. But, if MongoDB drops after startup, /health still says ok.

**Agustin Pemberton**: I've made additions down from the Model up to the user interface in order to implement the homepage. I've added a leaderboard service that will rank users by carbon savings calculated against real-time carbon data from an API that will be implemented. For that reason, User model schema now has includes an opt-in for the leaderboard, which currently defaults to true for the sake of quicker testing, but would ideally be false by default, with light prompts and reminders that they can opt in an show off their net savings. I created a homepage template, wired it up through the controller and the router, removed the orignal .send string for home that we had in server.js as a placeholder. I've also added a required, unique username input in the signup page so that the leaderboard scores had a name attached to it rather than displaying email addresses. Login is still by email and password only, so username shouldn't circumvent any implemented security features at least as far as the course covers.
**Sally Vakhtangishvili**
For Sprint 4, I chose to build the signup and login interface using server-rendered EJS templates and Tailwind CSS, keeping it consistent with our existing Express application. An alternative would have been to build the authentication interface using a separate client-side framework like React. While React would offer more flexibility for interactive components, it would also require additional frontend setup and integration with our existing session-based authentication system. Since our application already uses EJS, extending the existing structure allowed me to reuse our navigation and styling components, display authentication status consistently, and avoid introducing unnecessary complexity before the final demo.

### Sprint 5

**Seoyeon Eom**: During Sprint 5, I focused on completing activity and goal management, improving user-specific data handling, implementing database seeding and administrator functionality, and completing the leaderboard score calculation.

One design decision was to calculate leaderboard scores directly from existing transportation activity records rather than storing a separate score for each user. An alternative would have been to update a stored score whenever an activity was created, edited, or deleted. Although storing scores could make leaderboard queries faster, it would introduce additional update logic and the risk of inconsistent scores when records are modified or deleted. Calculating scores from the current records ensures that the leaderboard reflects the latest activity data. The trade-off is that this approach requires more computation when the leaderboard is loaded, but it is appropriate for the current scale of our application.

Another decision was to separate administrator record management from personal activity and goal pages. Instead of displaying every user's records directly on an administrator's personal pages, I created a dedicated Admin Dashboard with user-based filtering. This keeps personal pages consistent for all users while providing administrators with the additional functionality they need. The separate dashboard requires additional routes, controllers, services, and templates, but it provides clearer separation of responsibilities and makes authorization easier to understand.

I also chose to reuse the existing service and repository layers in the database seed script rather than inserting all sample activity and goal records directly into MongoDB. This allows demonstration data to follow the same validation and business rules as records created through the application.

**Willow Taylor**: I added range checks to validateActivity and validateGoal so out-of-range input gets a 400 before anything is saved. A goal week in year 0000 snapped to a Monday in year -1, which toISOString turned into "-000001-12", and once that was stored every GET /goals for that user threw. Distance had no ceiling, so a 1e300 km walk took first place on the leaderboard, and values near Number.MAX_VALUE made emissions NaN or Infinity. Activities are now capped at 1000 km (621 mi) and must be dated from 2000-01-01 to today, with one extra day past the UTC date for time zones ahead of UTC. Goal weeks must fall between 2000 and 2100. The alternative was making the read side tolerate bad data, with withProgress skipping goals it can't parse and the leaderboard ignoring absurd distances. That would also cover records saved before the fix, but every place that reads goals or activities would need its own defensive checks, and bad input would still be accepted, just hidden. Checking at input keeps stored data well-formed, so the progress, breakdown and leaderboard code can trust it. The cost is that records saved before the fix stay broken until someone deletes them, which the admin dashboard can do. I also used one distance cap for every method rather than per-method limits, which is simpler but still allows a 1000 km walk.

**Sally Vakhtangishvili**: For Sprint 5, I chose to implement the carbon-intensity estimation feature using a mocked service with a fixed carbon-intensity value rather than integrating a real-time external API. An alternative would have been to retrieve live electricity carbon-intensity data, but that would introduce additional dependencies, potential API failures, and more complex testing. I chose the mocked approach because it allowed us to demonstrate the emissions calculations independently and verify their behavior consistently through Jest tests. I also implemented input validation for negative and invalid electricity usage. The trade-off is that our estimates are illustrative rather than real-time, and the feature currently operates as a standalone backend endpoint. However, this provides a reliable foundation for future integration with live data.
**Agustin Pemberton**: For Sprint 5, we discussed the different video segments required for the project's video, utilized OBS and Adobe Premiere Pro to quickly edit the first video segment. We had the option to also record ourselves into the video, which would have made the presentation more relatable to the viewer, but for the short segment, I preferred the simplicity of not needing to worry about extra devices like cameras and tripods. I recorded the setup and startup process via VSCode's terminal and described it as I went. Mistakes were made and eventually the dev container crashed and got corrupted, but I was still able to transfer it over to Adobe Premiere Pro to do some splicing and aligning for a sufficient startup guide. The dev container specifically crashed and corrupted when I ran 'dc-up', rather than 'dc-up mongo'. I found the original cadence of my verbal explanation and with limited time for submission, i decided to utilize a post production suite to adjust the spacing of words, making the tutorial a bit more coherent. The post production software may inherently contain AI given the reliance on GPU during rendering, so I update my disclosure just in case. If there was any active AI, it was likely no more impactful than that of the browser I am typing this through.

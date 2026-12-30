# RoomMate

**Online Conference Room Booking System for MSU-IIT Libraries**  
Application Development and Emerging Technologies · IT3N · Group project

Find a room by date, time, library and group size. Review the documents to bring, confirm up to three consecutive hours, and keep a unique booking reference. Users can review or cancel their upcoming reservations.

This classroom prototype uses sample rooms, schedules, identities and policies. It does not reserve real university facilities. Please use fictional details only.

## Group Members and Contributions

The following are the final team roles and individual contributions.

| Team Member | Project Role | Individual Contribution |
| --- | --- | --- |
| Lujain Andam | Tester and Documentation | Automated room capacity boundary testing |
| John Laurence Denore | Project Manager | GitHub Actions and automated testing workflow |
| Maria Abygail Descallar | System Analyst | Backend room capacity validation feedback |
| May Ann Icmat | UI/UX Designer | Dynamic room availability counter |

## Quick start on Windows

1. In GitHub, select **Code → Download ZIP**. In Downloads, right-click the ZIP and choose **Extract All**.
2. Install [Node.js LTS for Windows](https://nodejs.org/en/download) with npm if needed. Node.js 24 LTS is the tested version.
3. In the extracted folder containing **package.json**, double-click **START.bat**. The first run uses the internet to install the locked dependencies via npm. Keep the terminal open.
4. Open [http://127.0.0.1:3010/](http://127.0.0.1:3010/) if the browser does not open. Press Ctrl+C in the terminal to stop.

For manual setup on Windows, macOS or Linux, open a terminal in the project folder and run

~~~sh
npm ci --ignore-scripts
npm start
~~~

A separate PostgreSQL installation is unnecessary. Node runs PostgreSQL locally through PGlite. GitHub Pages cannot run this server. Opening the HTML file directly will not load the schedule.

## Walkthrough for evaluators

1. Choose **Main Library**, tomorrow, **6 people**, **Any time**, **2 hours**.
2. Select **8 AM** in Narra Room. If the room has already been reserved on this computer, choose any enabled start. The first week includes illustrative blocked hours.
3. Select **Student · Alex**. The demo profile supplies the full name, ID, college and email. Review the displayed room, day, time and group size.
4. Choose **Thesis consultation**, select **Review requirements**, read the checklist, acknowledge it and confirm.
5. Save the reference or select **Print / PDF**. Open **My bookings** to see the reservation.
6. Return to **Find a room**. The reserved hours are now unavailable. In a second browser profile, use **Staff · Sam** to see availability without seeing Alex’s personal information.
7. As Alex, open **My bookings**, cancel the upcoming reservation and check that the time becomes available again. The cancelled entry stays in History.

The staff sample is a faculty or employee booking profile. A librarian administration dashboard was listed as a future feature in Phase 1.

### Optional local account

Under **Sign in**, choose **Create a local profile**. Enter fictional details such as `Demo Person`, `2030-1234`, `CCS` and `demo2030@g.msuiit.edu.ph`. Use a new test password with at least eight characters. You can sign in with the registered school ID or email. Domain and ID format checks do not verify university enrollment or email ownership. Never enter your real university password.

## Architecture

| Layer | Files | Responsibilities |
| --- | --- | --- |
| Browser | public/index.html, public/app.js, public/style.css, public/room-art.js | Responsive schedule, booking details, checklist, confirmation, history |
| Application | server.js | Express HTTP server, local accounts, session cookies, public assets and JSON routes |
| Booking rules | booking.js | Manila time, capacity, duration, conflict detection, cancellation and reference generation |
| PostgreSQL | schema.sql, PGlite | Persistent members, rooms, bookings, occupied hours and demo blocks |
| Tests | test/booking.test.js | HTTP requests against an isolated database, including concurrent submissions |

At confirmation the server repeats the availability check in a transaction. A two-hour booking inserts two occupied rows. Unique constraints protect each room-hour and each member-hour. If any entry conflicts, the transaction rolls back. Cancellation removes these hour rows and keeps the original booking with a cancellation timestamp.

## HTTP interface

| Method | Path | Access |
| --- | --- | --- |
| GET | /api/schedule?day=YYYY-MM-DD | Public room availability and the current session’s own profile |
| POST | /api/session | Create or sign into a local account or choose a fixed demonstration identity |
| POST | /api/logout | End the current session |
| GET | /api/bookings | Current member’s records only |
| POST | /api/bookings | Confirm a reservation and return a reference |
| POST | /api/bookings/:ref/cancel | Cancel the current member’s future booking |

Writes use JSON and an X-RoomMate request header. Account passwords use salted scrypt hashes. Session identifiers are stored in HttpOnly cookies with SameSite Strict. Sessions end after eight hours or a server restart. Bookings persist under the current user's home folder in **.roommate-library-v1**, outside the public files and repository. Avoid running two servers on the same data directory.

## Testing

Double-click **TEST.bat** on Windows or run `npm test` after dependency installation. The tests use a temporary database and an unused local port. They check authentication, input limits, isolation, competing bookings, valid adjacent hours, cancellation, and persistence after reopening the database.

## Assumptions and remaining work

- Six fictional rooms across two sample libraries operate from 8 AM to 6 PM, Philippine time. The schedule uses hourly slots from today through the next 30 days. Group size includes the person making the reservation.
- Only future reservations can be cancelled. Requirements vary by purpose. Policies, holidays, room capacities and actual opening hours need confirmation from library personnel.
- The local prototype provides printable confirmations. Live MSU-IIT sign-in, outbound email, cloud hosting, reports and librarian controls are outside this demonstration. Sample accounts are shared for testing. Do not expose this demo to the public internet.
- DM Sans and Fraunces are bundled under their respective SIL Open Font License files in public/assets. The campus and room illustrations are stylized examples.

# NATTON - AI Image Recognition Challenge

NATTON runs entirely on one Windows laptop. An internet connection is needed for the initial dependency installation unless the developer brings a wheelhouse. The exhibition itself needs only the laptop and browser.

## Developer setup

Install Python 3.13 for the staff account. From this project directory:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m flask --app app set-password
```

Use the staff Windows account for setup and for running Start-Natton.cmd. NATTON stores its database in %LOCALAPPDATA%\Natton under that account. Keep the project directory and the staff data directory unwritable by the participant Windows account. Set NATTON_DB to an absolute database path before setup or launch to use another data directory. Use a separate database for rehearsals. Place the provided logo at static/natton-logo.png when available, then set NATTON_LOGO=natton-logo.png before starting the server.

## Opening the station

1. Launch Start-Natton.cmd as staff. Leave its server window running in the staff session.
2. Open http://127.0.0.1:8765/admin in the staff browser. Sign in, add at least five active images of each label, and set the countdown if needed. Use school-appropriate images without filenames, visible watermarks, or text that reveal the correct label. Sign out before handing over the station.
3. Switch to the standard participant Windows account while leaving the staff session running. Open http://127.0.0.1:8765/ in the participant browser and use browser full-screen mode. Mirror the screen with Windows display settings if using a TV.
4. After a browser closure, reopen the same URL using the same browser profile. The server continues the clock for an image already delivered.

If the server stops, restart Start-Natton.cmd under the same staff account. Active rounds and results are saved in SQLite and overdue rounds are processed at startup. Keep the laptop plugged in and disable sleep during the exhibition.

## Closing and recovery

In the staff browser, export the CSV from Results. Create a database backup from the same account and database configuration:

```powershell
.\.venv\Scripts\python.exe -m flask --app app backup
```

Copy the backup to staff-controlled secondary storage. A backup includes the answer key, image assets, scores, and password hash. To verify a backup, copy that snapshot to a separate staff-only folder, set NATTON_DB to the copied file, then launch the server against the copy. Verify image previews and the scores. Stop the server before restoring a backup to the live storage location. Use a fresh destination path if earlier SQLite WAL or SHM sidecars are present.

## Verification

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Rehearse once on the exhibition hardware with Wi-Fi disabled, the TV mirrored, and the participant Windows account active. Verify keyboard controls, image legibility, restart recovery, and the separate staff browser before opening.

# Folio

Folio is a digital book-library project designed to bring the collection and reading experience together in one place. It includes a sign-in page, a dashboard for exploring the available books, and a reader page. The backend is built with Node.js and Express, while the frontend uses plain HTML, CSS, and JavaScript.

Use the steps below to run the backend and frontend locally from VS Code.

## Project structure

```
folio_complete_edition/
├── Backend/
│   ├── package.json
│   └── server.js
└── Frontend/
    ├── index.html
    ├── login.html
    ├── dashboard.html
    ├── Reader.html
    ├── *.js
    └── *.css
```

The frontend is plain static files; it does not currently have its own `package.json` or an `npm run dev` script. The backend package provides the `npm start` command. The backend has reported listening on port `4000` and seeds the database when needed.

## Requirements

- Node.js and npm

- Python 3 (only needed to run the frontend with the Python static server below)

## Run the project in VS Code

Open the project folder in VS Code. Use two integrated terminals so the backend and frontend can run at the same time.

### 1. Start the backend

In the first terminal, run:

```
cd C:\Users\aarya\Downloads\folio_complete_edition\Backend
npm install
npm start
```

Keep this terminal open while using the app. The backend listens on port `4000` according to the project's startup output.

### 2. Start the frontend

Open a second integrated terminal and run:

```
py -m http.server 5500 --directory "C:\Users\aarya\Downloads\folio_complete_edition\Frontend"
```

Then open this address in your browser:

```
http://localhost:5500/index.html
```

Keep the second terminal open as well. Stop either server with **Ctrl+C** in its terminal.

If `py` is not recognized, try:

```
python -m http.server 5500 --directory "C:\Users\aarya\Downloads\folio_complete_edition\Frontend"
```

## Troubleshooting

### `npm error Missing script: "dev"`

The backend package exposes `start`, not `dev`. Start it with `npm start` from the `Backend` directory. The static frontend is served separately and does not use npm scripts.

### `EADDRINUSE` on port 4000

Something is already listening on port `4000`, possibly another backend instance. Check whether the app/API is already running before launching another copy. In PowerShell, identify the listener with:

```
Get-NetTCPConnection -LocalPort 4000 -State Listen |
  Select-Object LocalAddress, LocalPort, OwningProcess
```

Only stop the process if you recognize it as an old Folio server:

```
Stop-Process -Id <OwningProcess>
```

Replace `<OwningProcess>` with the process ID shown above. Then start the backend again.

### Frontend loads but cannot retrieve data

Confirm the backend is running and inspect the browser developer console for errors. The frontend's API base URL must match the backend address. Check `Frontend/api.js` and the backend configuration if the app cannot connect; update the URL only after confirming the backend's actual port and route configuration.

## Notes

- Run npm commands from `Backend`, not `Frontend`.

- Do not run `node server.js` from the project root or frontend folder. Use the backend package's `npm start` script.

- The project reported two npm audit vulnerabilities during installation. Review them from the `Backend` directory with `npm audit` before applying dependency changes.
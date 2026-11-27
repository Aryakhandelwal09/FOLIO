# FOLIO

## About

Folio is a digital book library with a Netflix-inspired interface: a cinematic dark theme, bold book-cover browsing, and an immersive reading experience. The project brings sign-in, a book-discovery dashboard, and a dedicated reader together in one place.

## Features

- Sign-in page

- Dashboard for exploring the book collection

- Dedicated book reader

- Dark, cinematic visual style inspired by streaming platforms

## Built with

- **Frontend:** HTML, CSS, JavaScript

- **Backend:** Node.js, Express

## Run locally

You need [Node.js](https://nodejs.org/) and Python 3 installed. In VS Code, open the project folder and use two integrated terminals.

### 1. Start the backend

In the first terminal, run these commands from the project root:

```
cd .\Backend
npm install
npm start
```

Keep this terminal running. The backend starts on port `4000` according to the project's server output.

### 2. Serve the frontend

Open a second terminal at the project root and run:

```
py -m http.server 5500 --directory .\Frontend
```

Then open the frontend in your browser:

```
http://localhost:5500/index.html
```

Keep both terminals open while using the app. Press **Ctrl+C** in each terminal when you want to stop the servers.

## Project structure

```
FOLIO/
├── Backend/       # Node.js and Express server
├── Frontend/      # HTML, CSS, and JavaScript interface
└── README.md
```

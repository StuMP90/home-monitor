# Home Monitor Dashboard

![Home Monitor Dashboard Screenshot](docs/assets/HomeMonitor.jpg)
A modern, highly-customizable desktop dashboard application built with [Wails](https://wails.io/) (Go + React + TypeScript). 

Home Monitor acts as a centralized "single pane of glass" to display real-time telemetry, upcoming events, and external API data. It replaces static configuration files with a fully dynamic, drag-and-drop grid interface, allowing you to configure and position blocks exactly how you want them directly from the UI.

## 🚀 Key Features

*   **Dynamic Grid Layout:** Powered by `react-grid-layout`, you can freely drag, drop, and resize informational blocks.
*   **In-App Configuration:** No more editing TOML or JSON files by hand. Global settings and individual block configurations are managed securely via a built-in UI and saved to a local `config.json`.
*   **Cross-Platform Ready:** Built with Go and Web Technologies, allowing for native compilation across Linux, Windows, and macOS (with CGO support for deep system metrics).

## 🧩 Available Blocks & Integrations

The dashboard supports a variety of modular blocks, each polling their respective data sources independently:

*   **🖥️ Local System Stats:** Real-time monitoring of CPU usage, Memory, Disk Space, Network throughput, Uptime, and WAN IP monitoring. Includes a nostalgic, animated "WOPR-style" CPU core visualizer.
*   **🌐 Internet Speeds:** Automated background speed tests (Ping, Download, Upload) using the `speedtest-go` library.
*   **🏠 Home Assistant:** Connects to your local Home Assistant instance via Long-Lived Access Tokens to display live sensor states.
*   **☀️ EcoFlow Solar:** Connects securely to EcoFlow power stations and microinverters (e.g., Delta Pro, PowerStream) via MQTT to stream live PV generation, grid consumption, and battery metrics.
*   **⚡ Hildebrand (Glow):** Integrates with the Hildebrand Glow API to track live and historical smart meter energy consumption (Electricity & Gas).
*   **🗑️ Dudley Council Bins:** Automatically scrapes the local council website to track and display upcoming Refuse, Recycling, and Garden waste collection dates.
*   **📅 Calendar Events:** Parses remote `.ics` (iCalendar) feeds to keep you updated on upcoming events.
*   **🏎️ Formula 1:** Tracks the next upcoming F1 race dates, sessions, and times via the SportsDB API.
*   **⛅ Weather:** Fetches live, localized weather conditions and forecasts using the MET Norway (met.no) open API.
*   **🕒 World Clocks:** Display customizable current dates and times across multiple timezones.

## 🛠️ Tech Stack

*   **Backend:** Go (Golang)
*   **Frontend:** React 18, TypeScript, Vite
*   **Styling:** Vanilla CSS & Lucide Icons
*   **Framework:** Wails v2
*   **State Management:** React Hooks & Wails IPC (Inter-Process Communication)

## 📦 Getting Started

### Prerequisites
*   [Go](https://go.dev/dl/) (1.21+)
*   [Node.js](https://nodejs.org/) (18+)
*   [Wails CLI](https://wails.io/docs/gettingstarted/installation)

### Running in Development
To run the application in live-development mode (which enables hot-reloading for both the React frontend and the Go backend):

```bash
cd homemonitor
wails dev
```

*(Note: On modern Linux distributions like Ubuntu 24.04, you may need to append `-tags webkit2_41` to your build commands depending on your installed `libwebkit2gtk` version, e.g., `wails dev -tags webkit2_41`)*

### Building for Production
To compile a standalone native executable:

```bash
cd homemonitor
wails build
```

*(Note: If you used the webkit2_41 tag for dev on Linux, you must also use it for production: `wails build -tags webkit2_41`)*

The resulting binary will be placed in `homemonitor/build/bin/`.

### Linux Desktop Entry
If you want to run the application easily from your application menu or desktop on Linux, you can create a `.desktop` entry file (for example, at `~/.local/share/applications/homemonitor.desktop`) with the following contents:

```ini
[Desktop Entry]
Type=Application
Name=Home Monitor
Comment=Home monitoring application
Exec=bash -c 'pkill homemonitor 2>/dev/null; sleep 1; /var/www/smgithub/home-monitor/homemonitor/build/bin/homemonitor'
Path=/var/www/smgithub/home-monitor/homemonitor/build/bin
Terminal=false
Icon=/var/www/smgithub/home-monitor/homemonitor/build/appicon.png
Categories=Utility;
StartupNotify=false
```
*(Adjust the paths if your repository is located in a different directory)*
